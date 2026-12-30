# KNOWIT — Design System

Everything that draws pixels in this game is in one file (`index.html`), driven by the tokens in
`:root`. This document is the reference: what the values are, where they are used, and which rules
must not be broken.

Last updated: v115 (`knowit-v115`) — Review Explanation: divider removed (20px option→block gap, 4px eyebrow→copy) and curated Wikipedia keyword links render inline from each question's `wiki` array.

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

Screen gutter is **16px**. The landing hero/footer sit in a 340px column; the summary stack spans
the **full content column** (its outer edges match the app header's 16px gutters). The bottom
sheet is 480px and modals 360px.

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
| `--fs-32` | 32px | Display numerals (legacy hub / large callouts) |
| `--fs-40` | 40px | Summary hero numerals — score, inline `Base: 100`, parallel metric |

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
| Streak pill | 32 | 999 | 14/700 `tabular-nums`, 14px flame `--accent-brand`, gap 4, padding 0 12; fill `rgba(244,84,176,.14)`, 1px border `rgba(244,84,176,.28)`; text `${n}-day` |
| Lives / best-run chips | 24–32 | 999 | 14, often `tabular-nums` |

**Landing pre-completion header + streak + footer meta.** The header right side is only the Untimed
pill (visible only when the timer is OFF) + 8px gap + 40px Settings gear; no streak pill lives in
that header, so `KNOWIT` never collides with the tools at 360px. Directly beneath the 2-line
subtitle in `.landing-body` (`margin-top: 16px`), the canonical streak pill (`🔥 N-day`) sits
centered alone; it is hidden completely when the effective streak is 0. No `Best streak` / `Played`
pills live in `.landing-body`.

The `.landing-footer` carries a centred `.lf-meta` stack directly above `#btn-daily` (`gap: 4px`,
`margin-bottom: 8px`): two single-line 14/400 `--text-secondary` lines (`line-height: 1.35`,
`tabular-nums`, centered, nowrap) — `Best streak N` (hidden when `maxStreak === 0`) above
`Daily #N · Played M` (or `Daily #N` when `played === 0`). No pill chrome.

**One canonical streak pill.** On Unified Summary and Endless it lives in the top-right app header,
always 8px left of the Settings/utility button. On the pre-completion Landing it sits centered alone
below the subtitle. No streak text or pill appears inside cards, and footer metadata is borderless
secondary text.

### 7.5 Cards

`#1F181C`, radius 16, 1px `rgba(255,255,255,.08)`, padding 20 (16 in dense contexts), `--shadow`.
Intrinsic internal rhythm: groups separated by **20px**, elements inside a group by **4–8px**.

The **Brainprint bridge** (`bp-bridge`; summary bars add `.ds-bridge`): radius 16; the summary
row uses **16px 16px padding** (+4px top and bottom vs 12px vertical padding = **8px taller**;
base `.bp-bridge` is 16×12 with `min-height: 60px`), asterisk 14px + label 14/400 secondary on
the left, `Brainprint ↗` 14/700 primary on the right, 8px gap. Inline bars use
compact subject names — `Science`, `Geography`, `History`, `Sports`, `Pop`, `Arts` — so
`Blindspot: Science (1/3)` and `Best: Geography 86%` never ellipsise at 360px.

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
  (32px `.logo-mark-sm` mark + 4px mark margin-right + 8px row gap = 12px + 20/700 title, 40×40 `.icon-btn` ✕ on the right), then rows of
  `16px 0` with `rgba(255,255,255,.08)` dividers.
- **Dialog** (Backup, Auth): centred, max 340–360px, radius 20, internal header with the same
  32px mark + title lockup and the same 40×40 `.icon-btn` ✕.
- **Challenge invite** (`#duel-modal`): centred dialog — eyebrow pill `⚔ CHALLENGE · #N` (28px
  tall, radius 999, surface-subtle, 14/700 uppercase secondary with a pink swords glyph), the
  challenger line (`Maya scored 130` 20/700 over `Smug. · 1m 16s · beat them` 14/400 secondary),
  the rules line, name input, full-width centred `Accept Challenge` primary, then a centred
  borderless 44px `Just play solo` secondary button.
- **Install prompt — Option 2 horizontal-lockup modal bottom sheet (`#a2hs`, z-index 50):**
  full-viewport scrim `rgba(10,7,9,0.56)` + `backdrop-filter: blur(2px)`, flex column bottom-aligned,
  `margin: 0`; tapping outside the sheet runs the same persisted dismiss
  (`knowit_a2hs_dismissed`) as **Not now**. Sheet: full width, max 480px, centered, flush to
  bottom `0`, `--bg-surface` (`#1F181C`), 24px top radius, 1px `--border-subtle` top edge,
  `0 -12px 36px rgba(0,0,0,0.65)`, padding `12px 24px calc(16px + env(safe-area-inset-bottom))`
  so the surface extends into the safe area with no gap; flex column, `align-items: stretch`;
  entrance 240ms `translateY(100%) → 0` `cubic-bezier(0.22, 0.61, 0.36, 1)`, disabled under
  `prefers-reduced-motion: reduce`. Contents: centered 36×4 grabber (`--border-subtle`,
  `align-self: center`, 20px bottom margin); horizontal `.a2hs-lockup` row (`display:flex;
  flex-direction:row; align-items:center; gap:16px; width:100%; margin:0 0 24px; text-align:left`)
  pairing a 48×48 `--bg-canvas` icon tile (12px radius, 1px `--border-subtle`, 28px
  `#knowit-symbol`, no glow) with `.a2hs-copy` (`flex:1 1 auto; min-width:0; column; gap:4px`):
  headline `Add KNOWIT to Home Screen` (20/700/1.2, `-0.01em`, `--text-primary`, margin 0) over
  subtitle `One tap to today's set. No notifications, no browser tabs.` (14/400/1.4/0,
  `--text-secondary`, margin 0). Beneath it, the existing `.btn-primary` class is reused as the
  full-width 48px **Add to Home Screen** CTA (radius 12, flat `--accent-brand`, `--on-brand`,
  700, line-height 1, no glow/gradient); then a full-width 40px borderless **Not now** action
  (`margin: 8px 0 0`, 14/400/1, `--text-secondary`, transparent). `beforeinstallprompt` capture,
  install trigger and localStorage show/hide logic stay unchanged.
- Backdrop: `rgba(10,7,9,.72)` + 4px blur for sheets, `rgba(20,15,18,.94)` + 3px blur for dialogs.

### 7.7 Game header (playing screen)

Single 60px row, two clusters:

```
[brain 32] [mode label 14] [inventory]        [score chip] [close 40]
```

- **Header chrome, every screen:** the header K brain mark is `knowit-symbol` at exactly **32×32**
  (`--accent-brand`), balanced against the 40×40 utility buttons. `.logo-mark-sm` (landing, Results,
  Review, Brainprint top bar, modal headers) and `.hdr-mark` (Gameplay home/exit anchor
  `#hdr-home`, same confirm path as ✕) are both 32×32 `inline-flex` boxes with `flex-shrink: 0`,
  centred, transparent (no background box/border); the inner `<svg>` fills `100% × 100%` as a
  block. Both `.logo-mark-sm` and `.hdr-mark` carry `margin-right: 4px`, adding 4px between the
  mark and the text to its right everywhere: brand lockups (`.brand-lockup`, `.hub-brand`,
  `.rv-left`, `.bp-topbar-left`, modal title rows) resolve to **12px** (8px flex gap + 4px margin)
  before the KNOWIT wordmark/title, and Gameplay resolves to **8px** (4px cluster gap + 4px
  margin) before the mode label. The gap between KNOWIT and the Brainprint eyebrow stays 8px.
  Every 60px/48px/44px header centres the 32px mark on the same horizontal axis as its 40px ✕ /
  Settings control. (The pre-completion landing hero `.logo-mark` in `.landing-body` is separate
  and unchanged.)
- **Utility buttons:** every top-right header control (Settings gear, all ✕ closes) is the same
  `icon-btn`: **40×40**, radius **12**, `--bg-surface`, 1px `--border-subtle`, 16/700 glyph,
  inline-flex centred, 8px gap from the streak pill. No bare unboxed glyphs, no circles.
- Left cluster (`.header-status`): `display: flex; flex-direction: row; align-items: center; gap: 4px; flex: 1 1 auto; min-width: 0`; the 32px mark has `flex-shrink: 0`. The mode label is `14/400`,
  `nowrap`, `overflow: visible` — it must never ellipsise while the row still has room.
- Inventory sits 4px after the label (`margin-left: 4px`), `inline-flex`, 4px gap, and is the only
  thing that shrinks if the row ever runs out: it does not (see below).
- Inventory glyphs are **14px, solid-filled**: bet bolts in `--accent-bet`, hearts in
  `--accent-incorrect`; spent bolts and lost hearts are the same solid silhouette in
  `rgba(255,255,255,0.16)` — never an outline.
- Right cluster: **one score chip**, then **8px**, then the 40px close button. The chip has
  **no text label in either mode** — `RATING` / `RUN` are gone. At rest it is the bare
  **16/700 numeral** (`tabular-nums`, `min-width: 3ch`, right-aligned, `--text-primary`); after
  an answer a transient **14/700 delta flash** (`+5`, `−10`, `+30`, … `tabular-nums`) appears to
  its left for 1.2s — mint (`--accent-correct`) for a gain, `--accent-incorrect-text` for a loss —
  then the span goes `hidden` again.
- Chip anatomy: `inline-flex; align-items: baseline; justify-content: flex-end; gap: 4px;
  margin-left: auto; margin-right: 8px; flex-shrink: 0; white-space: nowrap`. The flash widens
  the chip leftward into the slack; the numeral's right edge and the close button never move.
- Both modes share the chip: Daily shows the 100-anchored set rating, Endless shows the live run
  rating (also anchored at 100). In Endless the numeral takes a heat tint at **120** (`--accent-bet`)
  and **145** (`--accent-brand`); the delta flash carries the active stake (±5/±10, ±10/±20, ±15/±30).
- `q-timer-row` keeps its box when answered (`visibility: hidden; opacity: 0`), so the 1×10 strip,
  category pill and question stem never shift when the clock leaves.
- Swiping right past the bet commit threshold (56px) pulses the next live bolt in `#header-pips`
  once: 250ms `scale(1) → 1.4 → 1` with an 8px amber drop-shadow (`pipPulse`).
- **Depleted bets (Daily, `betsLeft === 0`).** Swiping right never reaches the arming threshold: the
  option body rubber-bands at 28% damping, capped at **24px**, revealing `.bet-reveal.is-empty` —
  same single-row flex layout (`gap: 6px; padding: 0 16px; white-space: nowrap`), but
  `--bg-surface-subtle` (`#2B2227`), a 1px `--border-subtle` (never amber), a dimmed 14px bolt in
  `--text-secondary` (`opacity: .65`) and `0 bets left` at 14/400 `--lh-icon` `--text-secondary`.
  Once per gesture at **14px** dx: double-pulse `navigator.vibrate([10, 40, 10])` plus a one-shot
  220ms `ease-out` ±2px `betBoltsEmptyShake` on `#header-pips`. At **20px** dx:
  `showToast('No bets left.')`, throttled to once per question (reset in `renderQuestion`). Release
  and `touchcancel` spring back over 200ms `cubic-bezier(0.22, 0.61, 0.36, 1)` and hide the reveal;
  the gesture never sets `state.armed`, never submits an answer (synthetic click suppressed) and
  never appears in Endless.

Width budget at 360px (328px of content): logo 32 + 4 + label ≈105 (`ENDLESS · Q15`) + 4 +
bolts or hearts 50 + chip 33 (`3ch`) + 8 + close 40, with ≈56px of slack left over. Worst case
`ENDLESS · Q105` at 360: bolts → chip **50px** at rest, chip **33px** wide (62px with `+30`, which
still leaves **21px** to the bolts), chip ends 8px before the close button — no wrap, no overlap,
close fixed at x 304.

### 7.8 Rubric grid

**ONE tile design everywhere** — Gameplay progress strip (`.progress-strip`), Summary 1×10 strip
(`.ds-strip` / `.er-tiles`) and the Review scrubber (`.rv-scrubber`): **16px tall** horizontal
rectangle (~1.6:1 at 360px), **4px radius**, **8px gap**, flat semantic fill, **no border, no
shadow**. Grid containers are `display: grid; grid-template-columns: repeat(10, 1fr); gap: 8px;
width: 100%; padding: 4px 0; overflow: visible` (the 8px gap lets the active ring sit outside the
full-width tile without shrinking it or crowding a neighbour). Short Endless runs set
`repeat(total, 1fr)`; long runs wrap in rows of ten.

- **Fills:** correct (bet or not) `--accent-correct`; incorrect `--accent-incorrect`; upcoming /
  current-unanswered `--bg-surface-subtle`. Zero amber outlines or glows anywhere.
- **Icons:** every completed tile renders its icon at exactly **12×12** centred in `--on-brand`
  with no padding/inset ring/scale that changes size between active and idle tiles:
  - correct non-bet: `stroke-width="3.6"` polyline checkmark (`polyline points="20 6 9 17 4 12"`)
  - incorrect non-bet (Daily): `stroke-width="3.6"` two-line cross (`x1=18 y1=6 x2=6 y2=18` etc.)
  - any bet tile (hit or miss): solid lightning bolt `M13 2L3 14h9l-1 8 10-12h-9l1-8z`
  - Endless incorrect non-bet: solid broken-heart two-path glyph (no X)
  - the glyph is the only bet distinction; checks/crosses use `stroke-width="3.6"` to match the
    solid bolt's optical weight (review option marks use the same 3.6 weight at 16px).
- **Active / current tile:** an **outer concentric double ring** via `box-shadow:
  0 0 0 1px var(--bg-canvas), 0 0 0 2px <ring>; position: relative; z-index: 2` — a 1px
  `--bg-canvas` gap then a 1px semantic/primary stroke. **No margin, padding, inset ring or
  scale on the active tile**: every tile keeps the exact same 16px-tall rectangular body and
  cell width, and the 8px grid gap means the ring's 2px reach per side still leaves 6px of dark
  clearance to both neighbours. Ring color: `--text-primary` for the unanswered current
  gameplay tile (`.rubric-current`), `--accent-correct` for an active/resolved correct tile, and
  `--accent-incorrect` for an active/resolved incorrect tile (`.rubric-tile.is-active.rubric-*`).
  Gameplay's just-answered current tile carries `.is-active` while feedback shows; the next
  question's tile is `.rubric-current` (primary ring). Summary has no active ring.
- **Interactivity:** Summary and Review tiles are real `<button>`s with `data-idx` (pointer
  cursor); tapping tile *i* opens/glides `#screen-review` at question *i*. Gameplay tiles are
  plain `div`s. No `:active { transform: scale() }` on rubric tiles — they never shrink.

### 7.9 Feedback strip

In flow above the answer dock (never overlaying the question): `margin-top: 8px`,
`padding: 12px 16px`, radius 12, `--bg-surface` with a **semantic 1px border** (mint / coral /
amber), 16/700 verdict plus 14/400 insight line.

### 7.10 Unified post-daily summary (Results — daily)

`#screen-results` **is** the post-daily home. It replaces the old completed landing hub: a finished
Daily Q10 lands here, Review/Brainprint close back here, and reopening the app after completing
today routes here (`viewTodaysResults`). There is **no footer Home link** — the screen is home.
Opening an old duel/replay reuses the same view with replayed answers and no hero roll.

**Layout:** the results body is a full-width flex column (`align-items: stretch`, `overflow-x:
hidden`, `box-sizing: border-box`). All three cards — Card 1, the bridge bar, Card 3 — are
`width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box` and sit in a 12px stack that
spans the screen's content column, so their outer edges align exactly with the app header's 16px
left/right gutters at 360, 390, 430px and beyond. Card padding is 20px (16px side padding below
381px so the stats row stays on one line).

- **Card 1 — Today's Set** (`--bg-surface`, radius 16, 20px padding, 20px group gap):
  - *Group A, eyebrow row:* exactly two items — `TODAY'S SET · #N` left, `NEXT IN …` right (no
    `UNTIMED` suffix; an untimed run is labelled in Group C). 14/400 uppercase, 0.04em,
    `--text-secondary`, `tabular-nums`, 8px gap, `min-width: 0; white-space: nowrap` on both.
  - *Group B, parallel hero split* (`display:flex; justify-content:space-between; align-items:
    flex-start; gap:12px; width:100%`):
    - **Left column — score + inline Base over bold-white verdict.** Top baseline row
      (`inline-flex; align-items:baseline; gap:8px`): `#result-score` at **`--fs-40`**, 700,
      `--lh-icon`, −0.01em, `tabular-nums`, `--text-primary`; beside it `Base: 100` at
      `--fs-14`, 400, `line-height: 1.4`, `--text-secondary`, nowrap. Directly underneath (4px
      gap): the verdict alone — `#ds-tier`, e.g. `Smug-ish.`, `Humbled.`, `Insufferable.` — at
      **`--fs-20`**, 700, `line-height: 1.2`, −0.01em, `--text-primary`. **No icon or smiley**
      sits beside `Base: 100`; the verdict is plain text.
    - **Right column — parallel metric** at the exact same **`--fs-40`** / 700 / `--lh-icon` /
      −0.01em / `tabular-nums` / `--text-primary`, right-aligned, with a 4px-gap sub-label at
      `--fs-14` 400 `line-height:1.4` `--text-secondary`. Daily shows `Top N%` over `Today`;
      when the two 40px figures cannot share the card (measured by rect overlap, not
      `scrollWidth`) the figure compacts to `N%` with `Top · Today` beneath, so the numerals
      never collide or clip. The column is `display:none` until `/agg` returns a usable
      percentile (≥ 10) — no placeholder text. In a **ghost duel** the column shows the
      opponent's score (`130`) with their name beneath instead of the percentile. Endless shows
      the peak rating over `Peak`.
  - *Group C, unboxed strip:* the 1×10 tile strip sits **directly on Card 1** — no well, no inner
    card. 12px below it (4px row gap): `<correct>/10 · <time> · <hits>/3 bets` — or
    `<correct>/10 · Untimed · <hits>/3 bets` when the timer was off — (the denominator is always
    the 3 daily bets) + `Review answers ›` 14/700. Every played tile is a button that opens
    Review at that index.
  - *Group D, share row:* primary pink `Challenge a Friend` (flex 1, 48px tall, radius 12) +
    48×48 radius-12 copy icon button, 12px gap.
- **Card 2 — Career bridge bar** (`--bg-surface`, radius 16, **16px 16px padding** — +4px top/bottom, 8px taller): 14px asterisk +
  compact `Blindspot: <Subject> (x/y)` (or `No blindspot today.` / Brainprint progress) on the
  left, `Brainprint ↗` 14/700 nowrap on the right.
- **Card 3 — Endless** (`--bg-surface`, radius 16, 16px 20px padding): pink `ENDLESS MODE` /
  secondary `3 BETS` eyebrow row, 20/700 heading, `Best run: N` 14/400, full-width pink-outlined
  `Play Endless` (text only — no heart icon).

The old separate duel card is gone from the DOM: the ghost duel lives in the hero's right column,
and only the `duel_result` analytics event survives. The install prompt (`#a2hs`) is a top-level
modal bottom sheet overlay (see §7.6), shown only on the daily summary when streak ≥ 3, not
installed, and not dismissed. On fresh completion the
hero rolls **100 → final over 450ms** (`rAF`, ease-out cubic, `tabular-nums`); reduced motion and
replays print the final value immediately. Untimed is read from the saved receipt's `untimed`
flag on replays and from the live timer setting during play.

### 7.11 Endless run summary (`#screen-results.is-endless`)

The same 3-card gestalt and hero anatomy as §7.10, with the daily blocks hidden:

- **Card 1 — Endless Run:** eyebrow `ENDLESS RUN` / `BEST RUN: N`; left hero = Questions survived
  (`er-score`, `--fs-40`) with inline `Base: 100` and the bold-white verdict below (rating tier
  from the peak rating, e.g. `Smug.`); right hero = Peak rating (`er-peak`, `--fs-40`) over the
  sub-label `Peak` (both 40px, identical weight/tracking). The unboxed rubric strip (10-column
  grid, wrapping rows, every tile opens Review); meta
  `<correct>/<total> · <time> · <hits>/<bets> bets` — or `· Untimed ·` when the timer is off —
  plus `Review answers ›`; share row — pink `Share Run` + 48×48 copy button.
- **Card 2 — Bridge bar:** `Best: <Subject> <acc>%` (or Brainprint progress) + `Brainprint ↗`.
- **Card 3 — Play Again:** a padded surface card holding one full-width pink-outlined `Play Again`
  button. A centred `Home` text link returns to the unified daily summary.

### 7.12 Review Answers carousel (`#screen-review`)

`#screen-review` is a direct `.screen` child of `#app` (never nested in Results) and a fixed
**100dvh flex column** (`justify-content: space-between`, zero side padding). **Visibility is owned
only by `.screen { display: none }` and `.screen.active { display: flex }`** — never declare
`display` on a bare screen id (`#screen-review`): ID specificity beats `.screen`, leaving Review
permanently in-flow under the Summary. Its ID rule only sets padding/overflow/justify-content/height.
`showScreen()` strips `.active` from every other screen. `openReview()`/`closeReview()` are aliases
to `openReviewCarousel()`/`closeReviewCarousel()`; the legacy duplicate-id `#review-modal` is gone.
Opening populates scrubber, meta/card and dock **before** `showScreen('review')` flips `.active`,
and defaults to **Q1 (index 0)** when no explicit index is passed (tile/strip taps pass their own).

- **Header** (`padding: 0 16px`): 32×32 pink-to-orchid mark (4px right margin) + 8px gap = 12px + `KNOWIT` (Lexend Zetta
  16/700, 0.04em) left, 40×40 radius-12 `✕` right. No eyebrow/label.
- **Scrubber** (`.rv-scrubber-pad` 16px gutters, 8px below header): the unified 16px rubric grid of
  §7.8 (8px gap, padding 4px 0 for the ring runway). Every tile carries its 12px glyph; the active tile
  (`rv.index`) wears the semantic concentric double ring via `box-shadow`;
  `grid-template-columns: repeat(10, 1fr)` for 10+ items, `repeat(total, 1fr)` under ten. Every
  tile jumps to its question through `reviewGo(i)`.
- **Filmstrip viewport/track:** `.rv-filmstrip-viewport` (`flex: 1 1 auto; min-height: 0; width:
  100%; overflow: hidden; display: flex; align-items: center; touch-action: pan-y; user-select:
  none`) holds `.rv-filmstrip-track` (`display: flex; flex-direction: row; align-items: center;
  width: 100%; height: 100%; will-change: transform; transform: translate3d(0, 0, 0)`). Each
  `.rv-slide` is `flex: 0 0 100%; width/max-width: 100%; box-sizing: border-box; padding: 0 16px;
  height: 100%; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column;
  justify-content: center`, with an inner `.rv-sheet` (`margin: auto 0`) holding meta + card so
  tall explanations scroll vertically and short ones centre. **≤10 items: all slides rendered;
  Endless >10: a 3-slide window (`index-1, index, index+1`) is rendered and re-centred after each
  commit** — the track position is always `translate3d(-(activeSlot × slideWidth) + dx, 0, 0)`.
- **Gesture engine:** pointerdown ignores interactive children and while busy; an 8px slop locks
  the axis (`|dx| > |dy|` → horizontal + pointer capture, otherwise vertical scroll stays native).
  Horizontal drags translate the track **1:1 via requestAnimationFrame** so neighbouring cards peek
  in at the edges; dragging right at Q1 or left at the final slide gets damped resistance
  (`effectiveDx = dx × 0.28`). On release the slide changes when `|dx| ≥ slideWidth × 0.22` **or
  horizontal velocity ≥ 0.35 px/ms**, animated with **320ms `cubic-bezier(0.22, 1, 0.36, 1)`**
  (instant when `prefers-reduced-motion: reduce`). Below threshold it glides back. Past an end an
  over-threshold drag plays a subtle ±8px rubber-band nudge then springs back; vertical drags never
  commit. Track position recalculates on window resize.
- **Slide meta** (`margin: 12px 0`): left `Q${i+1} of ${total} · ${CATEGORY}` 14/400, 0.04em, 1.4,
  `--text-secondary`, tabular. Right `.rv-delta` (14/700, tabular, `gap: 4px`): the 14×14 solid
  `--accent-bet` bolt SVG always precedes `+5` / `−5` / `+10 · Bet Hit` / `−10 · Bet Miss`; positive
  is `--accent-correct`, negative and the appended ` · Timed out` (when `picked` is null) are
  `--accent-incorrect-text`.
- **Slide card:** `--bg-surface`, `1px solid var(--border-subtle)`, radius 16, **20px padding**,
  `gap: 0` with child margins (16px stem→options, **20px options→Explanation**, **4px** Explanation eyebrow→copy); stem 20/700 `--lh-question`; options 16px, `flex; justify-content: space-between;
  align-items: center; gap: 12px`, 12px 16px padding. Correct row ends with the 16px ✓ in
  `--accent-correct`; wrong pick ends with `.rv-mark` (`margin-left: auto; inline-flex; gap: 8px`)
  = `Your pick` (14/700 `--accent-incorrect-text`) then 16px ✕ — ✓ and ✕ share one right edge.
  Distractors stay muted with no badge. Explanation block has **no border/divider**; its key terms render as inline `--accent-brand` underlined links (`target="_blank" rel="noopener noreferrer"`) to English Wikipedia, sourced from each question's optional `wiki: [{term, title}]` list (first whole-phrase match per term, longest term first, plain text escaped).
- **Dock** (`padding: 8px 16px max(20px, env(safe-area-inset-bottom))`): `grid-template-columns:
  1fr 1fr; gap: 12px`; buttons are `inline-flex; align-items: center; justify-content: center;
  gap: 8px` so the 16px SVG chevron (stroke-width 2.4) is vertically centred on the 16px label
  (measured centre delta 0px). Left = left-chevron + `Previous` (disabled `opacity: 0.35;
  pointer-events: none` at Q1); right = `Next` + right-chevron for every index, becoming
  **`Done`** with the chevron hidden on the final question, closing back to Summary/Home
  Results. No literal ← / → arrow glyphs remain. Swipe, tile tap and button tap all funnel through `reviewGo()`, keeping
  top ring, filmstrip position and dock in lockstep.

---

## 8. Iconography

- Inline SVG only, `stroke-width: 2`, `currentColor` so colour comes from the text token.
- Optical sizes: **12px** (inside 24px pills), **14px** (inline with 14px labels, **including the
  header inventory hearts and bolts**), **16px** (inline status glyphs), **20px** (buttons,
  chevrons), **32px** (header brand marks — `knowit-symbol` inside `.logo-mark-sm` / `.hdr-mark`,
  balanced against the 40×40 utility buttons; the landing hero `.logo-mark` and 72px boot mark
  stay larger).
- Hearts are filled; bolts are filled; everything else is stroked.

---

## 9. Motion

| Purpose | Duration | Easing |
|---|---|---|
| Press feedback (`transform: scale(.97)`) | 120ms | default ease |
| Switch / segment state | 180ms | `ease` |
| Sheet entrance | 240ms | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Install prompt sheet entrance (`#a2hs-sheet`) | 240ms, `translateY(100%) → 0` | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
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
| Review filmstrip glide (swipe/button/tile) | 320ms, 1-slide translate | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Review filmstrip edge rubber-band | ±8px nudge (90ms out / 200ms spring back) | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Share / copy confirmation | 200ms, `scale(.97) → 1.02 → 1` + two-note chime | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Receipt tile cascade | 200ms, `scale(.76) → 1`, 30ms per tile | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Verdict headline | 220ms from `translateY(4px)`, 180ms after the tiles | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Hero count-up (endless) | 420ms ease-out cubic, rAF, `tabular-nums` | — |
| Daily hero roll-up (100 → final) | 450ms ease-out cubic, rAF, `tabular-nums`; skipped under reduced motion and on replays | — |
| Bet-arm bolt pulse (`#header-pips`) | 250ms, `scale(1) → 1.4 → 1` + 8px amber drop-shadow | `ease` |
| Depleted-bet rubber-band (Daily 0 bets) | drag damped 28%, capped at 24px; release / cancel spring-back 200ms | `cubic-bezier(0.22, 0.61, 0.36, 1)` |
| Depleted-bet header bolts shake (`#header-pips.pips-empty-shake`) | 220ms, ±2px one-shot | `ease-out` |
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
340×320 viewBox, `transform-box: view-box`) so an asymmetric polygon expands outward rather than
sideways. `fitBrainprintLabels` clamps every axis label group to a **8px clear margin** inside the
SVG (top/bottom/left/right), so the 12 o'clock `SCIENCE & NATURE` and 6 o'clock `SPORTS & LEISURE`
labels never clip the viewBox edge. The reveal is choreographed, not instant: the modal settles in 200ms, the polygon waits
140ms then blooms for 680ms from `scale(.04)` with a small overshoot (`1.04` at 78%), the vertex
dots ping around the perimeter from `540ms` at 45ms intervals (each about its own `(x, y)`), and
the category rows cascade from `180ms` at 45ms each. The whole read takes just under a second and
ends settled. Opening the screen re-renders the radar, so it replays every time.

