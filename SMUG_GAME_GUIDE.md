# SMUG — Game Guide

> The player-facing description of Smug: what the game is, how a run works, how scoring and
> ratings behave, and every mode and screen. For architecture, deployment and data model see
> [`SMUG_HANDOFF.md`](SMUG_HANDOFF.md) and [`README.md`](README.md); for visual rules see
> [`DESIGN-SYSTEM.md`](DESIGN-SYSTEM.md).

**Naming:** the product is **Smug** (`SMUG` wordmark, *Smug* in prose). The `knowit_*` localStorage keys, the GitHub repo name and the `knowit-stats` worker URL are legacy and intentionally unchanged so existing saves, installs and share links keep working.

**Live:** <https://yaronbada.github.io/knowit/>

---

## 1. The game in one paragraph

Smug is a daily general-knowledge trivia game. Every day there is **one set of ten questions** —
the same ten, in the same order, for every player — wrapped in a **1×10 rubric strip** that turns
the run into a receipt you can read at a glance. Answers are scored on a **Smug Rating** that
starts at **100** and moves with each answer; you can stake **bets** (lightning bolts) to double a
question's swing. When the set is over you get a tier verdict, a shareable result, a blindspot
readout, and an optional run of **Endless Mode** — the same questions, but scored at escalating
stakes until your rating hits zero. Progress accumulates into a **Brainprint**: six subject
percentages with accuracy and bet hit rates.

It installs as a PWA (home-screen icon, offline app shell, optional reminders), works fully
offline for play, and has no account requirement.

---

## 2. Daily set and puzzle numbering

- **Puzzle #1** is **2026-11-18 (UTC)**. Each puzzle opens at **00:00 UTC** and lasts that UTC day.
- A day is **10 multiple-choice questions** (4 options each), picked from a bank of **1,105
  questions** across six umbrella subjects. The schedule is pre-frozen for **150 days** through
  **2027-04-16** in `schedule.json`, so a set never changes after publication.
- Questions are tagged with a tier (easy / medium / hard) and an umbrella subject:
  **Science & Nature, Geography, History, Sports & Leisure, Pop Culture, Arts & Lit**.
- Every question has a one-line **Did you know?** explanation revealed after answering (and in
  Review Answers).
- The same frozen ids drive the daily set, replays, old challenge links and saved results.

### Countdown timer and Untimed mode

- By default each Daily question has a **20-second countdown**; the timer bar tightens visually as
  time runs out. Letting it hit zero counts as a miss (a bet placed on that question is lost at the
  doubled stake).
- **Untimed** (Settings → Countdown Timer off) hides the clock and its bar, never times a question
  out, and records `untimed: true` on the result. Untimed runs label the time slot as **Untimed** in the
  receipt's stats row, label the primary share button **Share Score**, omit the time from shared text,
  and cannot produce a timed duel link.
- The setting is locked while a timed Daily set is mid-run (fewer than 10 answers saved), so the
  rules cannot change underneath a run.

### Feedback and deck flow

- After answering, a feedback strip slides in with the verdict (`Obviously. +5`, a miss, or
  `Too slow. −5`) and the question's insight.
- Correct answers dwell **1.5 s**; misses dwell **3.5 s** so there is time to read the explanation.
  Tapping/clicking or pressing Space/Enter/→ skips the dwell after a short guard.
- Options can also be answered with the keyboard: `1–4` or `A–D`; hold **Shift** to arm a bet first.
  On touch, **swipe right** on an option card to arm the bet for that answer.
- An armed bet is a commitment: if you answer (or time out), the bet is spent whether it hits or
  misses.

---

## 3. Scoring: the Smug Rating

Every Daily run starts at **100**.

| Event per question | Rating change |
|---|---|
| Correct, no bet | **+5** |
| Wrong or timed out, no bet | **−5** |
| Correct with a bet placed | **+10** |
| Wrong or timed out with a bet placed | **−10** |

- You get **3 bets per Daily run** (the three lightning bolts in the gameplay header). Bets apply
  to one question each; there is no bet recharge during a Daily run.
