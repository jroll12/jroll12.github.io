/* ============================================================
   Cruise Prep — UI
   ============================================================ */

const App = (function () {

  /* ---------- tiny helpers ---------- */
  const $  = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function mmss(sec) {
    sec = Math.max(0, Math.ceil(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + String(s).padStart(2, '0');
  }
  function mins(sec) { return Math.round(sec / 60); }
  function pretty(iso) {
    const d = PLAN.parseISO(iso);
    return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  }
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { t.hidden = true; }, 2100);
  }

  /* ---------- state ---------- */
  let view = 'today';
  let selected = clampToPlan(PLAN.todayISO());

  function clampToPlan(iso) {
    if (PLAN.dayByDate(iso)) return iso;
    return iso < PLAN.START_DATE ? PLAN.START_DATE : PLAN.END_DATE;
  }
  function selectedDay() { return PLAN.dayByDate(selected); }
  function isToday(iso) { return iso === PLAN.todayISO(); }

  /* Day number used for progress maths: how far the plan has actually come. */
  function currentDayNumber() {
    const t = PLAN.todayISO();
    if (t < PLAN.START_DATE) return 0;
    if (t > PLAN.END_DATE) return PLAN.TOTAL_DAYS;
    return PLAN.dayByDate(t).day;
  }

  /* ============================================================
     Header
     ============================================================ */
  function renderHeader() {
    const t = PLAN.todayISO();
    const n = currentDayNumber();
    const daysToCruise = Math.round(
      (PLAN.parseISO(PLAN.END_DATE) - PLAN.parseISO(t)) / 86400000
    );

    let big, small;
    if (t < PLAN.START_DATE) {
      big = Math.round((PLAN.parseISO(PLAN.START_DATE) - PLAN.parseISO(t)) / 86400000);
      small = 'days until day 1';
    } else if (daysToCruise > 0) {
      big = daysToCruise; small = daysToCruise === 1 ? 'day to go' : 'days to go';
    } else if (daysToCruise === 0) {
      big = '🚢'; small = 'today';
    } else {
      big = '🚢'; small = 'plan complete';
    }

    $('#countdown').innerHTML = '<b>' + big + '</b><span>' + esc(small) + '</span>';
    $('#brandSub').textContent = n > 0
      ? 'Day ' + n + ' of ' + PLAN.TOTAL_DAYS
      : 'Starts ' + PLAN.parseISO(PLAN.START_DATE).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    $('#planProgress').style.width = (n / PLAN.TOTAL_DAYS * 100) + '%';
  }

  /* ============================================================
     Shared fragments
     ============================================================ */
  function dayNav() {
    const d = selectedDay();
    return '' +
      '<div class="daynav">' +
        '<button class="btn btn-sm" data-action="day-prev"' + (d.day === 1 ? ' disabled' : '') + '>‹ Prev</button>' +
        '<div class="daynav-mid">' +
          '<strong>Day ' + d.day + '</strong> · ' + esc(d.weekday) + ' ' + esc(d.label) +
          (isToday(d.date) ? '' : ' · <a href="#" data-action="day-today">jump to today</a>') +
        '</div>' +
        '<button class="btn btn-sm" data-action="day-next"' + (d.day === PLAN.TOTAL_DAYS ? ' disabled' : '') + '>Next ›</button>' +
      '</div>';
  }

  function protocolLine(d) {
    const c = PLAN.CIRCUITS[d.workout];
    if (c.kind === 'flow') return c.note;
    if (c.kind === 'fixed') return c.note;
    const p = d.phase, r = PLAN.roundsFor(d);
    return p.work + 's work : ' + p.rest + 's rest · ' + r + ' rounds · ' + p.roundRest + 's between rounds';
  }

  function sessionLength(d) {
    const s = Store.settings();
    return mins(PLAN.sessionSeconds(PLAN.buildSession(d, { warmup: s.warmup, cooldown: s.cooldown })));
  }

  function macroRow(tot, estimate) {
    return '<div class="macros">' +
      '<div class="macro"><b>' + tot.cal.toLocaleString() + '</b><span>cal' + (estimate ? '*' : '') + '</span></div>' +
      '<div class="macro macro-p"><b>' + tot.protein + 'g</b><span>protein</span></div>' +
      '<div class="macro macro-f"><b>' + tot.fat + 'g</b><span>fat</span></div>' +
      '<div class="macro macro-c"><b>' + tot.carb + 'g</b><span>carb</span></div>' +
    '</div>';
  }

  /* ============================================================
     View: Today
     ============================================================ */
  function renderToday() {
    const d = selectedDay();
    const rec = Store.day(d.date);
    const circuit = PLAN.CIRCUITS[d.workout];
    const menu = PLAN.MENUS[d.menu];
    const items = PLAN.menuItems(d.menu);
    const tot = PLAN.menuTotals(d.menu);
    const t = PLAN.todayISO();

    let banner = '';
    if (t < PLAN.START_DATE) {
      banner = '<div class="card"><div class="eyebrow">Not started yet</div>' +
        '<p class="muted" style="margin:0">Day 1 is ' + esc(pretty(PLAN.START_DATE)) +
        '. Everything below is ready to go — you can look around, tick things off from day one.</p></div>';
    } else if (t > PLAN.END_DATE) {
      banner = '<div class="card"><div class="eyebrow">Plan complete</div>' +
        '<p class="muted" style="margin:0">50 days done. Go enjoy the cruise.</p></div>';
    }

    const mealChecks = items.map((it, i) => {
      const done = rec.meals[i];
      return '<button class="check' + (done ? ' is-done' : '') + '" data-action="meal" data-i="' + i + '">' +
        '<span class="check-box">✓</span>' +
        '<span class="check-body">' +
          '<span class="check-title">' + esc(it.slot) + ' · ' + esc(it.time) + '</span>' +
          '<span class="check-sub">' + esc(it.base) + (it.seasoning ? ' <em>(' + esc(it.seasoning) + ')</em>' : '') + '</span>' +
          '<span class="check-meta">' + it.cal + ' cal · ' + it.protein + 'g protein' + (it.estimate ? ' (estimate)' : '') + '</span>' +
        '</span>' +
      '</button>';
    }).join('');

    const waterDots = Array.from({ length: PLAN.TARGETS.water }, (_, i) =>
      '<span class="dot' + (i < rec.water ? ' on' : '') + '"></span>').join('');

    $('#view-today').innerHTML =
      banner +
      dayNav() +

      '<div class="hero">' +
        '<div class="hero-top">' +
          '<div>' +
            '<div class="hero-day">Day ' + d.day + ' <small>of ' + PLAN.TOTAL_DAYS + '</small></div>' +
            '<div class="hero-date">' + esc(pretty(d.date)) + (isToday(d.date) ? ' · today' : '') + '</div>' +
          '</div>' +
          '<div class="right">' +
            '<div class="eyebrow" style="margin:0">Week ' + d.week + '</div>' +
            '<div style="font-size:13px;font-weight:650">' + esc(d.phase.id + ' ' + d.phase.name) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="hero-pills">' +
          '<span class="pill pill-teal">Circuit ' + d.workout + ' · ' + esc(circuit.name) + '</span>' +
          '<span class="pill pill-violet">Menu ' + d.menu + ' · ' + esc(menu.theme) + '</span>' +
          '<span class="pill pill-sky">11am–7pm window</span>' +
          (d.travel ? '<span class="pill pill-amber">Travel day — optional</span>' : '') +
        '</div>' +
        '<div class="spacer"></div>' +
        '<p class="fine" style="margin:10px 0 12px">' + esc(protocolLine(d)) + ' · about ' + sessionLength(d) + ' min</p>' +
        '<button class="btn btn-primary btn-block" data-action="start-workout">▶  Start Circuit ' + d.workout + '</button>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h2>Training</h2>' +
          '<span class="fine">' + esc(circuit.focus) + '</span></div>' +
        '<button class="check' + (rec.workout ? ' is-done' : '') + '" data-action="workout">' +
          '<span class="check-box">✓</span>' +
          '<span class="check-body">' +
            '<span class="check-title">Circuit ' + d.workout + ' — ' + esc(circuit.name) + '</span>' +
            '<span class="check-sub">' + esc(protocolLine(d)) + '</span>' +
          '</span>' +
        '</button>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h2>Eating — Menu ' + d.menu + '</h2>' +
          '<span class="fine">' + esc(menu.theme) + '</span></div>' +
        mealChecks +
        '<div class="sep"></div>' +
        macroRow(tot, menu.friday) +
        (menu.friday ? '<p class="fine" style="margin-top:8px">* Dinner is an estimate. Pizza night is not tracked — the week\'s average is what drives results, not any single day.</p>' : '') +
        '<div class="sep"></div>' +
        '<button class="check' + (rec.protein ? ' is-done' : '') + '" data-action="protein">' +
          '<span class="check-box">✓</span>' +
          '<span class="check-body">' +
            '<span class="check-title">Hit protein (~' + PLAN.TARGETS.protein + 'g)</span>' +
            '<span class="check-sub">The one number worth defending every single day, Friday included.</span>' +
            '<span class="check-meta">' + Store.dayTotals(d.date).p + 'g logged so far — ' +
              '<a href="#" data-goto="eat">log what you ate</a></span>' +
          '</span>' +
        '</button>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h2>Water</h2><span class="fine">' + rec.water + ' / ' + PLAN.TARGETS.water + ' glasses</span></div>' +
        '<div class="counter">' +
          '<button class="counter-btn" data-action="water-down">−</button>' +
          '<span class="counter-val">' + rec.water + '</span>' +
          '<button class="counter-btn" data-action="water-up">+</button>' +
          '<span class="dots">' + waterDots + '</span>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h2>Notes</h2></div>' +
        '<textarea id="dayNotes" placeholder="Energy, hunger, soreness, what you actually ate…">' + esc(rec.notes) + '</textarea>' +
      '</div>';

    const ta = $('#dayNotes');
    if (ta) {
      let tmr;
      ta.addEventListener('input', () => {
        clearTimeout(tmr);
        const iso = d.date, val = ta.value;
        tmr = setTimeout(() => Store.setNotes(iso, val), 400);
      });
    }
  }

  /* ============================================================
     View: Train
     ============================================================ */
  function renderTrain() {
    const d = selectedDay();
    const c = PLAN.CIRCUITS[d.workout];
    const s = Store.settings();

    let body;
    if (c.kind === 'hiit') {
      body = c.exercises.map((e, i) =>
        '<div class="ex"><span class="ex-n">' + (i + 1) + '</span><span>' +
          '<span class="ex-name">' + esc(e.name) + '</span>' +
          '<span class="ex-cue">' + esc(e.cue) + '</span>' +
        '</span></div>').join('');
    } else {
      body = c.steps.map((e, i) =>
        '<div class="ex"><span class="ex-n">' + (i + 1) + '</span><span>' +
          '<span class="ex-name">' + esc(e.name) + ' <span class="fine">· ' + e.seconds + 's</span></span>' +
          (e.cue ? '<span class="ex-cue">' + esc(e.cue) + '</span>' : '') +
        '</span></div>').join('');
    }

    const phaseRows = PLAN.PHASES.filter(p => p.id !== 'TRAVEL').map(p =>
      '<tr' + (p.id === d.phase.id ? ' class="is-today"' : '') + '>' +
        '<td><strong>' + p.id + '</strong> ' + esc(p.name) + '</td>' +
        '<td class="num">' + p.from + '–' + p.to + '</td>' +
        '<td class="num">' + p.work + 's : ' + p.rest + 's</td>' +
        '<td class="num">' + (p.roundsByCircuit ? '3 or 2' : p.rounds) + '</td>' +
        '<td class="num">' + p.roundRest + 's</td>' +
      '</tr>').join('');

    $('#view-train').innerHTML =
      dayNav() +

      '<div class="card">' +
        '<div class="eyebrow">' + esc(d.phase.id + ' ' + d.phase.name) + ' · ' + esc(c.focus) + '</div>' +
        '<div class="card-head"><h2 style="font-size:19px">Circuit ' + d.workout + ' — ' + esc(c.name) + '</h2></div>' +
        '<p class="muted" style="font-size:13.5px">' + esc(protocolLine(d)) + '</p>' +
        '<p class="fine">About ' + sessionLength(d) + ' minutes including ' +
          (s.warmup ? 'warm-up' : 'no warm-up') + ' and ' + (s.cooldown ? 'cool-down' : 'no cool-down') + '. ' +
          (c.kind === 'hiit' ? esc(d.phase.blurb) : '') + '</p>' +
        '<button class="btn btn-primary btn-block" data-action="start-workout">▶  Start session</button>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h2>The circuit</h2>' +
          '<span class="fine">' + (c.kind === 'hiit' ? PLAN.roundsFor(d) + ' rounds' : c.kind === 'fixed' ? c.rounds + ' rounds' : 'one flow') + '</span>' +
        '</div>' + body +
      '</div>' +

      '<details class="acc"><summary>Warm-up (3 min, every session)</summary><div>' +
        PLAN.WARMUP.steps.map(x => '<div class="ex"><span class="ex-n">·</span><span><span class="ex-name">' + esc(x.name) + '</span><span class="ex-cue">' + x.seconds + ' seconds</span></span></div>').join('') +
      '</div></details>' +

      '<details class="acc"><summary>Cool-down (2–3 min, every session)</summary><div>' +
        PLAN.COOLDOWN.steps.map(x => '<div class="ex"><span class="ex-n">·</span><span><span class="ex-name">' + esc(x.name) + '</span><span class="ex-cue">' + x.seconds + ' seconds</span></span></div>').join('') +
      '</div></details>' +

      '<div class="card">' +
        '<div class="card-head"><h2>Session settings</h2></div>' +
        toggleRow('sound',     'Sound cues',      'Beeps on the last 3 seconds and at every switch.') +
        toggleRow('voice',     'Spoken cues',     'Calls out each exercise so you can look away.') +
        toggleRow('warmup',    'Include warm-up', 'Adds the 3-minute warm-up to the front.') +
        toggleRow('cooldown',  'Include cool-down','Adds the stretch sequence at the end.') +
        toggleRow('keepAwake', 'Keep screen on',  'Uses the wake lock where the browser supports it.') +
      '</div>' +

      '<div class="card card-flush">' +
        '<div style="padding:16px 16px 6px"><h2>Intensity progression</h2>' +
        '<p class="fine">This is what makes week 7 harder than week 1.</p></div>' +
        '<div class="scroll-x"><table class="tbl">' +
          '<thead><tr><th>Phase</th><th>Days</th><th>Work : Rest</th><th>Rounds</th><th>Round rest</th></tr></thead>' +
          '<tbody>' + phaseRows + '</tbody>' +
        '</table></div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h2>Safety</h2></div>' +
        '<ul class="list">' + PLAN.REFERENCE.safety.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      '</div>';
  }

  function toggleRow(key, label, sub) {
    const on = !!Store.settings()[key];
    return '<div class="switch">' +
      '<div><div class="switch-lbl">' + esc(label) + '</div><div class="switch-sub">' + esc(sub) + '</div></div>' +
      '<button class="toggle' + (on ? ' on' : '') + '" data-action="toggle-setting" data-key="' + key + '" aria-pressed="' + on + '" aria-label="' + esc(label) + '"></button>' +
    '</div>';
  }

  /* ============================================================
     View: Eat
     ============================================================ */
  function renderEat() {
    const d = selectedDay();
    const menu = PLAN.MENUS[d.menu];
    const items = PLAN.menuItems(d.menu);
    const tot = PLAN.menuTotals(d.menu);
    const rec = Store.day(d.date);
    const checked = Store.groceryWeek(d.week);

    const rows = items.map((it, i) =>
      '<button class="check' + (rec.meals[i] ? ' is-done' : '') + '" data-action="meal" data-i="' + i + '">' +
        '<span class="check-box">✓</span>' +
        '<span class="check-body">' +
          '<span class="check-title">' + esc(it.slot) + ' · ' + esc(it.time) + '</span>' +
          '<span class="check-sub">' + esc(it.base) + (it.seasoning ? ' <em>(' + esc(it.seasoning) + ')</em>' : '') + '</span>' +
          '<span class="check-meta">' + it.cal + ' cal · ' + it.protein + 'P / ' + it.fat + 'F / ' + it.carb + 'C</span>' +
          (it.cue ? '<span class="check-meta">' + esc(it.cue) + '</span>' : '') +
        '</span>' +
      '</button>').join('');

    const grocery = PLAN.GROCERIES.map(sec =>
      '<div style="margin-bottom:14px">' +
        '<div class="eyebrow">' + esc(sec.section) + '</div>' +
        sec.items.map(item => {
          const key = sec.section + '|' + item;
          const on = !!checked[key];
          return '<button class="check' + (on ? ' is-done' : '') + '" data-action="grocery" data-key="' + esc(key) + '" style="padding:9px 11px">' +
            '<span class="check-box" style="width:19px;height:19px">✓</span>' +
            '<span class="check-body"><span class="check-title" style="font-size:13.5px">' + esc(item) + '</span></span>' +
          '</button>';
        }).join('') +
      '</div>').join('');

    $('#view-eat').innerHTML =
      dayNav() +
      logCard(d) +

      '<div class="card">' +
        '<div class="eyebrow">Menu ' + d.menu + ' · ' + esc(menu.weekday || d.weekdayShort) + '</div>' +
        '<div class="card-head"><h2 style="font-size:19px">' + esc(menu.theme) + '</h2></div>' +
        (menu.note ? '<p class="muted" style="font-size:13.5px">' + esc(menu.note) + '</p>' : '') +
        rows +
        '<div class="sep"></div>' +
        macroRow(tot, menu.friday) +
        '<p class="fine" style="margin-top:10px">' +
          (menu.friday
            ? 'Friday typically lands around 2,400–2,800 total. That is fine and it is planned for — Friday is a real weekly carb refeed, not a slip.'
            : 'Target is about ' + PLAN.TARGETS.calories.toLocaleString() + ' cal. The template lands a little under on purpose, so you have room for an extra egg or a bigger portion on the hungry days.') +
        '</p>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h2>Fasting window</h2><span class="pill pill-sky">16:8</span></div>' +
        '<p class="muted" style="font-size:13.5px;margin:0">Eat 11:00 AM – 7:00 PM. Fast 7:00 PM – 11:00 AM. ' +
        'Water, black coffee and plain tea are fine during the fast.</p>' +
      '</div>' +

      '<details class="acc"><summary>Swaps that do not break the math</summary><div>' +
        '<p class="fine">The template is protein + 2 cups veg + 1 starch per meal, dairy + nut butter for snacks. ' +
        'Any of your confirmed foods can sub in at the same portion size — cottage cheese for yogurt, an extra egg for a protein bump — without moving the totals by more than a few grams.</p>' +
      '</div></details>' +

      '<div class="card">' +
        '<div class="card-head"><h2>Grocery list — week ' + d.week + '</h2>' +
          '<button class="btn btn-sm btn-ghost" data-action="clear-grocery">Reset</button></div>' +
        '<p class="fine">Repeats weekly. Ticks are per week, so week ' + d.week + ' starts clean.</p>' +
        grocery +
      '</div>';
  }

  /* ============================================================
     View: Progress
     ============================================================ */
  function renderProgress() {
    const n = currentDayNumber();
    const st = Store.stats(Math.max(n, 1));
    const tr = Store.trend();
    const ws = Store.weights();

    const heat = PLAN.CALENDAR.map(d => {
      const rec = Store.peekDay(d.date);
      let lvl = 0;
      if (rec) {
        const meals = rec.meals.filter(Boolean).length;
        if (rec.workout && meals === 4 && rec.protein) lvl = 3;
        else if (rec.workout && meals >= 2) lvl = 2;
        else if (rec.workout || meals > 0) lvl = 1;
      }
      const future = n > 0 ? d.day > n : true;
      return '<div class="heat-cell lvl' + lvl + (isToday(d.date) ? ' today' : '') + (future ? ' future' : '') + '"' +
        ' data-action="heat" data-date="' + d.date + '"' +
        ' title="Day ' + d.day + ' · ' + esc(d.label) + ' · Circuit ' + d.workout + '">' + d.day + '</div>';
    }).join('');

    const weightRows = ws.length
      ? ws.slice().reverse().map(w => {
          const delta = w.lbs - ws[0].lbs;
          return '<tr><td>' + esc(PLAN.parseISO(w.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })) + '</td>' +
            '<td class="num">' + w.lbs.toFixed(1) + ' lbs</td>' +
            '<td class="num">' + (delta === 0 ? '—' : (delta > 0 ? '+' : '') + delta.toFixed(1)) + '</td>' +
            '<td class="right"><button class="btn btn-sm btn-ghost" data-action="del-weight" data-date="' + w.date + '">✕</button></td></tr>';
        }).join('')
      : '<tr><td colspan="4" class="fine">No weigh-ins yet. Same day each week, morning, after the bathroom, before eating.</td></tr>';

    $('#view-progress').innerHTML =
      '<div class="card">' +
        '<div class="card-head"><h2>Adherence</h2><span class="fine">' +
          (n > 0 ? 'through day ' + n : 'not started') + '</span></div>' +
        '<div class="stats">' +
          '<div class="stat"><div class="stat-num">' + st.workouts + '</div><div class="stat-lbl">Workouts</div></div>' +
          '<div class="stat"><div class="stat-num">' + st.workoutPct + '%</div><div class="stat-lbl">Sessions hit</div></div>' +
          '<div class="stat"><div class="stat-num">' + st.proteinPct + '%</div><div class="stat-lbl">Protein days</div></div>' +
          '<div class="stat"><div class="stat-num">' + st.streak + '</div><div class="stat-lbl">Day streak</div></div>' +
          '<div class="stat"><div class="stat-num">' + st.perfect + '</div><div class="stat-lbl">Perfect days</div></div>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h2>Weight</h2><span class="fine">weekly, same conditions</span></div>' +
        weightChart(ws) +
        (tr.ok
          ? '<div class="advice ' + tr.tone + '"><b>' +
              (tr.lost >= 0 ? '−' : '+') + Math.abs(tr.lost).toFixed(1) + ' lbs over ' + tr.days + ' days · ' +
              tr.perWeek.toFixed(2) + ' lbs/week</b>' + esc(tr.advice) + '</div>'
          : '<div class="advice"><b>Not enough data yet</b>Log at least two weigh-ins and the pace check will appear here automatically.</div>') +
        '<div class="sep"></div>' +
        '<form class="inline-form" id="weightForm">' +
          '<label class="field"><span>Date</span><input type="date" id="wDate" value="' + PLAN.todayISO() + '" required></label>' +
          '<label class="field"><span>Weight (lbs)</span><input type="number" id="wLbs" step="0.1" min="50" max="600" placeholder="' + PLAN.TARGETS.startWeight + '" required></label>' +
          '<button class="btn btn-primary" type="submit">Log</button>' +
        '</form>' +
        '<div class="sep"></div>' +
        '<div class="scroll-x"><table class="tbl"><thead><tr><th>Date</th><th>Weight</th><th>Change</th><th></th></tr></thead>' +
          '<tbody>' + weightRows + '</tbody></table></div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h2>50 days</h2><span class="fine">tap a day to open it</span></div>' +
        '<div class="heat">' + heat + '</div>' +
        '<div class="heat-legend">' +
          '<span>Nothing</span>' +
          '<span class="heat-key" style="background:var(--card-2);border:1px solid var(--line-soft)"></span>' +
          '<span class="heat-key lvl1" style="background:rgba(52,211,153,.20)"></span>' +
          '<span class="heat-key lvl2" style="background:rgba(52,211,153,.42)"></span>' +
          '<span class="heat-key lvl3" style="background:var(--ok)"></span>' +
          '<span>Perfect day</span>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h2>How to adjust</h2></div>' +
        '<ul class="list">' + PLAN.REFERENCE.tracking.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      '</div>' +

      '<div class="card" id="data">' +
        '<div class="card-head"><h2>Data</h2></div>' +
        '<p class="fine">Everything lives in this browser only. Clearing site data wipes it, so export a backup now and then.</p>' +
        '<div class="btn-row">' +
          '<button class="btn btn-sm" data-action="export">Export backup</button>' +
          '<button class="btn btn-sm" data-action="import">Import backup</button>' +
          '<button class="btn btn-sm btn-danger" data-action="reset">Erase all data</button>' +
        '</div>' +
        '<input type="file" id="importFile" accept="application/json,.json" hidden>' +
      '</div>';

    const f = $('#weightForm');
    if (f) f.addEventListener('submit', e => {
      e.preventDefault();
      const date = $('#wDate').value, lbs = $('#wLbs').value;
      if (Store.addWeight(date, lbs)) { toast('Weigh-in saved'); $('#wLbs').value = ''; refresh(); }
      else toast('Check the date and weight');
    });

    const fi = $('#importFile');
    if (fi) fi.addEventListener('change', () => {
      const file = fi.files && fi.files[0];
      if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        try { Store.importJSON(r.result); toast('Backup restored'); refresh(); }
        catch (err) { toast('That file did not look like a backup'); }
      };
      r.readAsText(file);
      fi.value = '';
    });
  }

  /* Line chart: logged weights against the plan's projected trajectory. */
  function weightChart(ws) {
    const W = 640, H = 220, padL = 40, padR = 14, padT = 16, padB = 26;
    const start = PLAN.parseISO(PLAN.START_DATE).getTime();
    const end   = PLAN.parseISO(PLAN.END_DATE).getTime();
    const startW = Store.settings().startWeight || PLAN.TARGETS.startWeight;
    const projEnd = startW - 9; // the plan's realistic 8–10 lb projection

    const values = ws.map(w => w.lbs).concat([startW, projEnd]);
    let lo = Math.min.apply(null, values) - 2;
    let hi = Math.max.apply(null, values) + 2;
    if (hi - lo < 6) { const mid = (hi + lo) / 2; lo = mid - 3; hi = mid + 3; }

    const x = t => padL + (t - start) / (end - start) * (W - padL - padR);
    const y = v => padT + (hi - v) / (hi - lo) * (H - padT - padB);

    const gridVals = [];
    const step = (hi - lo) / 4;
    for (let i = 0; i <= 4; i++) gridVals.push(lo + step * i);

    const grid = gridVals.map(v =>
      '<line x1="' + padL + '" y1="' + y(v).toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y(v).toFixed(1) + '" stroke="currentColor" stroke-opacity=".12"/>' +
      '<text x="' + (padL - 7) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end" font-size="10" fill="currentColor" fill-opacity=".45">' + v.toFixed(0) + '</text>'
    ).join('');

    const proj = '<line x1="' + x(start) + '" y1="' + y(startW).toFixed(1) + '" x2="' + x(end) + '" y2="' + y(projEnd).toFixed(1) +
      '" stroke="#a78bfa" stroke-width="1.5" stroke-dasharray="5 5" stroke-opacity=".75"/>';

    let line = '', dots = '';
    if (ws.length) {
      const pts = ws.map(w => [x(PLAN.parseISO(w.date).getTime()), y(w.lbs)]);
      line = '<polyline fill="none" stroke="#2dd4bf" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="' +
        pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '"/>';
      dots = pts.map(p => '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="4" fill="#2dd4bf" stroke="var(--card)" stroke-width="2"/>').join('');
    }

    const todayT = PLAN.parseISO(PLAN.todayISO()).getTime();
    const marker = (todayT >= start && todayT <= end)
      ? '<line x1="' + x(todayT).toFixed(1) + '" y1="' + padT + '" x2="' + x(todayT).toFixed(1) + '" y2="' + (H - padB) +
        '" stroke="currentColor" stroke-opacity=".3" stroke-dasharray="2 4"/>'
      : '';

    const axis = ['Aug 22', 'Sep 5', 'Sep 19', 'Oct 3', 'Oct 10'].map((lbl, i) => {
      const t = start + (end - start) * (i / 4);
      return '<text x="' + x(t).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity=".45">' + lbl + '</text>';
    }).join('');

    return '<div class="chart-wrap" style="color:var(--text)">' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Weight over the 50 days">' +
        grid + marker + proj + line + dots + axis +
      '</svg>' +
      '<p class="fine" style="margin-top:6px"><span style="color:#a78bfa">┄</span> projected pace (about 9 lbs over 50 days) · ' +
      '<span style="color:#2dd4bf">━</span> your weigh-ins</p>' +
    '</div>';
  }

  /* ============================================================
     View: Plan
     ============================================================ */
  function renderPlan() {
    const today = PLAN.todayISO();

    const calRows = PLAN.CALENDAR.map(d => {
      const cls = isToday(d.date) ? ' class="is-today"' : (d.date < today ? ' class="is-past"' : '');
      return '<tr' + cls + ' data-action="cal-row" data-date="' + d.date + '" style="cursor:pointer">' +
        '<td class="num">' + d.day + '</td>' +
        '<td class="nowrap">' + esc(d.label) + '</td>' +
        '<td>' + esc(d.weekdayShort) + '</td>' +
        '<td class="num">' + d.week + '</td>' +
        '<td class="nowrap">' + esc(d.phase.id + ' ' + d.phase.name) + '</td>' +
        '<td class="nowrap">' + d.workout + ' — ' + esc(PLAN.CIRCUITS[d.workout].name) + '</td>' +
        '<td>' + d.menu + (d.menu === 'G' ? ' (pizza)' : '') + '</td>' +
      '</tr>';
    }).join('');

    const circuits = Object.keys(PLAN.CIRCUITS).map(k => {
      const c = PLAN.CIRCUITS[k];
      const list = (c.exercises || c.steps).map((e, i) =>
        '<div class="ex"><span class="ex-n">' + (i + 1) + '</span><span>' +
          '<span class="ex-name">' + esc(e.name) + (e.seconds ? ' <span class="fine">· ' + e.seconds + 's</span>' : '') + '</span>' +
          (e.cue ? '<span class="ex-cue">' + esc(e.cue) + '</span>' : '') +
        '</span></div>').join('');
      return '<details class="acc"><summary><span>Circuit ' + k + ' — ' + esc(c.name) + '</span>' +
        '<span class="fine">' + esc(c.focus) + '</span></summary><div>' +
        (c.note ? '<p class="fine">' + esc(c.note) + '</p>' : '') + list + '</div></details>';
    }).join('');

    $('#view-plan').innerHTML =
      '<div class="card">' +
        '<div class="card-head"><h2>Quick reference</h2></div>' +
        '<div class="scroll-x"><table class="tbl"><tbody>' +
          row('Duration', '50 days · Aug 22 → Oct 10, 2026') +
          row('Goal', 'Fat loss + visible core definition') +
          row('Training', '20-min bodyweight HIIT, ~6 days/week, no equipment') +
          row('Eating pattern', '16:8 intermittent fasting, 11:00 AM – 7:00 PM') +
          row('Meal structure', '2 meals + 2 snacks') +
          row('Daily calories', '~1,950 (6 days) / ~2,600–2,800 Friday') +
          row('Daily protein', '~180–190g every day, Friday included') +
          row('Projected loss', 'Roughly 8–10 lbs over 50 days — realistic, not guaranteed') +
        '</tbody></table></div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h2>The math</h2></div>' +
        '<div class="scroll-x"><table class="tbl"><tbody>' +
          PLAN.REFERENCE.math.map(m => row(m[0], m[1])).join('') +
        '</tbody></table></div>' +
        '<p class="fine" style="margin-top:10px">Moderate-carb, moderate-to-higher-fat by design — it is built around the foods you actually eat rather than forcing in a textbook macro split. Friday\'s pizza works as a genuine weekly carb refeed.</p>' +
      '</div>' +

      '<details class="acc"><summary>Assumptions this plan rests on</summary><div>' +
        '<ul class="list">' + PLAN.REFERENCE.assumptions.map(a => '<li>' + esc(a) + '</li>').join('') + '</ul>' +
      '</div></details>' +

      '<div class="card">' +
        '<div class="card-head"><h2>The circuits</h2></div>' + circuits +
      '</div>' +

      '<div class="card card-flush">' +
        '<div style="padding:16px 16px 8px"><h2>Full 50-day calendar</h2><p class="fine">Tap any row to open that day.</p></div>' +
        '<div class="scroll-x" style="max-height:520px;overflow-y:auto">' +
          '<table class="tbl"><thead><tr><th>Day</th><th>Date</th><th>Wk</th><th>Week</th><th>Phase</th><th>Workout</th><th>Menu</th></tr></thead>' +
          '<tbody>' + calRows + '</tbody></table>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-head"><h2>Final notes</h2></div>' +
        '<ul class="list">' + PLAN.REFERENCE.notes.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      '</div>';
  }

  function row(k, v) {
    return '<tr><td class="muted" style="width:42%">' + esc(k) + '</td><td><strong>' + esc(v) + '</strong></td></tr>';
  }

  /* ============================================================
     Food log
     ============================================================ */
  function logCard(d) {
    const entries = Store.log(d.date);
    const tot = Store.dayTotals(d.date);
    const target = PLAN.TARGETS.protein;
    const pct = Math.min(1, tot.p / target);
    const C = 2 * Math.PI * 40;
    const calTarget = PLAN.MENUS[d.menu].friday ? PLAN.TARGETS.caloriesFriday : PLAN.TARGETS.calories;

    const rows = entries.length
      ? entries.slice().sort((a, b) => a.ts - b.ts).map(i =>
          '<div class="logitem">' +
            '<div class="logitem-body">' +
              '<div class="logitem-name">' + esc(i.name) + '</div>' +
              '<div class="logitem-sub">' + esc(fmtQty(i)) + ' · ' + i.cal + ' cal · ' + i.f + 'f / ' + i.c + 'c</div>' +
            '</div>' +
            '<div class="logitem-p">' + i.p + 'g</div>' +
            '<button class="logitem-del" data-action="del-log" data-uid="' + esc(i.uid) + '" aria-label="Remove ' + esc(i.name) + '">✕</button>' +
          '</div>').join('')
      : '<div class="log-empty">Nothing logged yet. Add what you actually ate — it does not have to match the plan.</div>';

    const planned = PLAN.menuItems(d.menu).map((it, i) => {
      const already = entries.some(e => e.src === 'plan' && e.slot === i);
      return '<button class="chip chip-plan' + (already ? ' is-logged' : '') + '" data-action="log-planned" data-i="' + i + '">' +
        (already ? '✓ ' : '+ ') + esc(it.slot) + '</button>';
    }).join('');

    return '<div class="card">' +
      '<div class="card-head"><h2>What you actually ate</h2>' +
        (entries.length ? '<button class="btn btn-sm btn-ghost" data-action="clear-log">Clear</button>' : '') +
      '</div>' +

      '<div class="logsum">' +
        '<div class="ring">' +
          '<svg viewBox="0 0 92 92" aria-hidden="true">' +
            '<circle class="ring-track" cx="46" cy="46" r="40"></circle>' +
            '<circle class="ring-fill' + (tot.p >= target ? ' over' : '') + '" cx="46" cy="46" r="40" ' +
              'stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - pct)).toFixed(1) + '"></circle>' +
          '</svg>' +
          '<div class="ring-center"><div class="ring-num">' + Math.round(tot.p) + '</div>' +
          '<div class="ring-lbl">of ' + target + 'g</div></div>' +
        '</div>' +
        '<div class="logsum-rest">' +
          '<div class="logsum-line"><span class="muted">Protein</span><span>' + tot.p + ' / ' + target + ' g</span></div>' +
          '<div class="logsum-line"><span class="muted">Calories</span><span>' + tot.cal.toLocaleString() + ' / ~' + calTarget.toLocaleString() + '</span></div>' +
          '<div class="logsum-line"><span class="muted">Fat / Carb</span><span>' + tot.f + 'g / ' + tot.c + 'g</span></div>' +
        '</div>' +
      '</div>' +

      '<div class="sep"></div>' +
      '<div class="eyebrow">Log the planned meals</div>' +
      '<div class="chips" style="margin-bottom:14px">' + planned + '</div>' +

      '<button class="btn btn-primary btn-block" data-action="add-food">+  Add anything else</button>' +

      '<div class="sep"></div>' +
      rows +
    '</div>';
  }

  function fmtQty(i) {
    const q = Math.round(i.qty * 100) / 100;
    return q + ' ' + plural(i.unit, q);
  }

  /* "6 oz" and "12 oz" both read fine; "2 cups" needs the s. */
  const NO_PLURAL = /^(oz|g|kg|ml|\d)/;
  function plural(unit, q) {
    if (q === 1 || NO_PLURAL.test(unit)) return unit;
    return unit + 's';
  }

  /* ============================================================
     Food picker sheet
     ============================================================ */
  const Sheet = {
    mode: null,
    ctx: {},

    open(mode, ctx) {
      this.mode = mode;
      this.ctx = ctx || {};
      $('#sheetBackdrop').hidden = false;
      document.body.style.overflow = 'hidden';
      this.render();
    },

    close() {
      Scanner.stop();
      this.mode = null;
      this.ctx = {};
      $('#sheetBackdrop').hidden = true;
      document.body.style.overflow = '';
      refresh();
    },

    back() {
      Scanner.stop();
      this.open('search');
    },

    render() {
      const body = $('#sheetBody');
      $('#sheetBack').hidden = (this.mode === 'search');
      $('#sheetTitle').textContent = {
        search: 'Add food', qty: 'How much?', scan: 'Scan a barcode',
        barcodeqty: 'How much?', custom: 'Custom item'
      }[this.mode] || 'Add food';

      if (this.mode === 'search')     return this.renderSearch(body);
      if (this.mode === 'qty')        return this.renderQty(body);
      if (this.mode === 'scan')       return this.renderScan(body);
      if (this.mode === 'barcodeqty') return this.renderBarcodeQty(body);
      if (this.mode === 'custom')     return this.renderCustom(body);
    },

    renderSearch(body) {
      const recents = Store.recentFoods(8).filter(r => Store.findFood(r.foodId));
      const customs = Store.customFoods();

      body.innerHTML =
        '<input type="text" id="foodSearch" placeholder="Search foods — chicken, yogurt, pizza…" autocomplete="off">' +
        '<div class="btn-row" style="margin:12px 0">' +
          '<button class="btn btn-sm" data-action="open-scan">Scan barcode</button>' +
          '<button class="btn btn-sm" data-action="open-custom">Custom item</button>' +
        '</div>' +
        (recents.length
          ? '<div class="eyebrow">Recent</div><div class="chips" style="margin-bottom:14px">' +
            recents.map(r => '<button class="chip" data-action="pick-food" data-id="' + esc(r.foodId) + '">' +
              esc(r.name) + '</button>').join('') + '</div>'
          : '') +
        (customs.length
          ? '<div class="eyebrow">Your items</div><div class="chips" style="margin-bottom:14px">' +
            customs.map(f => '<button class="chip" data-action="pick-food" data-id="' + esc(f.id) + '">' +
              esc(f.name) + '</button>').join('') + '</div>'
          : '') +
        '<div id="foodResults"></div>';

      const input = $('#foodSearch');
      const results = $('#foodResults');
      const draw = () => {
        const q = input.value.trim();
        if (!q) { results.innerHTML = ''; return; }
        const hits = FOODS.search(q).concat(
          Store.customFoods().filter(f => f.name.toLowerCase().includes(q.toLowerCase()))
        );
        results.innerHTML = hits.length
          ? '<div class="eyebrow">Results</div>' + hits.map(f => foodRow(f)).join('')
          : '<div class="sheet-hint">Nothing matched “' + esc(q) + '”.<br>' +
            'Try a barcode, or add it as a custom item.</div>';
      };
      input.addEventListener('input', draw);
      setTimeout(() => input.focus(), 60);
    },

    renderQty(body) {
      const f = this.ctx.food;
      const qty = this.ctx.qty;
      const m = FOODS.scale(f, qty);
      body.innerHTML =
        '<div class="qty-head">' +
          '<div class="qty-name">' + esc(f.name) + '</div>' +
          '<div class="qty-serving">per ' + esc(f.serving) + ': ' + f.cal + ' cal · ' + f.p + 'g protein</div>' +
        '</div>' +
        '<div class="qty-control">' +
          '<button class="qty-btn" data-action="qty-down">−</button>' +
          '<input type="number" class="qty-input" id="qtyInput" value="' + qty + '" step="' + f.step + '" min="0" inputmode="decimal">' +
          '<button class="qty-btn" data-action="qty-up">+</button>' +
        '</div>' +
        '<div class="center qty-serving" style="margin:-8px 0 4px">' + esc(plural(f.serving, qty)) + '</div>' +
        '<div class="qty-macros">' + macroRow({ cal: m.cal, protein: m.p, fat: m.f, carb: m.c }) + '</div>' +
        '<button class="btn btn-primary btn-block" data-action="confirm-qty">Add to today</button>';

      const inp = $('#qtyInput');
      inp.addEventListener('input', () => {
        const v = parseFloat(inp.value);
        if (isFinite(v) && v >= 0) { this.ctx.qty = v; this.renderQtyMacros(); }
      });
    },

    renderQtyMacros() {
      const f = this.ctx.food, m = FOODS.scale(f, this.ctx.qty);
      const el = $('.qty-macros');
      if (el) el.innerHTML = macroRow({ cal: m.cal, protein: m.p, fat: m.f, carb: m.c });
    },

    async renderScan(body) {
      body.innerHTML =
        '<div class="scan-frame"><video id="scanVideo" playsinline muted></video><div class="scan-reticle"></div></div>' +
        '<div class="scan-status" id="scanStatus">Point the camera at the barcode…</div>' +
        '<div class="sep"></div>' +
        '<label class="field"><span>Or type the number printed under the barcode</span>' +
          '<input type="text" id="manualCode" inputmode="numeric" placeholder="0123456789012"></label>' +
        '<button class="btn btn-block" data-action="lookup-manual">Look it up</button>' +
        '<p class="fine" style="margin-top:12px">Barcodes are looked up in Open Food Facts, a free public database. ' +
        'The number is sent to them; nothing else about you is. Results are saved locally so a rescan works offline.</p>';

      Scanner.start(
        $('#scanVideo'),
        code => this.lookupCode(code),
        err => { const el = $('#scanStatus'); if (el) { el.textContent = err; el.classList.add('scan-err'); } }
      );
    },

    async lookupCode(code) {
      const st = $('#scanStatus');
      if (st) { st.classList.remove('scan-err'); st.textContent = 'Looking up ' + code + '…'; }
      Scanner.stop();
      try {
        const res = await Scanner.lookup(code);
        if (!res.product) return this.lookupFailed(
          'That barcode is not in the database — plenty of products are missing from it.');
        this.open('barcodeqty', { product: res.product, grams: res.product.servingG || 100 });
      } catch (e) {
        this.lookupFailed('Could not reach the food database (' + (e.message || 'no connection') + ').');
      }
    },

    /* Every dead end offers the way forward rather than just the bad news. */
    lookupFailed(why) {
      const st = $('#scanStatus');
      if (!st) return;
      st.classList.add('scan-err');
      st.innerHTML = esc(why);
      const foot = document.createElement('div');
      foot.style.marginTop = '12px';
      foot.innerHTML = '<button class="btn btn-primary btn-block" data-action="open-custom">' +
        'Enter it by hand instead</button>';
      st.appendChild(foot);
    },

    renderBarcodeQty(body) {
      const pr = this.ctx.product;
      const g = this.ctx.grams;
      const e = Scanner.toEntry(pr, g);
      body.innerHTML =
        '<div class="qty-head">' +
          '<div class="qty-name">' + esc(pr.name) + '</div>' +
          '<div class="qty-serving">' + (pr.brand ? esc(pr.brand) + ' · ' : '') +
            'per 100g: ' + Math.round(pr.per100.cal || 0) + ' cal · ' + (pr.per100.p || 0) + 'g protein' +
            (pr.servingText ? '<br>label serving: ' + esc(pr.servingText) : '') + '</div>' +
        '</div>' +
        '<div class="qty-control">' +
          '<button class="qty-btn" data-action="g-down">−</button>' +
          '<input type="number" class="qty-input" id="gramInput" value="' + g + '" step="5" min="0" inputmode="numeric">' +
          '<button class="qty-btn" data-action="g-up">+</button>' +
        '</div>' +
        '<div class="center qty-serving" style="margin:-8px 0 4px">grams</div>' +
        '<div class="qty-macros">' + macroRow({ cal: e.cal, protein: e.p, fat: e.f, carb: e.c }) + '</div>' +
        '<button class="btn btn-primary btn-block" data-action="confirm-barcode">Add to today</button>' +
        '<p class="fine" style="margin-top:10px">Values come from the product label as submitted to Open Food Facts. ' +
        'Worth a sanity check against the package.</p>';

      const inp = $('#gramInput');
      inp.addEventListener('input', () => {
        const v = parseFloat(inp.value);
        if (isFinite(v) && v >= 0) {
          this.ctx.grams = v;
          const ne = Scanner.toEntry(pr, v);
          const el = $('.qty-macros');
          if (el) el.innerHTML = macroRow({ cal: ne.cal, protein: ne.p, fat: ne.f, carb: ne.c });
        }
      });
    },

    renderCustom(body) {
      body.innerHTML =
        '<p class="fine">Only protein really has to be right — the rest can stay blank if you do not know it.</p>' +
        '<label class="field"><span>Name</span><input type="text" id="cName" placeholder="Leftover chili"></label>' +
        '<label class="field"><span>Serving name</span><input type="text" id="cServing" placeholder="bowl" value="serving"></label>' +
        '<div class="grid-2">' +
          '<label class="field"><span>Protein (g)</span><input type="number" id="cP" step="0.1" min="0" placeholder="30"></label>' +
          '<label class="field"><span>Calories</span><input type="number" id="cCal" step="1" min="0" placeholder="400"></label>' +
        '</div>' +
        '<div class="grid-2">' +
          '<label class="field"><span>Fat (g)</span><input type="number" id="cF" step="0.1" min="0" placeholder="0"></label>' +
          '<label class="field"><span>Carbs (g)</span><input type="number" id="cC" step="0.1" min="0" placeholder="0"></label>' +
        '</div>' +
        '<label class="switch" style="border:0;padding:4px 0 12px">' +
          '<span><span class="switch-lbl">Save for reuse</span>' +
          '<span class="switch-sub">Keeps it in Your items for next time.</span></span>' +
          '<input type="checkbox" id="cSave" checked style="width:auto">' +
        '</label>' +
        '<button class="btn btn-primary btn-block" data-action="save-custom">Add to today</button>';
      setTimeout(() => $('#cName').focus(), 60);
    }
  };

  function foodRow(f) {
    return '<button class="food-row" data-action="pick-food" data-id="' + esc(f.id) + '">' +
      '<span class="food-row-body">' +
        '<span class="food-row-name">' + esc(f.name) + '</span>' +
        '<span class="food-row-sub">per ' + esc(f.serving) + ' · ' + f.cal + ' cal</span>' +
      '</span>' +
      '<span class="food-row-p">' + f.p + 'g</span>' +
    '</button>';
  }

  /* His plan portion for meat is 6oz, so start there rather than at 1. */
  function defaultQty(f) {
    if (f.serving === 'oz' && /protein/.test(f.tags || '')) return 6;
    return 1;
  }

  /* ============================================================
     Workout runner
     ============================================================ */
  const runner = {
    el: null, day: null, steps: null,

    open(d) {
      this.day = d;
      const s = Store.settings();
      this.steps = PLAN.buildSession(d, { warmup: s.warmup, cooldown: s.cooldown });
      this.el = $('#runner');
      this.el.hidden = false;
      document.body.style.overflow = 'hidden';
      $('#runnerTitle').textContent = 'Circuit ' + d.workout + ' — ' + PLAN.CIRCUITS[d.workout].name;
      this.syncMute();
      Timer.start(this.steps, {
        onStep: () => this.paint(),
        onTick: () => this.paint(),
        onState: () => this.paint(),
        onDone: () => this.done()
      });
    },

    close(silent) {
      Timer.stop();
      if (this.el) this.el.hidden = true;
      document.body.style.overflow = '';
      if (!silent) refresh();
    },

    done() {
      const iso = this.day.date;
      const rec = Store.day(iso);
      if (!rec.workout) Store.setDay(iso, { workout: true });
      this.paint();
      setTimeout(() => {
        this.close(true);
        refresh();
        toast('Circuit ' + this.day.workout + ' logged. Nice work.');
      }, 1400);
    },

    paint() {
      const step = Timer.current();
      if (!step) return;
      const rem = Timer.remaining();
      const total = step.seconds || 1;
      const frac = Math.max(0, Math.min(1, rem / total));

      const C = 2 * Math.PI * 108;
      const fill = $('#dialFill');
      fill.style.strokeDasharray = C.toFixed(1);
      fill.style.strokeDashoffset = (C * (1 - frac)).toFixed(1);

      $('#dialTime').textContent = mmss(rem);
      $('#dialKind').textContent =
        step.type === 'work' ? 'Work' :
        step.type === 'rest' ? 'Rest' :
        step.type === 'roundrest' ? 'Round break' :
        step.type === 'warmup' ? 'Warm-up' :
        step.type === 'cooldown' ? 'Cool-down' : 'Get ready';

      $('#runnerExercise').textContent =
        (step.type === 'rest' || step.type === 'roundrest') ? (step.next || 'Rest') : step.name;
      $('#runnerCue').textContent = step.cue || '';

      const idx = Timer.index(), all = Timer.all();
      const nxt = all[idx + 1];
      $('#runnerNext').textContent = nxt
        ? 'Next: ' + (nxt.type === 'rest' || nxt.type === 'roundrest' ? 'rest ' + nxt.seconds + 's' : nxt.name)
        : 'Last one — finish strong';

      $('#runnerRound').textContent = step.rounds && step.rounds > 1
        ? 'Round ' + step.round + ' of ' + step.rounds
        : (step.type === 'warmup' ? 'Warm-up' : step.type === 'cooldown' ? 'Cool-down' : '');

      $('#runnerElapsed').textContent = mmss(Timer.totalElapsed());
      $('#runnerLeft').textContent = mmss(Timer.totalRemaining());
      $('#btnPlay').textContent = Timer.isPaused() ? '▶' : '⏸';

      const kind = 'kind-' + (step.type === 'roundrest' ? 'rest' : step.type);
      if (this.el.dataset.kind !== kind) {
        this.el.className = 'runner ' + kind;
        this.el.dataset.kind = kind;
      }
    },

    syncMute() {
      $('#runnerMute').textContent = Store.settings().sound ? '🔊' : '🔇';
    }
  };

  /* ============================================================
     Events
     ============================================================ */
  function bind() {
    $('#tabs').addEventListener('click', e => {
      const b = e.target.closest('.tab');
      if (!b) return;
      go(b.dataset.view);
    });

    document.addEventListener('click', e => {
      const goto = e.target.closest('[data-goto]');
      if (goto) { e.preventDefault(); go(goto.dataset.goto); return; }

      const el = e.target.closest('[data-action]');
      if (!el) return;
      const a = el.dataset.action;
      const d = selectedDay();

      switch (a) {
        case 'day-prev':  if (d.day > 1) { selected = PLAN.dayByNumber(d.day - 1).date; refresh(); } break;
        case 'day-next':  if (d.day < PLAN.TOTAL_DAYS) { selected = PLAN.dayByNumber(d.day + 1).date; refresh(); } break;
        case 'day-today': e.preventDefault(); selected = clampToPlan(PLAN.todayISO()); refresh(); break;

        case 'start-workout': runner.open(d); break;
        case 'workout': Store.toggleWorkout(d.date); refresh(); break;
        case 'protein': Store.toggleProtein(d.date); refresh(); break;
        case 'meal':    Store.toggleMeal(d.date, Number(el.dataset.i)); refresh(); break;
        case 'water-up':   Store.setWater(d.date, Store.day(d.date).water + 1); refresh(); break;
        case 'water-down': Store.setWater(d.date, Store.day(d.date).water - 1); refresh(); break;

        case 'grocery': Store.toggleGrocery(d.week, el.dataset.key); refresh(); break;
        case 'clear-grocery': Store.clearGrocery(d.week); toast('Week ' + d.week + ' list reset'); refresh(); break;

        case 'toggle-setting': {
          const k = el.dataset.key;
          Store.setSetting(k, !Store.settings()[k]);
          refresh();
          runner.syncMute();
          break;
        }

        case 'heat':
        case 'cal-row':
          selected = el.dataset.date;
          go('today');
          break;

        /* ---- food log ---- */
        case 'add-food': Sheet.open('search'); break;
        case 'open-scan': Sheet.open('scan'); break;
        case 'open-custom': Sheet.open('custom'); break;

        case 'pick-food': {
          const f = Store.findFood(el.dataset.id);
          if (!f) { toast('That food is no longer saved'); break; }
          Sheet.open('qty', { food: f, qty: defaultQty(f) });
          break;
        }

        case 'qty-down': {
          const f = Sheet.ctx.food;
          Sheet.ctx.qty = Math.max(0, Math.round((Sheet.ctx.qty - f.step) * 100) / 100);
          Sheet.render();
          break;
        }
        case 'qty-up': {
          const f = Sheet.ctx.food;
          Sheet.ctx.qty = Math.round((Sheet.ctx.qty + f.step) * 100) / 100;
          Sheet.render();
          break;
        }

        case 'confirm-qty': {
          const f = Sheet.ctx.food, q = Sheet.ctx.qty;
          if (!(q > 0)) { toast('Set a quantity above zero'); break; }
          const m = FOODS.scale(f, q);
          Store.addLogItem(d.date, {
            name: f.name, qty: q, unit: f.serving,
            cal: m.cal, p: m.p, f: m.f, c: m.c,
            src: f.custom ? 'custom' : 'lib', foodId: f.id
          });
          toast('+' + m.p + 'g protein');
          Sheet.close();
          break;
        }

        case 'g-down': Sheet.ctx.grams = Math.max(0, Sheet.ctx.grams - 5); Sheet.render(); break;
        case 'g-up':   Sheet.ctx.grams = Sheet.ctx.grams + 5; Sheet.render(); break;

        case 'confirm-barcode': {
          const g = Sheet.ctx.grams;
          if (!(g > 0)) { toast('Set an amount above zero'); break; }
          const entry = Scanner.toEntry(Sheet.ctx.product, g);
          Store.addLogItem(d.date, entry);
          toast('+' + entry.p + 'g protein');
          Sheet.close();
          break;
        }

        case 'lookup-manual': {
          const code = ($('#manualCode').value || '').trim().replace(/\s/g, '');
          if (!/^\d{6,14}$/.test(code)) { toast('Enter the 8–13 digit number'); break; }
          Sheet.lookupCode(code);
          break;
        }

        case 'save-custom': {
          const name = ($('#cName').value || '').trim();
          const p = parseFloat($('#cP').value) || 0;
          if (!name) { toast('Give it a name'); break; }
          const food = {
            name: name,
            serving: ($('#cServing').value || 'serving').trim(),
            cal: Math.round(parseFloat($('#cCal').value) || 0),
            p: p,
            f: parseFloat($('#cF').value) || 0,
            c: parseFloat($('#cC').value) || 0,
            step: 1, tags: 'custom'
          };
          const saved = $('#cSave').checked ? Store.addCustomFood(food) : Object.assign({ id: 'once:' + Date.now() }, food);
          Store.addLogItem(d.date, {
            name: saved.name, qty: 1, unit: saved.serving,
            cal: saved.cal, p: saved.p, f: saved.f, c: saved.c,
            src: 'custom', foodId: $('#cSave').checked ? saved.id : null
          });
          toast('+' + saved.p + 'g protein');
          Sheet.close();
          break;
        }

        case 'log-planned': {
          const i = Number(el.dataset.i);
          const item = PLAN.menuItems(d.menu)[i];
          const existing = Store.log(d.date).find(e => e.src === 'plan' && e.slot === i);
          if (existing) {
            Store.removeLogItem(d.date, existing.uid);
            if (Store.day(d.date).meals[i]) Store.toggleMeal(d.date, i);
          } else {
            Store.addLogItem(d.date, {
              /* Short label — the full menu is right below on this tab. */
              name: item.slot + ' as planned', qty: 1, unit: 'serving',
              cal: item.cal, p: item.protein, f: item.fat, c: item.carb,
              src: 'plan', slot: i, foodId: 'plan:' + d.menu + ':' + i
            });
            if (!Store.day(d.date).meals[i]) Store.toggleMeal(d.date, i);
          }
          refresh();
          break;
        }

        case 'del-log': {
          const u = el.dataset.uid;
          const entry = Store.log(d.date).find(e => e.uid === u);
          Store.removeLogItem(d.date, u);
          if (entry && entry.src === 'plan' && Store.day(d.date).meals[entry.slot]) {
            Store.toggleMeal(d.date, entry.slot);
          }
          refresh();
          break;
        }

        case 'clear-log':
          if (confirm('Remove everything logged for this day?')) { Store.clearLog(d.date); refresh(); }
          break;

        case 'del-weight': Store.removeWeight(el.dataset.date); refresh(); break;
        case 'export': doExport(); break;
        case 'import': $('#importFile').click(); break;
        case 'reset':
          if (confirm('Erase every logged day, weigh-in and grocery tick? This cannot be undone.')) {
            Store.reset(); toast('All data erased'); refresh();
          }
          break;
      }
    });

    $('#sheetClose').addEventListener('click', () => Sheet.close());
    $('#sheetBack').addEventListener('click', () => Sheet.back());
    $('#sheetBackdrop').addEventListener('click', e => {
      if (e.target === $('#sheetBackdrop')) Sheet.close();
    });

    $('#runnerClose').addEventListener('click', () => runner.close());
    $('#btnPlay').addEventListener('click', () => Timer.toggle());
    $('#btnNext').addEventListener('click', () => Timer.next(false));
    $('#btnPrev').addEventListener('click', () => Timer.prev());
    $('#runnerMute').addEventListener('click', () => {
      Store.setSetting('sound', !Store.settings().sound);
      runner.syncMute();
    });

    document.addEventListener('keydown', e => {
      if (!$('#sheetBackdrop').hidden) {
        if (e.key === 'Escape') Sheet.close();
        return;
      }
      if ($('#runner').hidden) return;
      if (e.key === ' ') { e.preventDefault(); Timer.toggle(); }
      if (e.key === 'ArrowRight') Timer.next(false);
      if (e.key === 'ArrowLeft') Timer.prev();
      if (e.key === 'Escape') runner.close();
    });

    // A session that spans midnight should not silently log to the wrong day.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && $('#runner').hidden) refresh();
    });
  }

  function doExport() {
    const blob = new Blob([Store.exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cruise-prep-backup-' + PLAN.todayISO() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Backup downloaded');
  }

  /* ============================================================
     Routing / render
     ============================================================ */
  function go(v) {
    view = v;
    $$('.tab').forEach(b => b.classList.toggle('is-active', b.dataset.view === v));
    $$('.view').forEach(s => s.classList.toggle('is-active', s.id === 'view-' + v));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    refresh();
  }

  function refresh() {
    renderHeader();
    ({ today: renderToday, train: renderTrain, eat: renderEat, progress: renderProgress, plan: renderPlan }[view])();
  }

  function init() {
    bind();
    refresh();
  }

  return { init, go, refresh };
})();

document.addEventListener('DOMContentLoaded', App.init);
