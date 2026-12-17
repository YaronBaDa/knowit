# KNOWIT — Design System

Everything that draws pixels in this game is in one file (`index.html`), driven by the tokens in
`:root`. This document is the reference: what the values are, where they are used, and which rules
must not be broken.

Last updated: v91 (`knowit-v91`) — Daily Summary three-card layout, flat bet tiles, Nano Banana 3 results diffusion loader.

---

## 1. Principles

1. **One accent, one primary.** Brainy Pink `#F454B0` is the brand and the only thing that means
   "this is the main action". Everything else is a neutral surface, a semantic status, or quiet text.
2. **4px grid.** Every dimension is a multiple of 4. Borders (1px) and optical alignments are the
   only exceptions, and they are listed in §11.
3. **Two weights, four line-heights, three trackings.** No other type values exist.
4. **Semantic, not decorative, colour.** Mint = correct, coral = wrong, amber = risk / stake.
   Nothing is tinted "for beauty".
5. **Dark plum, not black.** The canvas is `#140F12`, cards sit above it at `#1F181C`.
6. **Motion confirms, never delays.** Feedback is ≤ 240ms except deliberate celebration.

---

## 2. Grid & spacing

Base unit **4px**. The only spacing values in use:

| Step | Use |
|---|---|
| 4 | icon-to-label gaps, tile gaps, divider breathing |
| 8 | inside a cluster, between stacked controls |
| 12 | card padding (compact), button horizontal padding (small) |
| 16 | card padding, section gaps, screen gutters |
| 20 | card padding (comfortable), hero spacing, sheet side padding |
| 24 | section separation inside a card, sheet bottom padding |
| 32 | display gaps (rare) |
| 48 / 56 | control heights, bridge bar height |

Screen gutter is **16px**. Content column is capped at **340px** on home/results, **480px** for the
bottom sheet and **360px** for modals.

---

## 3. Colour

### 3.1 Surfaces

| Token | Value | Role |
|---|---|---|
| `--bg-canvas` | `#140F12` | App background, input backgrounds |
| `--bg-surface` | `#1F181C` | Cards, sheets, header chips |
| `--bg-surface-subtle` | `#2B2227` | Nested wells, selected segments |
| `--border-subtle` | `rgba(255,255,255,0.10)` | Hairlines, card borders, dividers |

### 3.2 Text

| Token | Value | Role | Contrast |
|---|---|---|---|
| `--text-primary` | `#F3F4F6` | Headings, numbers, primary labels | 17.2:1 on canvas |
| `--text-secondary` | `#B2A4AC` | Subtitles, metadata, captions | 8.0:1 on canvas · 7.3:1 on card |
| `--on-brand` | `#140F12` | Ink on pink | 6.1:1 on brand |

### 3.3 Brand

| Token | Value | Role |
|---|---|---|
| `--accent-brand` | `#F454B0` | Brainy Pink — primary CTA, active state, brand marks |
| `--brand-grad` | `linear-gradient(135deg, #FF6EB4, #F454B0, #A855F7)` | Logo symbol, timer bar |
| `--brand-grad-h` | `linear-gradient(90deg, #FF6EB4, #F454B0, #A855F7)` | Horizontal fills (timer) |
| `--brand-cta-grad` | `linear-gradient(135deg, #FF63B1, #E13C9D)` | Primary button fill |
| `--accent-brand-tint` | `rgba(244,84,176,0.14)` | Segmented-control active, soft pink wash |

### 3.4 Semantic

| Token | Value | Meaning | Contrast on card |
|---|---|---|---|
| `--accent-correct` | `#5CCB9D` | Correct answer, gained heart, positive delta | 8.7:1 |
| `--accent-incorrect` | `#E8675E` | Wrong answer, lost heart, error fill | 5.4:1 |
| `--accent-incorrect-text` | `#F0918B` | Error *text* (lighter so it reads at 14px) | 7.6:1 |
| `--accent-bet` | `#E0A855` | Bet, risk, amber timer tier, streak flame | 8.2:1 |
| tints | `rgba(...,0.14–0.16)` | Backgrounds for the same semantics | — |

**Rule:** never use `--accent-incorrect` for text on the card — use
`--accent-incorrect-text`. The fill colour is too dark to read at 14px.

### 3.5 Legacy aliases