- Because the scale is 100-anchored, the Daily result is simultaneously the **score** and the
  **rating** (e.g. `8/10` with one bet hit shows `135`).
- With 10 questions and at most 3 bets a Daily rating naturally spans **35–165** (10 correct with
  3 bets = 165; 3 missed bets + 7 plain misses = 35). Legacy ±1/±2 results are lifted ×5 for
  display only.
- Legacy saves from before the 100-anchored change are detected by their per-answer ±1/±2 deltas
  and converted on read; new answers always store ±5 / ±10.

### Verdict tiers and archetypes

The Daily result receives a bold-white verdict beneath the hero rating.

**Rating tiers (`ratingTierTitle`):**

| Rating | Tier |
|---|---|
| ≥ 125 | **Smug.** |
| ≥ 105 | **Smug-ish.** |
| ≥ 80 | **Humbled.** |
| below 80 | **Stumped.** |

**Run archetypes** (evaluated in order; shown in sharing and review):

1. **Insufferable.** — 10/10. Nobody asked. Yes, we noticed.
2. **Psychic.** — 3 bets placed, 3 hit. Suspicious.
3. **Delusional.** — 3 bets placed, 0 hit. Respect the commitment.
4. **Smug.** — rating ≥ 125.
5. **Smug-ish.** — rating ≥ 105.
6. **Humbled.** — rating ≥ 80.
7. **Stumped.** — everything else.

---

## 4. How a Daily run plays out

1. **Landing / Home.** Before playing: the S-bubble mark (pink→orchid gradient, outline variant), the `SMUG` wordmark, daily card, streak
   bar and a single primary CTA. Returning players with today's set completed land in the completed
   hub; the Summary screen is the post-daily home.
2. **Playing screen (`#screen-playing`).**
   - Header: brand lockup, optional mode label, three **bet bolts** (`#header-pips`), the bare
     live rating numeral (`#daily-live-score`, starts at 100, updates with each answer plus a
     transient `+5` / `−10` delta flash) and the close button.
   - A **1×10 rubric strip** sits directly below the header in Daily mode: ten flat 16px-tall
     rectangles (4px radius, 8px gaps, no border). The current question is neutral with a
     primary outer double ring; answered tiles take the mint (correct) or coral (wrong) fill and
     a centred 12px glyph (bold ✓, bold ✕, solid ⚡ on any bet tile), with a matching semantic
     ring while the current answer's feedback is showing. Upcoming tiles are flat neutral.
   - Question card: category pill, countdown timer bar, question stem, four option buttons, and
     the swipe-right **bet** prompt. After answering, options reveal the correct answer (mint),
     the picked wrong answer (coral), and dim the rest; the outcome badge shows right/wrong and
     the score delta.
   - Feedback strip and the fixed bottom **answer dock** keep controls in the thumb zone.
3. **Question 10 → Summary (`#screen-results`).** Finishing the set (or returning later via the
   completed hub) renders the unified post-daily Summary — described in §5.
4. **Replays / links.** Opening a challenge link or a previous day opens the same Summary view in
   replay mode with replayed answers and no hero count-up animation.

If a run is interrupted mid-set, `knowit_progress_v1` stores today's puzzle and answers; relaunching
resumes at the next unanswered question with the remaining time where applicable.

---

## 5. The Summary screen (`#screen-results`)

The Summary is both the run receipt and the post-daily home (there is no separate Home footer
button). It is a full-width card stack aligned with the app header's 16px gutters.

### Card 1 — Today's Set receipt

- **Eyebrow row:** `TODAY'S SET · #<puzzle>` on the left and `NEXT IN <countdown>` on the right.
  Untimed is not in the eyebrow; it lives in the stats row below the strip.
- **Hero split:**
  - Left: the enlarged **hero rating** (`--fs-40`) with **`Base: 100`** inline on the same
    typographic baseline beside it, and the **verdict tier** (e.g. `Humbled.`) directly beneath in
    bold white.
  - Right: the **parallel metric** at the same 40px style — `Top N%` over `Today` when the live
    worker has a percentile for today's puzzle. When the two 40px numerals cannot fit together the
    figure compacts to `N%` with `Top · Today` beneath, so nothing collides at 360px. The column
    is hidden when no percentile is available (fewer than 2 submitted players today).
  - In a **ghost duel** the right column shows the opponent's rating with their name beneath
    instead of the percentile.