**Brainprint category rows** (`.bp-list-row`, always the six umbrellas): 8px stack, 36px minimum
height, `justify-content: space-between; gap: 12px; width: 100%; min-width: 0`. Left group
(`.bp-cat`) = a **20px** stroked category icon in `--text-secondary` (flex-shrink 0, no chip) +
the category name at 16/700/1.4 `--text-primary`, `white-space: nowrap`; 12px gap. Right group
(`.bp-row-right`) is `inline-flex; justify-content: flex-end; gap: 12px; margin-left: auto;
flex-shrink: 0` and holds, in order: a 14×14 solid `--accent-bet` bolt + `${betsWon}/${betsPlaced}`
at 14/400 1.4 `tabular-nums` `--text-secondary` (4px gap), then the accuracy `${n}%` at 16/700/1.4
`tabular-nums`, `min-width: 4ch`, right-aligned, `--text-primary` as the final element — so all six
percentages share one flush-right vertical axis.

**Momentum reveals.** The receipt strips (home card, results scorecard, endless results) cascade
left to right at 30ms per tile from `scale(.76)`; the verdict headline follows 180ms later. Hero
numbers count from 0 over 420ms with the same `tabular-nums` and `3ch` guard as the header. All of
it is one-shot: the 30-second countdown refresh repaints text only and never re-runs a cascade. The
endless `RUN` numeral pulses on each consecutive hit once it is in a heat tier (amber 5+, pink 10+).

