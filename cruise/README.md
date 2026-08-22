# Cruise Prep — 50-Day Core & Fat Loss Plan

A static, dependency-free web app for the 50-day plan running **Aug 22 → Oct 10, 2026**.
No build step, no accounts, no server. Everything logged stays in the browser's
`localStorage`; back it up from **Progress → Data**.

Live at `https://jroll12.github.io/cruise/`.

## Tabs

| Tab | What it does |
|---|---|
| **Today** | Day N of 50, phase, cruise countdown, the day's circuit and menu, and the daily checklist: workout, 4 meal slots, protein, water, notes. |
| **Train** | The day's circuit with coaching cues, the work:rest protocol pulled from the current phase, warm-up/cool-down references, and session settings. Launches the timer. |
| **Eat** | The day's menu with per-slot and daily macros, the Friday pizza-night variant, fasting-window reminder, swap rules, and a per-week grocery list. |
| **Progress** | Adherence stats and streak, weekly weigh-in log charted against the plan's projected pace, the 50-day heatmap, and the plan's own calorie-adjustment advice computed from real entries. |
| **Plan** | Quick reference, the math, assumptions, all 8 circuits, and the full 50-day calendar. |

## The workout timer

Full-screen interval runner. It reads the phase automatically, so the same
Circuit A is 40s:20s × 2 rounds in week 1 and 45s:15s × 3 rounds in week 5 without
anyone changing a setting.

- Warm-up → rounds → cool-down, built from `PLAN.buildSession()`
- Beeps on the last three seconds and at every switch (Web Audio, no asset files)
- Spoken exercise cues via the browser's speech synthesis
- Screen wake lock where supported, so the phone doesn't sleep mid-plank
- Space = pause/resume, ←/→ = previous/skip, Esc = close
- Finishing a session ticks that day's workout automatically

Circuit G (active recovery) runs as one continuous flow, and Circuit H (Friday
finisher) uses its own fixed 2-round protocol — neither follows the phase table.

## Files

```
cruise/
  index.html              app shell
  css/app.css             styles, dark + light
  js/data.js              the plan: phases, circuits, menus, 50-day calendar
  js/store.js             localStorage persistence + derived stats
  js/timer.js             interval engine, audio cues, wake lock
  js/app.js               views, rendering, event handling
  sw.js                   offline cache (network-first)
  manifest.webmanifest    installable to the home screen
```

## Changing the plan

Everything editable lives in `js/data.js`:

- **Dates** — `START_DATE` / `END_DATE`. The calendar is generated from the start
  date, so shifting it re-derives every day, weekday, week and phase.
- **Intensity** — the `PHASES` array (work, rest, rounds, roundRest).
- **Exercises and cues** — the `CIRCUITS` object.
- **Meals and macros** — `TEMPLATE` for the shared daily structure, `MENUS` for the
  per-day seasoning and protein rotation, `GROCERIES` for the weekly list.
- **Targets** — `TARGETS` (calories, protein, water, starting weight).

Bump `CACHE` in `sw.js` after changing any asset so the service worker picks it up.

## Caveats

General fitness information, not medical advice. Sharp pain means stop.
Data lives in one browser on one device — clearing site data erases it, and
nothing syncs between phone and laptop. Export a backup periodically.
