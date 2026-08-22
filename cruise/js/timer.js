/* ============================================================
   Interval engine: audio cues, spoken cues, screen wake lock.
   Drift-free — remaining time is computed from timestamps, not
   accumulated from ticks.
   ============================================================ */

const Cues = (function () {
  let ctx = null;

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /* iOS/Safari need an audio node created inside a user gesture. */
  function unlock() {
    const c = ac();
    if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    g.gain.value = 0.0001;
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + 0.01);
    if ('speechSynthesis' in window) {
      // Priming utterance so the first real cue is not swallowed.
      const u = new SpeechSynthesisUtterance('');
      u.volume = 0;
      try { speechSynthesis.speak(u); } catch (e) { /* ignore */ }
    }
  }

  function tone(freq, duration, volume) {
    if (!Store.settings().sound) return;
    const c = ac();
    if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    const t = c.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume || 0.28, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + duration + 0.02);
  }

  const countdown = () => tone(720, 0.12, 0.22);
  const goWork    = () => { tone(980, 0.22, 0.32); setTimeout(() => tone(1240, 0.28, 0.32), 130); };
  const goRest    = () => tone(480, 0.3, 0.26);
  const finish    = () => { [660, 830, 990, 1320].forEach((f, i) => setTimeout(() => tone(f, 0.32, 0.3), i * 170)); };

  function say(text) {
    if (!Store.settings().voice || !('speechSynthesis' in window) || !text) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.05; u.pitch = 1;
      speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  }
  function hush() {
    if ('speechSynthesis' in window) { try { speechSynthesis.cancel(); } catch (e) {} }
  }

  return { unlock, tone, countdown, goWork, goRest, finish, say, hush };
})();


const WakeLock = (function () {
  let lock = null;
  async function on() {
    if (!Store.settings().keepAwake || !('wakeLock' in navigator)) return;
    try {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } catch (e) { /* denied or unsupported — not fatal */ }
  }
  function off() {
    if (lock) { try { lock.release(); } catch (e) {} lock = null; }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && lock === null && Timer.isRunning()) on();
  });
  return { on, off };
})();


const Timer = (function () {
  let steps = [];
  let idx = 0;
  let stepStart = 0;      // performance.now() when the current step began
  let carried = 0;        // seconds already elapsed in this step before a pause
  let running = false;
  let paused = false;
  let raf = null;
  let lastWholeSecond = -1;
  let cb = {};

  function isRunning() { return running; }
  function isPaused()  { return paused; }
  function current()   { return steps[idx] || null; }
  function index()     { return idx; }
  function all()       { return steps; }

  function remaining() {
    const s = current();
    if (!s) return 0;
    const elapsed = carried + (paused ? 0 : (performance.now() - stepStart) / 1000);
    return Math.max(0, s.seconds - elapsed);
  }

  function totalRemaining() {
    let t = remaining();
    for (let i = idx + 1; i < steps.length; i++) t += steps[i].seconds;
    return t;
  }
  function totalElapsed() {
    let t = 0;
    for (let i = 0; i < idx; i++) t += steps[i].seconds;
    return t + (current() ? current().seconds - remaining() : 0);
  }

  function start(list, callbacks) {
    steps = list;
    cb = callbacks || {};
    idx = 0; carried = 0; paused = false; running = true;
    Cues.unlock();
    WakeLock.on();
    beginStep(true);
    loop();
  }

  function beginStep(announce) {
    stepStart = performance.now();
    carried = 0;
    lastWholeSecond = -1;
    const s = current();
    if (!s) return finishSession();
    if (announce !== false) {
      if (s.type === 'work') Cues.goWork();
      else if (s.type === 'rest' || s.type === 'roundrest') Cues.goRest();
      const spoken =
        s.type === 'rest' || s.type === 'roundrest'
          ? (s.next ? 'Rest. Next up, ' + s.next : 'Rest')
          : s.name;
      Cues.say(spoken);
    }
    if (cb.onStep) cb.onStep(s, idx, steps);
  }

  function loop() {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    if (paused) return;
    const rem = remaining();
    const whole = Math.ceil(rem);
    if (whole !== lastWholeSecond) {
      lastWholeSecond = whole;
      if (whole <= 3 && whole >= 1) Cues.countdown();
    }
    if (cb.onTick) cb.onTick(rem, current(), idx, steps);
    if (rem <= 0) next(true);
  }

  function next(auto) {
    if (idx >= steps.length - 1) return finishSession();
    idx++;
    beginStep(true);
    if (!auto && cb.onTick) cb.onTick(remaining(), current(), idx, steps);
  }

  function prev() {
    // Restart the current step first; a second tap goes back one.
    const elapsed = current() ? current().seconds - remaining() : 0;
    if (elapsed > 2 || idx === 0) { beginStep(false); }
    else { idx--; beginStep(false); }
    if (cb.onStep) cb.onStep(current(), idx, steps);
  }

  function jumpTo(i) {
    idx = Math.max(0, Math.min(steps.length - 1, i));
    beginStep(true);
  }

  function pause() {
    if (!running || paused) return;
    carried += (performance.now() - stepStart) / 1000;
    paused = true;
    Cues.hush();
    WakeLock.off();
    if (cb.onState) cb.onState();
  }

  function resume() {
    if (!running || !paused) return;
    stepStart = performance.now();
    paused = false;
    WakeLock.on();
    if (cb.onState) cb.onState();
  }

  function toggle() { paused ? resume() : pause(); }

  function stop() {
    running = false; paused = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    Cues.hush();
    WakeLock.off();
    if (cb.onState) cb.onState();
  }

  function finishSession() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    Cues.finish();
    Cues.say('Session complete. Nice work.');
    WakeLock.off();
    if (cb.onDone) cb.onDone();
  }

  return {
    start, stop, pause, resume, toggle, next, prev, jumpTo,
    remaining, totalRemaining, totalElapsed,
    isRunning, isPaused, current, index, all
  };
})();