`--bg`, `--surface`, `--surface-2/3`, `--ink`, `--ink-faint`, `--ink-dim`, `--text-muted`,
`--border`, `--accent`, `--accent-warm`, `--correct`, `--wrong`, `--warning`, `--ice` all point at
the tokens above. They exist so old rules keep working; **new rules use the semantic tokens.**

---

## 4. Typography

### 4.1 Families

| Token | Stack | Used for |
|---|---|---|
| `--font-sans` | `'Lexend', -apple-system, BlinkMacSystemFont, sans-serif` | Everything |
| `--font-display` | `'Lexend Zetta', sans-serif` | **Only** the `KNOWIT` wordmark (home lockup, results/review headers, boot screen) |
| `--font-mono` / `--font-telemetry` | alias of `--font-sans` | Kept for compatibility; no separate mono face |

Lexend is loaded at **400 and 700 only**. Lexend Zetta is a base64 `@font-face` inside the file so
the wordmark is correct on first paint and offline.

### 4.2 Scale

| Token | Size | Typical use |
|---|---|---|
| `--fs-14` | 14px | **Floor.** Labels, metadata, captions, chips, buttons in dense rows |
| `--fs-16` | 16px | Body copy, button labels, settings rows |
| `--fs-20` | 20px | Section titles, question stems, category rows |
| `--fs-24` | 24px | Sub-display (rare) |
| `--fs-28` | 28px | Results hero title |
| `--fs-32` | 32px | Largest token — hero numerals on results |

**Nothing renders below 14px.** Two display numerals sit outside the token scale by design — see §11.

### 4.3 Weights

`--fw-regular: 400` and `--fw-bold: 700`. There is no 500 or 600 anywhere.

### 4.4 Line-height

| Token | Value | Use |
|---|---|---|
| `--lh-icon` | 1 | Single-line chips, buttons, numeric readouts, labels |
| `--lh-heading` | 1.2 | Headings, card titles |
| `--lh-body` | 1.4 | Paragraphs, subtext, multi-line body |
| `--lh-question` | 1.5 | Question stems (reading text, wherever a stem appears) |

### 4.5 Tracking

| Value | Use |
|---|---|
| `-0.01em` | Large numerals and display type (tighten big shapes) |
| `0` | Default |
| `0.04em` | Small uppercase labels and eyebrow text |

### 4.6 Numeric rules

Any number that changes during play uses `font-variant-numeric: tabular-nums` **and** a fixed
`min-width` (in `ch`), so a value change never shifts layout: timer `7ch`, run `3ch`, rating `3ch`,
streak counters, stat chips, share meta.

---

## 5. Corner radii

| Value | Token | Where |
|---|---|---|
| 4px | — | Rubric tiles (home strip, endless strip) |
| 12px | `--btn-r` / `--radius-sm` | **All buttons**, inputs, icon buttons, segment buttons |
| 16px | `--radius` | Cards, the Brainprint bridge bar |
| 20px | — | Modals and the bottom sheet |
| 999 / 9999px | — | Pills: category, redeem, untimed, switches, progress capsule |
| 50% | — | Switch thumb, logo roundel |
| 0 | — | Full-bleed strips, list rows |

---

## 6. Elevation & borders

| Token | Value | Use |
|---|---|---|
| `--shadow` | `0 4px 4px rgba(0,0,0,.35), 0 4px 16px rgba(0,0,0,.18)` | Cards, sheets, dialogs |
| `--shadow-sm` | `0 4px 4px rgba(0,0,0,.25)` | Small floating chips |
| button glow | `0 4px 16px rgba(244,84,176,.24)` | Primary CTA only |
| sheet | `0 -8px 32px rgba(0,0,0,.45)` | Bottom sheet |

Borders are **1px** and always a translucent white (`rgba(255,255,255,0.08–0.14)`) — never a solid
grey. Interactive surfaces get `0.14`; structural dividers get `0.08–0.10`.

---

## 7. Components

### 7.1 Buttons

| Variant | Height | Radius | Fill | Text |
|---|---|---|---|---|
| Primary `.btn-primary` | 48 | 12 | `--brand-cta-grad` | `--on-brand`, 16/700 |
| Secondary `.btn-secondary` | 48 | 12 | `rgba(255,255,255,.04)` + 1px `rgba(255,255,255,.14)` | `--text-primary`, 16/700 |
| Utility `.icon-btn` | 40×40 | 12 | same as secondary | icon 20px |
| Text link | 44px hit area | — | none | 14/700 or 14/400, underline optional |