- **1×10 rubric strip**, unboxed directly on the card: every played tile is a button; tapping tile
  *i* opens Review Answers at question *i*. Tiles use the same 16px geometry and bold icons as
  Gameplay: mint ✓ / coral ✕ for non-bet answers, a solid ⚡ for any bet question, and a solid
  broken-heart glyph for non-bet Endless misses. Summary tiles carry no active ring.
- **Stats row:** `<correct>/10 · <time | Untimed> · <betsHit>/3 bets` on the left, and
  `Review answers ›` on the right. The bet denominator is always 3 for Daily.
- **Share row:** primary pink **Challenge a Friend** button + a 48×48 rounded copy button.

### Card 2 — Blindspot bridge

A single-row card with an asterisk glyph and the run's blindspot (a subject with at least two
questions and under 50% accuracy, or Brainprint progress when nothing qualifies) on the left, and
**Brainprint ↗** on the right. Tapping opens the Brainprint screen.

### Card 3 — Endless mode

`ENDLESS MODE` / `3 BETS`, the bold line *Want to keep going?*, `Best run: N` (questions survived
in your best Endless run), and a full-width pink-outlined **Play Endless** button.

### Share text

The share payload is built in one place (`buildDailySharePayload`):

- Head: `SMUG #<N> · <correct>/10 · <rating>` (plus the rating/time duel payload when timed).
- A 2×5 emoji grid of the run: 🟩 correct, 🟥 missed, ✅ bet hit, ❌ bet miss.
- A tail with the archetype, time, blindspot, and `Top X% today` when the worker has a percentile.
- A final hook: `Beat my <rating> → <duel link>` for the challenge share, or the plain site link
  for a normal copy/share.

---

## 6. Review Answers (`#screen-review`)

A full-screen, swipeable filmstrip for inspecting every question of the run.

- **Header:** the standard 24px solid Smug mark + `SMUG` on the left and the 40×40 close button on the
  right — no extra labels.
- **Top rubric scrubber:** the same unified 16px tiles with all 12px bold glyphs; the active
  question wears the semantic outer concentric double ring. Every tile is a button that jumps to
  that question. Opening from `Review answers ›` always starts at **Q1**; tapping a tile in the
  Summary strip opens that exact question.
- **Filmstrip:** each question is a full-width slide (16px side gutters) containing:
  - A meta row with `Q<n> of <total> · CATEGORY` on the left, and on the right the point delta
    preceded by a 14px solid `--accent-bet` bolt (`+5`, `−5`, `+10 · Bet Hit`, `−10 · Bet Miss`),
    with `· Timed out` when the question was missed by the clock. Positive deltas are mint;
    negative/timeout text is the soft coral text token.
  - A question card with the 20/700 question stem, four option rows, and the explanation block.
    **Correct option:** mint ✓ flush right. **Player's wrong pick:** `Your pick` (bold coral text)
    then the ✕ flush right — ✓ and ✕ share one right-hand vertical axis. Distractors are muted
    with no badge.
- **Gestures:** drag horizontally with 1:1 finger tracking (neighbouring cards visible at the
  edges), an 8px axis lock that leaves vertical scrolling untouched, damped resistance past Q1/Q10,
  and commit on 22% distance or 0.35 px/ms flick velocity. Commits glide for 320ms
  `cubic-bezier(0.22, 1, 0.36, 1)`; an over-threshold edge pull plays a subtle ±8px rubber-band
  nudge. Long Endless reviews render a 3-slide window so performance stays smooth.
- **Dock:** left **‹ Previous** (disabled at Q1), right **Next ›** stepping sequentially, switching
  to **Done** on the final question and closing back to the Summary. All navigation paths (swipe,
  scrubber tile, buttons, keyboard-driven clicks) stay synced through one index.
- **Close (✕)** also returns to the Summary with no residual state.

---

## 7. Endless Mode

Endless reuses the daily question bank (and the daily visual language) as a survival run.

