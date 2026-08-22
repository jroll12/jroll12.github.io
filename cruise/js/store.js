/* ============================================================
   Local persistence. Everything lives in this browser only —
   nothing is sent anywhere. Export/import for backup.
   ============================================================ */

const Store = (function () {
  const KEY = 'cruisePrep.v1';

  const DEFAULTS = {
    v: 1,
    settings: {
      startWeight: PLAN.TARGETS.startWeight,
      sound: true,
      voice: true,
      warmup: true,
      cooldown: true,
      keepAwake: true
    },
    days: {},        // iso -> { workout, meals[4], water, protein, notes, log[] }
    weights: [],     // [{ date: iso, lbs: number }]
    grocery: {},     // week number -> { itemKey: true }
    customFoods: [], // foods you saved yourself
    barcodes: {}     // barcode -> looked-up product, so a rescan works offline
  };

  const BLANK_DAY = () => ({ workout: false, meals: [false, false, false, false], water: 0, protein: false, notes: '', log: [] });

  let state = load();
  const listeners = [];

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return structuredCloneish(DEFAULTS);
      const parsed = JSON.parse(raw);
      const merged = structuredCloneish(DEFAULTS);
      Object.assign(merged.settings, parsed.settings || {});
      merged.days = parsed.days || {};
      merged.weights = parsed.weights || [];
      merged.grocery = parsed.grocery || {};
      merged.customFoods = parsed.customFoods || [];
      merged.barcodes = parsed.barcodes || {};
      return merged;
    } catch (e) {
      console.warn('Could not read saved data, starting fresh.', e);
      return structuredCloneish(DEFAULTS);
    }
  }

  function structuredCloneish(o) { return JSON.parse(JSON.stringify(o)); }

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { console.warn('Could not save.', e); }
    listeners.forEach(fn => fn(state));
  }

  function onChange(fn) { listeners.push(fn); }

  /* ---------- days ---------- */
  function day(iso) {
    if (!state.days[iso]) state.days[iso] = BLANK_DAY();
    const d = state.days[iso];
    if (!Array.isArray(d.meals) || d.meals.length !== 4) d.meals = [false, false, false, false];
    if (!Array.isArray(d.log)) d.log = [];
    d.log.forEach(x => { if (!x.uid) x.uid = uid(); });
    return d;
  }
  function peekDay(iso) { return state.days[iso] || null; }

  function setDay(iso, patch) {
    Object.assign(day(iso), patch);
    persist();
  }
  function toggleWorkout(iso) { const d = day(iso); d.workout = !d.workout; persist(); return d.workout; }
  function toggleMeal(iso, i)  { const d = day(iso); d.meals[i] = !d.meals[i]; persist(); return d.meals[i]; }
  function toggleProtein(iso)  { const d = day(iso); d.protein = !d.protein; persist(); return d.protein; }
  function setWater(iso, n)    { const d = day(iso); d.water = Math.max(0, Math.min(16, n)); persist(); return d.water; }
  function setNotes(iso, t)    { const d = day(iso); d.notes = t; persist(); }

  /* ---------- food log ---------- */
  function log(iso) { return day(iso).log; }

  /* Entries need an id of their own: two things logged in the same
     millisecond would share a timestamp, and deleting one would take
     both. ts stays, but only for ordering. */
  let uidSeq = 0;
  function uid() {
    uidSeq++;
    return Date.now().toString(36) + '-' + uidSeq.toString(36) +
      '-' + Math.random().toString(36).slice(2, 6);
  }

  function addLogItem(iso, item) {
    const d = day(iso);
    d.log.push(Object.assign({ uid: uid(), ts: Date.now() }, item));
    autoTickProtein(iso);
    persist();
  }

  function removeLogItem(iso, uidToDrop) {
    const d = day(iso);
    d.log = d.log.filter(x => x.uid !== uidToDrop);
    persist();
  }

  function clearLog(iso) { day(iso).log = []; persist(); }

  function dayTotals(iso) {
    const r1 = n => Math.round(n * 10) / 10;
    const t = day(iso).log.reduce((a, i) => ({
      cal: a.cal + (i.cal || 0), p: a.p + (i.p || 0),
      f: a.f + (i.f || 0),       c: a.c + (i.c || 0)
    }), { cal: 0, p: 0, f: 0, c: 0 });
    return { cal: Math.round(t.cal), p: r1(t.p), f: r1(t.f), c: r1(t.c) };
  }

  /* One-way: hitting the target ticks the box, but never un-ticks a manual tick. */
  function autoTickProtein(iso) {
    const d = day(iso);
    if (!d.protein && dayTotals(iso).p >= PLAN.TARGETS.protein) d.protein = true;
  }

  /* Foods logged most often, newest first among ties — the fast path for daily use. */
  function recentFoods(limit) {
    const seen = {};
    Object.keys(state.days).forEach(iso => {
      (state.days[iso].log || []).forEach(i => {
        if (!i.foodId) return;
        const s = seen[i.foodId] || (seen[i.foodId] = { foodId: i.foodId, name: i.name, count: 0, ts: 0, src: i.src });
        s.count++;
        if (i.ts > s.ts) s.ts = i.ts;
      });
    });
    return Object.keys(seen).map(k => seen[k])
      .sort((a, b) => b.count - a.count || b.ts - a.ts)
      .slice(0, limit || 8);
  }

  /* ---------- custom foods ---------- */
  function customFoods() { return state.customFoods.slice(); }

  function addCustomFood(food) {
    const f = Object.assign({}, food, { id: 'custom:' + Date.now(), custom: true });
    state.customFoods.push(f);
    persist();
    return f;
  }

  function removeCustomFood(id) {
    state.customFoods = state.customFoods.filter(f => f.id !== id);
    persist();
  }

  function findFood(id) {
    if (!id) return null;
    return FOODS.byId(id) || state.customFoods.find(f => f.id === id) || null;
  }

  /* ---------- barcode cache ---------- */
  function cachedBarcode(code) { return state.barcodes[code] || null; }
  function cacheBarcode(code, product) { state.barcodes[code] = product; persist(); }

  /* ---------- weights ---------- */
  function weights() {
    return state.weights.slice().sort((a, b) => a.date < b.date ? -1 : 1);
  }
  function addWeight(iso, lbs) {
    const n = Number(lbs);
    if (!iso || !isFinite(n) || n <= 0) return false;
    const existing = state.weights.find(w => w.date === iso);
    if (existing) existing.lbs = n;
    else state.weights.push({ date: iso, lbs: n });
    persist();
    return true;
  }
  function removeWeight(iso) {
    state.weights = state.weights.filter(w => w.date !== iso);
    persist();
  }

  /* ---------- grocery ---------- */
  function groceryWeek(week) {
    if (!state.grocery[week]) state.grocery[week] = {};
    return state.grocery[week];
  }
  function toggleGrocery(week, key) {
    const g = groceryWeek(week);
    if (g[key]) delete g[key]; else g[key] = true;
    persist();
    return !!g[key];
  }
  function clearGrocery(week) { state.grocery[week] = {}; persist(); }

  /* ---------- settings ---------- */
  function settings() { return state.settings; }
  function setSetting(k, v) { state.settings[k] = v; persist(); }

  /* ---------- derived stats ---------- */
  function stats(uptoDayNumber) {
    const days = PLAN.CALENDAR.filter(d => d.day <= uptoDayNumber);
    let workouts = 0, mealSlots = 0, mealsDone = 0, proteinDays = 0, perfect = 0;
    days.forEach(d => {
      const rec = peekDay(d.date);
      if (!rec) return;
      if (rec.workout) workouts++;
      mealSlots += 4;
      mealsDone += rec.meals.filter(Boolean).length;
      if (rec.protein) proteinDays++;
      if (rec.workout && rec.meals.every(Boolean) && rec.protein) perfect++;
    });
    const scheduled = days.length;
    return {
      scheduled,
      workouts,
      workoutPct: scheduled ? Math.round(workouts / scheduled * 100) : 0,
      mealPct: mealSlots ? Math.round(mealsDone / (scheduled * 4) * 100) : 0,
      proteinDays,
      proteinPct: scheduled ? Math.round(proteinDays / scheduled * 100) : 0,
      perfect,
      streak: currentStreak(uptoDayNumber)
    };
  }

  /* Consecutive days ending at `upto` with the workout ticked. */
  function currentStreak(upto) {
    let n = 0;
    for (let i = Math.min(upto, PLAN.TOTAL_DAYS); i >= 1; i--) {
      const d = PLAN.dayByNumber(i);
      const rec = peekDay(d.date);
      if (rec && rec.workout) n++;
      else break;
    }
    return n;
  }

  /* Rate of loss + the plan's own adjustment advice, from real entries. */
  function trend() {
    const w = weights();
    if (w.length < 2) return { ok: false, entries: w.length };
    const first = w[0], last = w[w.length - 1];
    const days = (PLAN.parseISO(last.date) - PLAN.parseISO(first.date)) / 86400000;
    if (days <= 0) return { ok: false, entries: w.length };
    const lost = first.lbs - last.lbs;
    const perWeek = lost / days * 7;
    let advice, tone;
    if (days < 14) {
      advice = 'Less than two weeks of data. Keep going before changing anything — early weight moves are mostly water.';
      tone = 'neutral';
    } else if (perWeek < 0.5) {
      advice = 'Under 0.5 lb/week across two-plus weeks of real adherence. Drop 100–150 calories — easiest place is Snack 2.';
      tone = 'warn';
    } else if (perWeek > 2) {
      advice = 'Over 2 lb/week is faster than ideal for holding onto muscle. Add 100–150 calories back.';
      tone = 'warn';
    } else {
      advice = 'Right in the target band of 0.5–2 lb/week. Change nothing.';
      tone = 'good';
    }
    return { ok: true, entries: w.length, first, last, lost, days: Math.round(days), perWeek, advice, tone };
  }

  /* ---------- backup ---------- */
  function exportJSON() { return JSON.stringify(state, null, 2); }
  function importJSON(text) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') throw new Error('Not a valid backup file.');
    const merged = structuredCloneish(DEFAULTS);
    Object.assign(merged.settings, parsed.settings || {});
    merged.days = parsed.days || {};
    merged.weights = parsed.weights || [];
    merged.grocery = parsed.grocery || {};
    merged.customFoods = parsed.customFoods || [];
    merged.barcodes = parsed.barcodes || {};
    state = merged;
    persist();
  }
  function reset() { state = structuredCloneish(DEFAULTS); persist(); }

  return {
    onChange, day, peekDay, setDay,
    toggleWorkout, toggleMeal, toggleProtein, setWater, setNotes,
    log, addLogItem, removeLogItem, clearLog, dayTotals, recentFoods,
    customFoods, addCustomFood, removeCustomFood, findFood,
    cachedBarcode, cacheBarcode,
    weights, addWeight, removeWeight,
    groceryWeek, toggleGrocery, clearGrocery,
    settings, setSetting,
    stats, currentStreak, trend,
    exportJSON, importJSON, reset
  };
})();