- Exactly **one** primary per screen. In the endless dock the primary keeps full width
  (`max-width: none`).
- In two-up rows, secondary labels drop to **14px** so they never wrap.
- Disabled = `opacity: .45`, `cursor: not-allowed`.

### 7.2 Switches

48×28 pill, radius 999, thumb 22px `#F3F4F6`. Off = `rgba(255,255,255,.14)` + 1px `.12`; On =
`--accent-brand`. Thumb travels 20px on a 180ms ease. Locked state = `opacity: .45` +
`pointer-events: none` (used when a rule cannot change mid-run).

### 7.3 Segmented control

Container 44px tall, radius 12, padding 4, `rgba(255,255,255,.05)`. Buttons 36px, radius 8.
Active = `--accent-brand-tint` fill + 1px `rgba(244,84,176,.32)` + pink bold label.

### 7.4 Pills & tags

| Component | Height | Radius | Type |
|---|---|---|---|
| Category pill | 24 | 9999 | 14/400, `--text-secondary`, 12px icon, gap 4 |
| Redeem tag | 24 | 999 | 14/700, mint on mint tint, 1px mint 40% |
| Untimed pill | 32 | 999 | 14/400, `--text-secondary`, 14px icon, gap 6 |
| Lives / best-run chips | 24–32 | 999 | 14, often `tabular-nums` |

### 7.5 Cards

`#1F181C`, radius 16, 1px `rgba(255,255,255,.08)`, padding 20 (16 in dense contexts), `--shadow`.
Intrinsic internal rhythm: groups separated by **20px**, elements inside a group by **4–8px**.

The **Brainprint bridge** is a fixed 56px row: radius 16, padding 16×12, label 14/400 secondary on
the left, `Brainprint ↗` 14/700 primary on the right, 8px gap, label ellipsises rather than wraps.

### 7.6 Sheets & modals

- **Settings drawer, four rows**: Countdown Timer (switch), Sound Effects (switch), Daily Reminders
  (switch), Backup & Restore (chevron). 16px vertical padding, 1px divider between rows (the last
  row drops it), title 16/700 over sub 14/400, switch on the right. One row is one decision; no
  grouping headers, no nested settings.
- **Daily Reminders** is the only conditional row, and it is driven by device truth, not by a stored
  flag: a live `PushSubscription` plus granted permission means on; anything else means off.
  Three states, all 14px `--text-secondary` subtext:
  - live subscription - switch on, subtext states the two moments (`08:00 new set, 19:00 streak save`);
  - no subscription (new device, after a Restore) - switch off, so the tap is how that device opts in;
  - not possible - switch locked (§7.2: opacity 0.45, `pointer-events: none`), subtext names the
    reason: `Add to Home Screen first to enable reminders` on iOS in a Safari tab, `Blocked in
    browser settings` when permission is denied. Rows are hidden entirely only when the browser has
    no `PushManager` and there is nothing useful to say.
- The row is hidden when the worker answers `/push/health` without `ok`; permission is requested from
  the tap, never on load. Reminders are anonymous - the push endpoint is the identity.
- **Bottom sheet** (Settings): anchored bottom, full width to 480px, top radius 20, 1px top border,
  padding `12px 20px max(24px, env(safe-area-inset-bottom))`, 36×4 drag handle, title row
  (20/700 + 40px ✕), then rows of `16px 0` with `rgba(255,255,255,.08)` dividers.
- **Dialog** (Backup, Auth): centred, max 340–360px, radius 20, internal header with 40px ✕.
- Backdrop: `rgba(10,7,9,.72)` + 4px blur for sheets, `rgba(20,15,18,.94)` + 3px blur for dialogs.

### 7.7 Game header (playing screen)

Single 60px row, two clusters:

```
[logo 24] [mode label 14] [inventory]        [score chip] [close 40]
```

- Left cluster: **4px gaps**, `flex: 1 1 auto; min-width: 0`. The mode label is `14/400`,
  `nowrap`, `overflow: visible` — it must never ellipsise while the row still has room.
- Inventory sits 4px after the label (`margin-left: 4px`), `inline-flex`, 4px gap, and is the only
  thing that shrinks if the row ever runs out: it does not (see below).