- **Start rating:** 100. You keep answering questions, with a fresh question drawn every time
  (never repeating within a run, and preferring questions you have not seen in your last 80
  rendered questions).
- **End condition:** the run ends when your **rating reaches 0** (or you stop via the close
  button). There are no "lives"; the three lightning bolts are **bets**.
- **Escalating stakes and clock:**

  | Questions | Standard ± | Bet ± | Clock |
  |---|---|---|---|
  | Q1–Q5 (index 0–4) | 5 | 10 | 12 s |
  | Q6–Q10 (index 5–9) | 10 | 20 | 10 s |
  | Q11+ | 15 | 30 | 8 s |

- **Bets:** start with 3; every **4 correct answers in a row** restores one bolt (up to 3). A bet
  doubles that question's stake in either direction.
- **Spaced repetition / Redemption:** a question you miss is remembered (`knowit_endless_miss_v1`)
  and can return later as a due **Redeem** question. Answering a Redeem correctly awards the
  normal points **+15 bonus** and clears the miss. Missing again re-schedules it.
- **Live HUD:** the header shows the three bet bolts, the live rating numeral and delta flash; the
  rating numeral shifts through semantic heat tiers as it climbs.
- **Endless Summary:** same 3-card gestalt as Daily:
  - Card 1: `ENDLESS RUN` / `BEST RUN: N` eyebrow; left hero = **questions survived** with
    `Base: 100` inline and the bold-white verdict derived from the peak rating; right hero = peak
    rating over `Peak`; the unwrapped rubric grid (10 columns per row, wrapping for long runs)
    with all tiles opening Review; stats row; `Share Run` + copy buttons.
  - Card 2: best subject bridge → Brainprint.
  - Card 3: **Play Again** button; a centred **Home** text link returns to the Daily Summary.
- `Best run` stores the highest number of questions survived on this device.

---

## 8. Brainprint (your subject profile)

A bottom-sheet/modal analytics view built purely from local category stats.

- **Unlock:** requires **30 total answers**, with at least **5 answers in each of 3 umbrella
  categories**. Below that it shows a calibration mode with progress toward the thresholds.
- **Radar chart:** six-axis spider plot of accuracy across the six umbrella categories
  (Science & Nature, Geography, History, Sports & Leisure, Pop Culture, Arts & Lit); a category
  plots only once it has ≥5 answers. The top label is `SCIENCE & NATURE` and the bottom
  `SPORTS & LEISURE`; labels are clamped to a clear 8px margin inside the SVG so they never clip.
- **Category rows:** one per umbrella category with a 20px stroked subject icon, the category name,
  a 14px solid bolt + `won/placed` bet count, and a flush-right accuracy percentage
  (`min-width: 4ch`, tabular) so all six percentages align on one right-hand axis.
- **Titles/readouts:** overall accuracy, bet hit rate, strongest subject, blindspot, and a
  play-style title (e.g. *The Specialist*) when enough data exists.
- The summary's Card 2 shows the current run's blindspot (or Brainprint progress) and links here.

---

## 9. Streaks and daily habit

- Completing a Daily set advances the **streak** (one per UTC day; replays do not double-count).
- **Streak freezes:** you earn one banked freeze for every **7 consecutive days** — maximum **2**
  banked. If you miss a day, a freeze is spent automatically to protect the streak and a toast
  reports how many remain. Freezes are earned only, never purchasable.
- The landing screen and Summary show the canonical streak pill (flame + count); an Add to Home
  Screen hint appears from a 3-day streak when not installed and not dismissed.

---

## 10. Challenge links (ghost duels) and sharing

- **Challenge a Friend** builds a ghost-duel URL carrying your puzzle number, rating and (for timed
  runs) seconds: `?d=<puzzle>&vs=<rating>_<seconds>[_<name>]`.
- Anyone opening that link plays the same puzzle in duel mode; when both scores exist, the Summary
  compares **rating first**, with **time as the tie-breaker** (lower time wins), and the right
  hero column displays the opponent's rating and name.
- Legacy links created before the 100-anchored rating change carried a ±13 point total; they are
  lifted on read (`100 + score × 5`) and still open normally.
