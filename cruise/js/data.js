/* ============================================================
   Cruise Prep — 50-Day Core & Fat Loss Plan
   Aug 22, 2026 -> Oct 10, 2026
   Static plan data. No dependencies.
   ============================================================ */

const PLAN = (function () {

  const START_DATE = '2026-08-22';
  const END_DATE   = '2026-10-10';
  const TOTAL_DAYS = 50;

  /* ---------- date helpers (local time, no UTC drift) ---------- */
  function parseISO(s) {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  function toISO(dt) {
    const p = n => String(n).padStart(2, '0');
    return dt.getFullYear() + '-' + p(dt.getMonth() + 1) + '-' + p(dt.getDate());
  }
  function addDays(dt, n) {
    const d = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    d.setDate(d.getDate() + n);
    return d;
  }
  function todayISO() { return toISO(new Date()); }

  /* ---------- phases ---------- */
  const PHASES = [
    { id: 'P1', name: 'Foundation', from: 1,  to: 14, work: 40, rest: 20, rounds: 2, roundRest: 60,
      blurb: 'Groove the movements. It should feel hard but repeatable.' },
    { id: 'P2', name: 'Build',      from: 15, to: 28, work: 40, rest: 15, rounds: 2, roundRest: 45,
      blurb: 'Same work, less rest. Density goes up, not duration.' },
    { id: 'P3', name: 'Peak',       from: 29, to: 42, work: 45, rest: 15, rounds: 3, roundRest: 30,
      blurb: 'Longest work intervals, shortest rest, third round on the big circuits.',
      roundsByCircuit: { A: 3, B: 3, E: 3, C: 2, D: 2, F: 2 } },
    { id: 'P4', name: 'Taper',      from: 43, to: 49, work: 45, rest: 15, rounds: 2, roundRest: 45,
      blurb: 'Back off volume, keep intensity. Arrive fresh, not fried.' },
    { id: 'TRAVEL', name: 'Travel Day', from: 50, to: 50, work: 45, rest: 15, rounds: 2, roundRest: 45,
      blurb: 'Rest, or Circuit G if you want to move. Adjust around your embarkation time.' }
  ];

  function phaseForDay(n) {
    return PHASES.find(p => n >= p.from && n <= p.to) || PHASES[0];
  }

  /* ---------- warm-up / cool-down ---------- */
  const WARMUP = {
    name: 'Warm-up',
    steps: [
      { name: 'Marching in place + arm circles', seconds: 30 },
      { name: 'Bodyweight squats',               seconds: 30 },
      { name: 'Arm swings across body',          seconds: 20 },
      { name: 'Torso rotations',                 seconds: 20 },
      { name: 'Walking lunges with reach',       seconds: 30 },
      { name: 'Cat-cow',                         seconds: 30 },
      { name: 'Hip circles',                     seconds: 20 }
    ]
  };

  const COOLDOWN = {
    name: 'Cool-down',
    steps: [
      { name: 'Standing forward fold',       seconds: 30 },
      { name: "Child's pose",                seconds: 30 },
      { name: 'Standing quad stretch, right', seconds: 20 },
      { name: 'Standing quad stretch, left',  seconds: 20 },
      { name: 'Hip flexor stretch, right',    seconds: 20 },
      { name: 'Hip flexor stretch, left',     seconds: 20 },
      { name: 'Seated spinal twist, right',   seconds: 15 },
      { name: 'Seated spinal twist, left',    seconds: 15 },
      { name: 'Deep breathing',               seconds: 30 }
    ]
  };

  /* ---------- circuits ---------- */
  /* kind: 'hiit'  -> work/rest & rounds come from the phase
     kind: 'flow'  -> single continuous round, per-step durations
     kind: 'fixed' -> its own protocol, ignores the phase                */
  const CIRCUITS = {
    A: {
      id: 'A', kind: 'hiit', name: 'Full-Body Burn', focus: 'Full body',
      exercises: [
        { name: 'Squat to overhead reach', cue: 'Sit back into the squat, drive up and reach tall. Add a jump once it feels easy.' },
        { name: 'Push-ups',                cue: 'Knees down is a completely valid regression. Elbows about 45 degrees, not flared.' },
        { name: 'Mountain climbers',       cue: 'Hands under shoulders, drive knees to chest, keep the hips low.' },
        { name: 'Reverse lunges, alternating', cue: 'Step back, front knee tracks over the ankle, torso tall.' },
        { name: 'Plank shoulder taps',     cue: 'Feet wide for stability. Minimize hip rocking.' },
        { name: 'Glute bridges',           cue: 'Squeeze hard at the top, ribs down, no low-back arch.' }
      ]
    },
    B: {
      id: 'B', kind: 'hiit', name: 'Full-Body Burn v2', focus: 'Full body',
      exercises: [
        { name: 'Reverse lunge to knee drive', cue: 'Step back, then drive the knee up. Grounded option: skip the hop.' },
        { name: 'Push-ups',                    cue: 'Full range beats fast reps. Regress to knees when form slips.' },
        { name: 'High knees',                  cue: 'Low-impact swap: fast marching, same arm drive.' },
        { name: 'Bicycle crunches',            cue: 'Controlled, not rushed. Opposite elbow toward opposite knee.' },
        { name: 'Bear crawl hold + shoulder taps', cue: 'Knees hover an inch off the floor. Back flat.' },
        { name: 'Superman holds',              cue: 'Lift chest and thighs, eyes down, neck neutral.' }
      ]
    },
    C: {
      id: 'C', kind: 'hiit', name: 'Core Blast A', focus: 'Core',
      exercises: [
        { name: 'Forearm plank hold', cue: 'Elbows under shoulders, glutes squeezed, ribs tucked.' },
        { name: 'Bicycle crunches',   cue: 'Slow enough that you feel the obliques working.' },
        { name: 'Dead bug',           cue: 'Low back stays pressed into the floor the entire time.' },
        { name: 'Seated twists',      cue: 'Feet down is easier, feet lifted is harder.' },
        { name: 'Mountain climbers',  cue: 'Hips stay low, no piking up.' },
        { name: 'Hollow body hold',   cue: 'Bent-knee version is the regression. Low back glued down.' }
      ]
    },
    D: {
      id: 'D', kind: 'hiit', name: 'Core Blast B', focus: 'Core',
      exercises: [
        { name: 'Side plank, right',   cue: 'Stack the hips, push the floor away. Drop to the bottom knee if needed.' },
        { name: 'Side plank, left',    cue: 'Same on the other side. Match the time even if it is harder.' },
        { name: 'Flutter kicks',       cue: 'Hands under your hips, low back down. Small, fast kicks.' },
        { name: 'Bird dog, alternating', cue: 'Opposite arm and leg, slow, no hip rotation.' },
        { name: 'Plank to downward dog', cue: 'Push the hips up and back, reach the heels toward the floor.' },
        { name: 'Tuck-up (modified V-up)', cue: 'Knees to chest, roll through the spine instead of yanking the neck.' }
      ]
    },
    E: {
      id: 'E', kind: 'hiit', name: 'Lower Body + Core', focus: 'Legs + core',
      exercises: [
        { name: 'Bodyweight squats',   cue: 'Depth over speed. Chest up, knees out.' },
        { name: 'Reverse lunges, alternating', cue: 'Controlled descent, drive through the front heel.' },
        { name: 'Glute bridges',       cue: 'Pause a beat at the top of every rep.' },
        { name: 'Wall sit',            cue: 'Thighs parallel, back flat on the wall, breathe.' },
        { name: 'Standing knee-to-elbow crunch', cue: 'Crunch the side you are lifting. Alternate.' },
        { name: 'Calf raises',         cue: 'Full range, pause at the top, slow on the way down.' }
      ]
    },
    F: {
      id: 'F', kind: 'hiit', name: 'Upper Body + Core', focus: 'Upper + core',
      exercises: [
        { name: 'Push-ups',           cue: 'Set the tone for the circuit. Clean reps.' },
        { name: 'Pike push-ups',      cue: 'Or incline push-ups against a wall or counter.' },
        { name: 'Forearm plank hold', cue: 'Squeeze everything. This is an active hold, not a rest.' },
        { name: 'Superman holds',     cue: 'Lift and hold, small pulses if the hold gets easy.' },
        { name: 'Plank up-downs',     cue: 'Forearm to hand, one arm at a time. Alternate the lead arm.' },
        { name: 'Plank walk-outs',    cue: 'Hinge at the hips, walk the hands out to plank, walk them back.' }
      ]
    },
    G: {
      id: 'G', kind: 'flow', name: 'Active Recovery Flow', focus: 'Mobility',
      note: 'One continuous round, no rest intervals. Move slowly and breathe.',
      steps: [
        { name: 'Cat-cow',                     seconds: 45 },
        { name: 'Bird dog, slow — right',      seconds: 45 },
        { name: 'Bird dog, slow — left',       seconds: 45 },
        { name: 'Glute bridges, slow',         seconds: 45 },
        { name: 'Dead bug, slow',              seconds: 45 },
        { name: "World's greatest stretch — right", seconds: 45 },
        { name: "World's greatest stretch — left",  seconds: 45 },
        { name: "Child's pose",                seconds: 45 },
        { name: 'Standing forward fold',       seconds: 45 },
        { name: 'Side stretch, right',         seconds: 30 },
        { name: 'Side stretch, left',          seconds: 30 },
        { name: 'Deep breathing',              seconds: 60 }
      ]
    },
    H: {
      id: 'H', kind: 'fixed', name: 'Core Finisher (light)', focus: 'Light core',
      note: '2 rounds. 15s rest between exercises, 45s between rounds.',
      rounds: 2, restBetween: 15, roundRest: 45,
      steps: [
        { name: 'Forearm plank',   seconds: 30, cue: 'Tight from heels to head.' },
        { name: 'Dead bug, right', seconds: 30, cue: 'Low back pressed down.' },
        { name: 'Dead bug, left',  seconds: 30, cue: 'Same, other side.' },
        { name: 'Bird dog, right', seconds: 30, cue: 'Slow and level.' },
        { name: 'Bird dog, left',  seconds: 30, cue: 'Slow and level.' },
        { name: 'Glute bridge',    seconds: 30, cue: 'Squeeze at the top.' },
        { name: 'Side plank, right', seconds: 20, cue: 'Stack the hips.' },
        { name: 'Side plank, left',  seconds: 20, cue: 'Stack the hips.' }
      ]
    }
  };

  /* ---------- nutrition ---------- */
  const TEMPLATE = [
    { slot: 'Meal 1',  time: '11:00 AM',
      base: '6oz {p1} + 2 cups broccoli/cauliflower roasted in 1 tbsp olive oil + 1 low-carb tortilla',
      cal: 580, protein: 60, fat: 24, carb: 26 },
    { slot: 'Snack 1', time: '1:30 PM',
      base: '1 cup plain nonfat Greek yogurt + 2 tbsp peanut butter',
      cal: 330, protein: 31, fat: 16, carb: 15 },
    { slot: 'Snack 2', time: '4:00 PM',
      base: '3 whole eggs (hardboiled or scrambled) + 1oz peanuts',
      cal: 370, protein: 25, fat: 29, carb: 6 },
    { slot: 'Meal 2',  time: '6:00–6:30 PM',
      base: '6oz {p2} + 2 cups broccoli/cauliflower roasted in 1 tbsp olive oil + 1 slice whole wheat toast',
      cal: 605, protein: 48, fat: 33, carb: 31 }
  ];

  const MENUS = {
    A: { id: 'A', weekday: 'Sat', theme: 'Garlic herb',   p1: 'chicken', p2: 'beef',
         seasoning: 'garlic + herbs', note: '' },
    B: { id: 'B', weekday: 'Sun', theme: 'Taco-style',    p1: 'beef',    p2: 'chicken',
         seasoning: 'cumin, chili powder, paprika',
         note: 'Swap in cauliflower rice instead of roasted veg if you want a bowl feel.' },
    C: { id: 'C', weekday: 'Mon', theme: 'Lemon pepper',  p1: 'chicken', p2: 'beef',
         seasoning: 'lemon pepper', note: '' },
    D: { id: 'D', weekday: 'Tue', theme: 'BBQ',           p1: 'beef',    p2: 'chicken',
         seasoning: 'dry rub or BBQ sauce', note: '' },
    E: { id: 'E', weekday: 'Wed', theme: 'Blackened cajun', p1: 'chicken', p2: 'beef',
         seasoning: 'cajun seasoning', note: 'Recovery day, same eating pattern.' },
    F: { id: 'F', weekday: 'Thu', theme: 'Garlic parmesan', p1: 'beef',  p2: 'chicken',
         seasoning: 'garlic + parmesan', note: '' },
    G: { id: 'G', weekday: 'Fri', theme: 'Pizza night', friday: true, note:
         'Keep the daytime lean and protein-forward so you walk into dinner with most of your protein already banked.',
         items: [
           { slot: 'Meal 1',  time: '11:00 AM', base: '3–4 egg scramble with 1 cup broccoli mixed in + 1 slice toast',
             cal: 380, protein: 30, fat: 22, carb: 18 },
           { slot: 'Snack 1', time: '1:30 PM',  base: '1 cup plain nonfat Greek yogurt',
             cal: 140, protein: 24, fat: 0,  carb: 9 },
           { slot: 'Snack 2', time: '4:00 PM',  base: '2 hardboiled eggs',
             cal: 140, protein: 12, fat: 10, carb: 1 },
           { slot: 'Dinner',  time: '6:00–7:00 PM', base: 'Pizza with your wife. No tracking.',
             cal: 1100, protein: 45, fat: 45, carb: 120, estimate: true,
             cue: 'Loose guardrail only: 3–5 slices of a standard pizza lands around 900–1,300 cal. Not a rule, just context.' }
         ] }
  };

  function menuItems(menuId) {
    const m = MENUS[menuId];
    if (m.items) return m.items.map(i => Object.assign({}, i));
    return TEMPLATE.map(t => Object.assign({}, t, {
      base: t.base.replace('{p1}', m.p1).replace('{p2}', m.p2),
      seasoning: (t.slot === 'Meal 1' || t.slot === 'Meal 2') ? m.seasoning : null
    }));
  }

  function menuTotals(menuId) {
    return menuItems(menuId).reduce((a, i) => ({
      cal: a.cal + i.cal, protein: a.protein + i.protein,
      fat: a.fat + i.fat, carb: a.carb + i.carb
    }), { cal: 0, protein: 0, fat: 0, carb: 0 });
  }

  const GROCERIES = [
    { section: 'Proteins', items: [
      '2.5 lbs chicken breast',
      '2.5 lbs 93% lean ground beef',
      '2 dozen eggs',
      '2 × 32oz plain nonfat Greek yogurt',
      'Peanut butter (a jar lasts 2–3 weeks)',
      '1 lb bag peanuts'
    ]},
    { section: 'Produce', items: [
      '3–4 bags frozen broccoli florets',
      '3–4 bags frozen cauliflower florets'
    ]},
    { section: 'Grains', items: [
      '1 loaf whole wheat bread',
      '1 pack low-carb tortillas (8–10 ct)'
    ]},
    { section: 'Pantry', items: [
      'Olive oil', 'Garlic powder', 'Onion powder', 'Chili powder', 'Cumin',
      'Paprika', 'Lemon pepper seasoning', 'Cajun seasoning',
      'BBQ rub or sauce', 'Hot sauce', 'Coconut aminos or low-sodium soy sauce'
    ]}
  ];

  /* ---------- the 50-day calendar ---------- */
  /* Sat A/A · Sun E/B · Mon C or D (alternating weeks)/C · Tue B/D
     Wed G/E · Thu F/F · Fri H/G                                     */
  const BY_WEEKDAY = {
    6: { workout: 'A', menu: 'A' }, // Saturday
    0: { workout: 'E', menu: 'B' },
    1: { workout: null, menu: 'C' }, // Monday alternates C / D
    2: { workout: 'B', menu: 'D' },
    3: { workout: 'G', menu: 'E' },
    4: { workout: 'F', menu: 'F' },
    5: { workout: 'H', menu: 'G' }
  };

  const CALENDAR = (function build() {
    const start = parseISO(START_DATE);
    const out = [];
    for (let n = 1; n <= TOTAL_DAYS; n++) {
      const dt = addDays(start, n - 1);
      const week = Math.floor((n - 1) / 7) + 1;
      const dow = dt.getDay();
      const map = BY_WEEKDAY[dow];
      let workout = map.workout;
      if (dow === 1) workout = (week % 2 === 1) ? 'C' : 'D';
      const phase = phaseForDay(n);
      const travel = (n === TOTAL_DAYS);
      out.push({
        day: n,
        date: toISO(dt),
        dateObj: dt,
        weekday: dt.toLocaleDateString(undefined, { weekday: 'long' }),
        weekdayShort: dt.toLocaleDateString(undefined, { weekday: 'short' }),
        label: dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        week: week,
        phase: phase,
        workout: travel ? 'G' : workout,
        menu: map.menu,
        travel: travel,
        optional: travel
      });
    }
    return out;
  })();

  const BY_DATE = CALENDAR.reduce((a, d) => (a[d.date] = d, a), {});

  function dayByNumber(n) { return CALENDAR[n - 1] || null; }
  function dayByDate(iso)  { return BY_DATE[iso] || null; }

  function roundsFor(dayObj) {
    const c = CIRCUITS[dayObj.workout];
    if (c.kind !== 'hiit') return c.rounds || 1;
    const p = dayObj.phase;
    if (p.roundsByCircuit && p.roundsByCircuit[c.id]) return p.roundsByCircuit[c.id];
    return p.rounds;
  }

  /* Build the ordered step list the timer runs. */
  function buildSession(dayObj, opts) {
    opts = Object.assign({ warmup: true, cooldown: true }, opts || {});
    const c = CIRCUITS[dayObj.workout];
    const steps = [];
    const push = s => steps.push(s);

    push({ type: 'prep', name: 'Get ready', cue: c.name, seconds: 10 });

    if (opts.warmup) {
      WARMUP.steps.forEach(s =>
        push({ type: 'warmup', name: s.name, cue: 'Warm-up', seconds: s.seconds }));
    }

    if (c.kind === 'flow') {
      c.steps.forEach(s =>
        push({ type: 'work', name: s.name, cue: c.note, seconds: s.seconds, round: 1, rounds: 1 }));
    } else if (c.kind === 'fixed') {
      for (let r = 1; r <= c.rounds; r++) {
        c.steps.forEach((s, i) => {
          push({ type: 'work', name: s.name, cue: s.cue, seconds: s.seconds, round: r, rounds: c.rounds });
          if (i < c.steps.length - 1) push({ type: 'rest', name: 'Rest', seconds: c.restBetween, round: r, rounds: c.rounds, next: c.steps[i + 1].name });
        });
        if (r < c.rounds) push({ type: 'roundrest', name: 'Round break', seconds: c.roundRest, round: r, rounds: c.rounds, next: c.steps[0].name });
      }
    } else {
      const p = dayObj.phase;
      const rounds = roundsFor(dayObj);
      for (let r = 1; r <= rounds; r++) {
        c.exercises.forEach((e, i) => {
          push({ type: 'work', name: e.name, cue: e.cue, seconds: p.work, round: r, rounds: rounds });
          if (i < c.exercises.length - 1) push({ type: 'rest', name: 'Rest', seconds: p.rest, round: r, rounds: rounds, next: c.exercises[i + 1].name });
        });
        if (r < rounds) push({ type: 'roundrest', name: 'Round break', seconds: p.roundRest, round: r, rounds: rounds, next: c.exercises[0].name });
      }
    }

    if (opts.cooldown) {
      COOLDOWN.steps.forEach(s =>
        push({ type: 'cooldown', name: s.name, cue: 'Cool-down', seconds: s.seconds }));
    }
    return steps;
  }

  function sessionSeconds(steps) {
    return steps.reduce((a, s) => a + s.seconds, 0);
  }

  /* ---------- reference material ---------- */
  const TARGETS = {
    calories: 1950, caloriesFriday: 2700, protein: 185, water: 8,
    startWeight: 182, height: "6'0\"", age: 39, bmr: 1780, tdee: 2775,
    deficit: 725, weeklyAvg: 2040
  };

  const REFERENCE = {
    assumptions: [
      'Eating window is 11:00 AM to 7:00 PM (fasting 7 PM to 11 AM).',
      'Standard male BMR/TDEE formulas, Mifflin-St Jeor.',
      'Moderately active multiplier for treadmill-desk walking plus daily HIIT — an estimate, not a measurement.',
      'Written for someone reasonably capable of general bodyweight movement. Every jumping move has a grounded swap.'
    ],
    math: [
      ['BMR (calories at total rest)', '~1,780'],
      ['TDEE (maintenance, incl. treadmill desk + HIIT)', '~2,750–2,800'],
      ['Target deficit', '~700–750 cal/day average'],
      ['Weekly average intake', '~2,040 cal/day'],
      ['Projected pace', '~1.3–1.5 lb/week'],
      ['Protein target', '~185g/day (≈1g per lb bodyweight)']
    ],
    tracking: [
      'Weigh in weekly, same day, same conditions: morning, after the bathroom, before eating. Daily weight swings 2–4 lbs from water and sodium and will make you crazy if you chase it.',
      'Lost less than 0.5 lb/week after two full weeks of real adherence? Drop 100–150 calories. Easiest place is Snack 2.',
      'Losing more than 2 lbs/week? That is faster than ideal for keeping muscle. Add 100–150 calories back.',
      'Protein and workout consistency matter more than hitting the calorie number exactly. Within 100–150 cal most days plus protein hit means the plan is working.',
      'Definition often shows in the mirror before it shows on the scale. Do not judge purely by the number.'
    ],
    safety: [
      'Any jumping variation has a grounded alternative. Use it if your knees say so.',
      'Sharp pain means stop. Muscle burn and fatigue are expected, joint pain is not.',
      'Not currently exercising regularly? Worth a quick check with your doctor before daily HIIT.'
    ],
    notes: [
      'With only broccoli and cauliflower for vegetables, a basic multivitamin is reasonable insurance for 50 days. Not medical advice, just a common-sense add.',
      'Water and sleep do more for the definition goal than people expect — poor sleep makes fat loss noticeably harder regardless of diet accuracy.',
      'Day 50 is deliberately light. Adjust it around your actual travel and embarkation schedule.'
    ]
  };

  return {
    START_DATE, END_DATE, TOTAL_DAYS,
    PHASES, CIRCUITS, WARMUP, COOLDOWN,
    TEMPLATE, MENUS, GROCERIES, TARGETS, REFERENCE,
    CALENDAR,
    parseISO, toISO, addDays, todayISO,
    phaseForDay, dayByNumber, dayByDate, roundsFor,
    menuItems, menuTotals, buildSession, sessionSeconds
  };
})();