- Inventory glyphs are **14px, solid-filled**: bet bolts in `--accent-bet`, hearts in
  `--accent-incorrect`; spent bolts and lost hearts are the same solid silhouette in
  `rgba(255,255,255,0.16)` — never an outline.
- Right cluster: **one inline score chip** (4px internal gap), then **8px**, then the 40px close
  button.
- The chip is a single row on one baseline: **14/400 caption** (`RATING` / `RUN`, `0.04em`
  tracking, `--text-secondary`) + **8px gap** + **16/700 numeral** (`tabular-nums`,
  `min-width: 3ch`, right-aligned, `--text-primary`). No stacking, no fixed column.
- Both modes share the chip: Daily shows the 100-anchored set rating, Endless shows the live run
  rating (also anchored at 100). In Endless the numeral takes a heat tint at **120** (`--accent-bet`)
  and **145** (`--accent-brand`); the delta flash carries the active stake (±5/±10, ±10/±20, ±15/±30).
- The daily caption owns a fixed **60px slot** (the width of `RATING` at 14px). The `±10` delta
  flash swaps the caption's text - mint for positive, `--accent-incorrect-text` for negative - so
  the numeral, the close button and the left cluster never move when it appears. `RUN` never
  swaps, so the endless chip keeps its natural width.

Width budget at 360px (328px of content): logo 24 + 4 + label ≈105 (`ENDLESS · Q12`) + 4 + bolts
or hearts 50 + chip ≈97 + 8 + close 40.

### 7.8 Rubric tiles

24px tall, radius **4**, no border, **no shadow — never a frame**, 4px gap (10 columns on the
receipt), 6px gap in endless rows. Flat fill: mint = correct, coral = wrong. The glyph is 12px in
dark ink (`--on-brand`): checkmark on a correct tile, X on a miss, broken heart on an endless
miss, and a **bolt** on any bet tile. A bet tile is distinguished by that bolt alone — there is
no amber outline or glow on any surface.

### 7.9 Feedback strip

In flow above the answer dock (never overlaying the question): `margin-top: 8px`,
`padding: 12px 16px`, radius 12, `--bg-surface` with a **semantic 1px border** (mint / coral /
amber), 16/700 verdict plus 14/400 insight line.

### 7.10 Daily Summary (Results, daily mode)

Three cards in a 12px stack inside the 340px column: **Today's Set** (`--bg-surface`, radius 16,
20px padding, 20px group gap) — eyebrow row `TODAY'S SET · #N` / `NEXT IN …`; a parallel hero row
with the 32px/700 rating over `Base: 100 · <tier>` on the left and `Top N%` over `Today`, same
32px/700 numerals, right-aligned (the column is hidden when the worker has no percentile); a
`--bg-surface-subtle` 12px-radius well holding the 1×10 tile strip above
`<correct>/10 · <time> · <hits>/<bets> bets` and `Review answers ›`; then the share row — primary
`Challenge a Friend` plus the 48px copy button. **Bridge** — one row (`--bg-surface`, radius 16,
12px 16px padding): asterisk + `Blindspot: <subject> (x/y)` (or Brainprint progress) on the left,
unclipped `Brainprint ↗` on the right. **Endless** — `--bg-surface`, radius 16, 16px 20px padding:
pink `ENDLESS MODE` / `3 LIVES` top row, the card heading over `Best run: N`, full-width outline
CTA. The Results header holds the streak pill immediately left of the settings gear (8px gap);
the footer is the single centred `Home` link.

### 7.11 Results diffusion loader ("Nano Banana 3", fresh completion only)

Plays once when a finished run moves `#screen-playing → #screen-results`, never on a reopen,
replay, Review/Brainprint return or initial load. `#screen-results` wraps its content in
`.results-reveal-body`; `.nb-results-loader` (absolute inset 0, z 20, canvas, 400ms opacity)
carries four layers: `.nb-aurora` — four 240px radial orbs (Brand Pink `rgba(244,84,176,0.85)`,
Orchid `rgba(168,85,247,0.85)`, plum-violet `rgba(109,40,217,0.78)`, amber `rgba(224,168,85,0.55)`)
on `blur(44px) saturate(1.35) scale(1.2)` with 7/8/9/6s orbital keyframes; `.nb-shimmer` — a
frosted `rgba(20,15,18,0.22)` veil, `blur(12px)`, with a 1.6s diagonal sweep; `.nb-sparkles` — 20
dots (4px, twinkling down to 2–3px) in bone white / mint / amber, 1.2–2.2s; `.nb-status-pill` —
frosted pill, 16px pulsing pink four-point star, `#nb-status-text` 14/700 "Calculating score..."
(daily) or "Tallying run..." (endless).