- Untimed runs never generate a timed duel payload.

---

## 11. Settings, backup and continuity

The gear icon opens a bottom sheet with:

1. **Countdown Timer** on/off (Untimed mode; locked mid-run).
2. **Sound Effects** on/off (synthesised Web Audio taps, chimes, bet sounds — no audio files).
3. **Backup & Restore** — a portable share code that carries stats, streak, settings, category
   records, today's run and the bet/streak metadata between phones. The code is a compressed JSON
   payload; merging uses max counters, latest `lastDate` streak, and per-category max answered.
4. Optional **reminders** (Web Push): one nudge when the new set lands and one if the streak is
   about to end; subscription state is reflected in Settings.

Everything is stored locally on the device first. Optional **email sign-in** (only visible when
the worker reports `mail:true`) keeps an encrypted-at-rest snapshot of the same backup JSON on the
server so progress can follow you to another phone; it uses bearer tokens in localStorage, stores
only an email + snapshot + hashed tokens, and never sends answer history.

### Local storage keys

| Key | What it holds |
|---|---|
| `knowit_stats_v3` | Lifetime stats: played, streak, maxStreak, totalCorrect/totalAnswered, bestEndless, freezes, per-category `answered/correct/betsWon/betsLost`, settings, push state |
| `knowit_progress_v1` | In-progress Daily run (puzzle, answers, current index, timer offset) |
| `knowit_result_v1` | Today's finished Daily receipt (for replay/review/Brainprint after reload) |
| `knowit_pid` | Random anonymous player UUID for aggregates/events |
| `knowit_recent_q_v1` | Last 80 rendered question ids (Endless recency avoidance) |
| `knowit_endless_miss_v1` | Spaced-repetition state for missed Endless questions (due dates, rescued counts) |
| `knowit_schedule_v2` | Cached frozen schedule (`schedule.json`) |
| `knowit_name` | Optional display name for challenge links |

---

## 12. Anonymous aggregates, percentile and analytics

- After a **completed, ranked Daily** run, the client posts a compact summary (`puzzle`, points
  on the worker's legacy ±1/±2 scale, ten correct/incorrect positions, total seconds, anonymous
  player id) and requests the day's aggregate. No picked options, answer text, names or emails are
  sent to the aggregate API.
- **`Top X% today`** appears once at least **2** players have submitted for the puzzle; **`Hardest
  today: Q9 (48% got it)`** appears from **20** submissions. Missing/slow API responses simply omit
  the lines.
- First-party funnel events (`landing_view`, `daily_start`, `daily_complete`, `endless_start`,
  `endless_complete`, `share_tap`, `brainprint_open`, `duel_accept`, `duel_result`,
  `question_abandon`) are stored as daily counters on the Cloudflare worker; optional Plausible is
  off unless configured. No cookies, no IP persistence, no consent banner needed.

---

## 13. Installing (PWA)

- `manifest.webmanifest` declares the standalone Smug app with 192/512/maskable/apple icons built
  from the solid S-bubble mark on `#140F12`; the service worker (`sw.js`) caches the app shell
  (`CACHE = smug-vNN`) so
  the game opens offline and pulls the new shell immediately after each deploy.
- On Android/Chrome the install prompt is handled in-app after the streak hint; on iOS the hint
  explains Add to Home Screen. Web Push reminders bind to the installed PWA where supported.

---

## 14. Screen map

| Screen | Purpose |
|---|---|
| `#screen-landing` | Home / fresh daily entry, streak + settings; completed-day hub state |
| `#screen-playing` | Question flow, live header/rating, rubric strip, timer, options, bet control, feedback |
| `#screen-results` | Unified post-daily Summary (`daily-summary` + `endless-result` modes) |
| `#screen-review` | Filmstrip Review Answers with linked rubric scrubber and dock |
| `#brainprint-modal` | Radar + category accuracy/bet table |
| `#modal-settings` | Countdown, sound, reminders, backup, Brainprint, sign-in, legal |
| `#backup-modal` | Send / receive backup code between phones |
| `#auth-modal` | Optional email sign-in / delete |
| `#duel-modal` | Challenge-link pre-game sheet |