**Filmstrip physics.** Review drags track the finger 1:1 via rAF after an 8px axis lock; past the
first/last slide the track is damped to 28% of dx and an over-threshold release plays a single ±8px
rubber-band nudge. The gesture never `preventDefault`s; a vertical drag or a scroll inside
`.rv-slide` still wins. Commits use the 320ms cubic-bezier glide above and a 22% distance / 0.35
px/ms velocity threshold.

Every entrance animation has a `prefers-reduced-motion: reduce` bypass that skips it (the sheet,
the bet peek, the last-heart pulse, the card deal, the winning pop and sheen, the tile stamp, the
screen change, the modal cards, the radar reveal, the row stagger, the share pop, the install
prompt sheet entrance and the depleted-bet header-bolt shake — while the static empty-bet underlay
and toast still show) — and the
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
| Summary hero numerals `.ds-hero` | `--fs-40` via token | Score + parallel metric; `--lh-icon`, −0.01em |
| Untimed pill / gear offset | `top: 22px` | Optical centring of a 40px control on the 32px brand mark |
| Header inventory glyphs | 14px, solid, 4px gaps | Fits `ENDLESS · Q12` + 3 glyphs + score + close in 328px |
| Question stems | 1.5 line-height | Reading text; everything else caps at 1.4 |
| `.bk-close` / `.icon-btn` | 40px | Utility target, not a "button" in the CTA scale |
| Legacy aliases §3.5 | — | Backwards compatibility; do not add more |

---

## 12. Where things live

| Thing | Location |
|---|---|
| Tokens | `index.html` → `:root { … }` (61 custom properties) |
| Fonts | base64 `@font-face` for Lexend Zetta; Google Fonts link for Lexend 400/700 |
| Component CSS | one `<style>` block, grouped by screen, in document order |
| Settings (timer, sound) | `stats.settings` inside `knowit_stats_v3`; exported by the backup code |
| Style audit | `style-sheet.html` — a generated inventory of every token and type style in use |

**Rule of thumb for new UI:** reach for a token first; if no token fits, you are inventing a
component, so add it here before shipping it.