After 750ms (0ms under reduced motion) the loader fades and the body goes `is-preparing` (opacity
0, `blur(24px) saturate(1.25)`, `scale(1.04)`) → `is-revealed` (opacity 420ms; filter and
transform 560ms `cubic-bezier(.22,1,.36,1)`) with a one-shot `.results-sheen` sweep; both classes
and `will-change` are cleared 600ms later. Reduced motion: no orbit, blur or scale — a single
150ms opacity fade (it overrides the page-level 0.001ms motion reset).

---

## 8. Iconography

- Inline SVG only, `stroke-width: 2`, `currentColor` so colour comes from the text token.
- Optical sizes: **12px** (inside 24px pills), **14px** (inline with 14px labels, **including the
  header inventory hearts and bolts**), **16px** (inline status glyphs), **20px** (buttons,
  chevrons), **24px** (brand marks).
- Hearts are filled; bolts are filled; everything else is stroked.

---

## 9. Motion

| Purpose | Duration | Easing |
|---|---|---|
| Press feedback (`transform: scale(.97)`) | 120ms | default ease |
| Switch / segment state | 180ms | `ease` |
| Sheet entrance | 240ms | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Swipe-to-bet peek (out / hold / spring) | 340ms / 700ms / 420ms | `cubic-bezier(0.22,0.61,0.36,1)` then `cubic-bezier(0.34,1.56,0.64,1)` |
| Correct / wrong dwell | 1500ms / 3500ms | — |
| Delta flash | shown 1200ms | `opacity .2s` |
| Heart loss | 500ms pop | `ease` |
| Question exit (stem + dock) | 140ms, `translateX(0) → -20px`, fade out | `ease-in` |
| Question deal in (stem) | 240ms, `translateX(20px) → 0` | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Option cards deal in | 240ms, `translateX(16px) → 0`, staggered 0/30/60/90ms | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Winning card spring-pop | 240ms, `scale(1) → 1.02 → 1` | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Winning card sheen | 320ms, one diagonal sweep | `ease-out` |
| Score roll (RATING / RUN) | 260ms, ease-out cubic | rAF, `tabular-nums` |
| Rubric tile stamp-in | 240ms, `scale(1.28) → .96 → 1` | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Screen change (`.screen.active`) | 240ms, `translateY(16px) scale(.985)` | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Sheet entrance | 260ms, `translateY(28px)` with a −2px overshoot at 72% | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Centered modal (`.bk-card`, `.modal-card`) | 180ms, `translateY(8px) scale(.97)` | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Brainprint screen in | 200ms, `translateY(16px) → 0` | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Brainprint screen out | 200ms, `translateY(0) → 24px`, fade | `ease-in` |
| Brainprint radar polygon | 680ms, `scale(.04) → 1.04` at 78% → 1, **140ms after** the modal, about the web centre | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Brainprint vertex dots | 260ms, `scale(0) → 1.25 → 1`, sequential at `540ms + i × 45ms` | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Brainprint category rows | 260ms from `translateY(8px)`, sequential at `180ms + i × 45ms` | `ease-out` |
| Review carousel boundary | 200ms, ±8px rubber band | `ease-out` |
| Share / copy confirmation | 200ms, `scale(.97) → 1.02 → 1` + two-note chime | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Receipt tile cascade | 200ms, `scale(.76) → 1`, 30ms per tile | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Verdict headline | 220ms from `translateY(4px)`, 180ms after the tiles | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Hero count-up | 420ms ease-out cubic, rAF, `tabular-nums` | — |
| Endless heat pulse | 220ms, `scale(1) → 1.16 → 1` | `cubic-bezier(0.22, 0.61, 0.36, 1)` |

