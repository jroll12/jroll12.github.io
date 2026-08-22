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
| **Eat** | **What you actually ate** — a food log with a running protein total against the 185g target — plus the day's planned menu with per-slot and daily macros, the Friday pizza-night variant, fasting-window reminder, swap rules, and a per-week grocery list. |
| **Progress** | Adherence stats and streak, weekly weigh-in log charted against the plan's projected pace, the 50-day heatmap, and the plan's own calorie-adjustment advice computed from real entries. |
| **Plan** | Quick reference, the math, assumptions, all 8 circuits, and the full 50-day calendar. |

## The food log

Most days will not match the plan exactly, so the log tracks what was actually
eaten and estimates protein for it. Four ways in, fastest first:

1. **Planned-meal chips** — one tap logs a slot at its planned macros and ticks
   that slot's checkbox. Tapping again undoes both.
2. **Recents** — the foods logged most often, as chips, no typing.
3. **Search** — a built-in library of ~75 foods in `js/foods.js`, weighted so the
   plan's own foods (chicken breast, 93% beef, Greek yogurt, peanut butter,
   broccoli, low-carb tortillas, pizza slices) rank first. Quantities default to
   6oz for meats, matching the plan's portion.
4. **Barcode** — see below.

Anything the library misses can be entered by hand, optionally saved for reuse.
Hitting the protein target ticks the day's protein box automatically; it never
un-ticks a manual one.

Library values are per the serving named in each entry (per oz, per cup, per
slice), not per 100g, so they match what a scale or a package says. They are
reference estimates — brands vary.

## Barcode scanning

- **Decoding** — the native `BarcodeDetector` where the browser has it, otherwise
  the vendored ZXing build in `vendor/`. Safari/iOS has no `BarcodeDetector`, and
  neither does headless Chromium, so the ZXing path is not an edge case. It is
  lazy-loaded: nothing fetches those 336KB until the scanner is opened.
- **Lookup** — [Open Food Facts](https://world.openfoodfacts.org), a free public
  database, no API key. Only the barcode number is sent. Results are cached in
  `localStorage`, so rescanning a product works with no signal.
- **UPC-A vs EAN-13** — a scanner may return `894700010045` for a barcode printed
  as `0894700010045`. On a miss the lookup retries the other spelling before
  giving up.
- **Every dead end offers manual entry**: no camera, denied permission, no
  network, or a product the database has never heard of.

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
  js/foods.js             food library + search ranking
  js/store.js             localStorage persistence + derived stats
  js/timer.js             interval engine, audio cues, wake lock
  js/scanner.js           barcode decoding + Open Food Facts lookup
  js/app.js               views, rendering, event handling
  vendor/zxing.min.js     ZXing barcode decoder (Apache 2.0), lazy-loaded
  sw.js                   offline cache (network-first)
  manifest.webmanifest    installable to the home screen
```

`vendor/zxing.min.js` is deliberately **not** in the service worker's precache
list — it is large and most sessions never scan. The network-first fetch handler
caches it after the first scan, so offline rescans work from then on.

## Changing the plan

Everything editable lives in `js/data.js`:

- **Dates** — `START_DATE` / `END_DATE`. The calendar is generated from the start
  date, so shifting it re-derives every day, weekday, week and phase.
- **Intensity** — the `PHASES` array (work, rest, rounds, roundRest).
- **Exercises and cues** — the `CIRCUITS` object.
- **Meals and macros** — `TEMPLATE` for the shared daily structure, `MENUS` for the
  per-day seasoning and protein rotation, `GROCERIES` for the weekly list.
- **Targets** — `TARGETS` (calories, protein, water, starting weight).
- **Food library** — the `LIST` in `js/foods.js`. Each entry is
  `F(id, name, serving, cal, protein, fat, carb, step, tags)`, with macros per
  that one serving. A `plan` tag floats an entry to the top of search results.

Bump `CACHE` in `sw.js` after changing any asset so the service worker picks it up.

## Caveats

General fitness information, not medical advice. Sharp pain means stop.
Data lives in one browser on one device — clearing site data erases it, and
nothing syncs between phone and laptop. Export a backup periodically.

Food macros are estimates. Library values are standard reference figures and
barcode values come from whatever a contributor typed off the package into Open
Food Facts, so both are worth a sanity check. For this plan's purpose — holding
protein near 185g — being within a few grams is what matters.