---

## 15. Design language (player-visible rules)

- **Typography:** *Lexend* for all copy at sizes 14 / 16 / 20 / 24 / 28 / 32 / 40px, weights 400 or
  700 only; *Lexend Zetta* is reserved for the `SMUG` wordmark (700, 0.04em tracking). Line
  heights are unitless (1 icons/buttons, 1.2 headings, 1.4 body, 1.5 question stems). Uppercase
  labels track 0.04em.
- **Grid:** strict 4px spacing system; 1px/2px borders exempt.
- **Colour roles:** deep warm canvas `#0F0F11`-family; surface `--bg-surface` (#1F181C); brand
  pink → orchid gradient; mint `--accent-correct` (#5CCB9D) for correct; coral `--accent-incorrect`
  (#E8675E) for wrong and `--accent-incorrect-text` (#F0918B) for wrong text; amber `--accent-bet`
  for bets/bolts; dark ink `--on-brand` (#140F12) for ink on brand-coloured fills.
- **Rubric grid:** one 16px-tall horizontal rectangle tile everywhere — 4px radius, 8px gap, flat
  borderless fill, centered 12px `--on-brand` glyphs (stroke-width 3.6 bold ✓/✕, solid bolt for
  bets, solid broken heart for non-bet Endless misses). Active/current tile: outer concentric
  double ring via `box-shadow: 0 0 0 1px var(--bg-canvas), 0 0 0 2px <semantic/primary>` with no
  shrink or layout shift.
- **Screens:** visibility is controlled only by `.screen { display:none }` and
  `.screen.active { display:flex }`; each of the four screens is a direct child of `#app`.
- Reduced-motion preference skips count-ups, cascades, glides and rubber-bands; all still land on
  the correct final state.

---

## 16. Tech at a glance

- **One file game:** `index.html` contains all markup, inline CSS, all UI code and the 1,105-question
  bank (plus the embedded wordmark font). No build step, no framework, no dependencies.
- **Static hosting:** GitHub Pages; `schedule.json` freezes daily question ids; `sw.js` caches the
  app shell and handles notifications; `manifest.webmanifest` makes it installable.
- **Optional backend:** Cloudflare Worker (`worker/index.js`) behind a separate origin provides
  anonymous aggregates, first-party analytics, email accounts on D1, and Web Push with VAPID cron;
  everything degrades silently when unavailable.
- **Command-line tools:** `tools/freeze-schedule.js` (schedule generation/check),
  `tools/tests/` Playwright + worker contract harnesses.
- **Runtime:** modern evergreen browsers; iOS Safari 15+, Chrome/Edge/Firefox current, standalone
  PWA support.

---

## 17. Quick reference: ratings, scores, timers

| Thing | Value |
|---|---|
| Questions per Daily set | 10 |
| Question bank / frozen days | 1,105 / 150 (through 2027-04-16) |
| Day 1 | 2026-11-18 UTC |
| Daily clock per question | 20 s (or Untimed) |
| Daily standard correct / wrong | +5 / −5 |
| Daily bet correct / wrong | +10 / −10 |
| Daily bets per run | 3 |
| Rating anchor / verdict tiers | 100 · Smug. ≥125 · Smug-ish. ≥105 · Humbled. ≥80 · Stumped. below 80 |
| Endless start / end | 100 rating · ends at 0 |
| Endless stakes by band | ±5/±10 (Q1–5) · ±10/±20 (Q6–10) · ±15/±30 (Q11+) |
| Endless clocks | 12 s · 10 s · 8 s |
| Endless bet recharge | +1 bolt every 4 correct in a row (max 3) |
| Endless redeem bonus | +15 on a recovered missed question |
| Feedback dwell | 1.5 s correct · 3.5 s wrong (skippable) |
| Streak freeze | 1 per 7 consecutive days, max 2 banked |
| Brainprint unlock | 30 answers + 3 subjects with ≥5 answers |
| Percentile threshold | 2 submissions (`Top X% today`) |
| Hardest-question threshold | 20 submissions |