**Gameplay motion rules.** Question changes are two-way and unmistakable: the stem and dock exit
20px to the left over 140ms (`ease-in`), then the next stem deals in from `translateX(20px)` over
240ms with the four cards following at 16px on a 30ms stagger. The dock drops `pointer-events`
during the exit and every deal class is stripped afterwards, so a fast tap or swipe is never
blocked. Nothing travels further than 24px in either direction. Every class here is one-shot and is stripped when it finishes (or on the
first pointer-down), so it can never fight `.swiping`, `.bet-locked`, `.correct`, `.wrong` or
`.dimmed`. The winning card's sheen is a `::after` on `.option-body` — mint at 24% alpha, nothing
else; the bet stamp adds a 2px `--accent-bet` ring during the bounce. The score roll cancels its
own frame before starting another, and both counters keep `min-width: 3ch` + `tabular-nums` so
digits cannot shift the header.

**Radar geometry.** The Brainprint polygon scales about the web's true centre (`cx, cy` in the
340×300 viewBox, `transform-box: view-box`) so an asymmetric polygon expands outward rather than
sideways. The reveal is choreographed, not instant: the modal settles in 200ms, the polygon waits
140ms then blooms for 680ms from `scale(.04)` with a small overshoot (`1.04` at 78%), the vertex
dots ping around the perimeter from `540ms` at 45ms intervals (each about its own `(x, y)`), and
the category rows cascade from `180ms` at 45ms each. The whole read takes just under a second and
ends settled. Opening the screen re-renders the radar, so it replays every time.

**Momentum reveals.** The receipt strips (home card, results scorecard, endless results) cascade
left to right at 30ms per tile from `scale(.76)`; the verdict headline follows 180ms later. Hero
numbers count from 0 over 420ms with the same `tabular-nums` and `3ch` guard as the header. All of
it is one-shot: the 30-second countdown refresh repaints text only and never re-runs a cascade. The
endless `RUN` numeral pulses on each consecutive hit once it is in a heat tier (amber 5+, pink 10+).

**Boundary physics.** Sliding past the first or last review slide applies a single 8px rubber-band
nudge — never `preventDefault`, never claiming the gesture; a vertical drag or a scroll inside
`.rv-slide` still wins.

Every entrance animation has a `prefers-reduced-motion: reduce` bypass that skips it (the sheet,
the bet peek, the last-heart pulse, the card deal, the winning pop and sheen, the tile stamp, the
screen change, the modal cards, the radar reveal, the row stagger and the share pop) — and the
score roll snaps to its final value instead of rolling, and the review boundary adds no class at
all.

---

## 10. Voice

- Sentence case for UI copy; uppercase only for eyebrows, labels and pills.
- Numbers lead: `6/10 · 1m 16s · 2/3 bets`.
- No exclamation marks, no "Great job!", no emoji in UI chrome (emoji exist only in share text).
- Error and empty copy says what happened and what to do: *"Copy failed — select the code and copy
  it by hand."*
- Verdicts are dry, not congratulatory: `Quietly competent.`, `Dinner-party ready.`, `Humbled.`

---

## 11. Exceptions register

These are deliberate deviations, not drift. Anything new should either fit the system or be added
here with a reason.

| Exception | Value | Why |
|---|---|---|
| Receipt hero numeral `.tc-score` | 48px / 1.1 / −0.01em | The one number the whole run feeds; anchors the completed card |
| Endless result numeral `.er-score` | 40px | One step below the receipt hero, same role |
| Untimed pill / gear offset | `top: 22px` | Optical centring of a 40px control on the 24px brand mark |
| Header inventory glyphs | 14px, solid, 4px gaps | Fits `ENDLESS · Q12` + 3 glyphs + score + close in 328px |
| Question stems | 1.5 line-height | Reading text; everything else caps at 1.4 |
| `.bk-close` / `.icon-btn` | 40px | Utility target, not a "button" in the CTA scale |
| Legacy aliases §3.5 | — | Backwards compatibility; do not add more |

---

## 12. Where things live

| Thing | Location |
|---|---|
| Tokens | `index.html` → `:root { … }` (60 custom properties) |
| Fonts | base64 `@font-face` for Lexend Zetta; Google Fonts link for Lexend 400/700 |
| Component CSS | one `<style>` block, grouped by screen, in document order |
| Settings (timer, sound) | `stats.settings` inside `knowit_stats_v3`; exported by the backup code |
| Style audit | `style-sheet.html` — a generated inventory of every token and type style in use |

**Rule of thumb for new UI:** reach for a token first; if no token fits, you are inventing a
component, so add it here before shipping it.
