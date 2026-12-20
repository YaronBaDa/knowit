# SMUG

> **Starting here? Read [`SMUG_HANDOFF.md`](SMUG_HANDOFF.md)** — architecture, deploys, data model,
> push, accounts, open items and the runbook. `DESIGN-SYSTEM.md` is normative for any UI change.
>
> **Naming:** the product is **Smug**. Legacy `knowit_*` localStorage keys, the `knowit-stats` worker
> and `knowit-users` D1 database names, and the GitHub repo name are intentionally unchanged so
> existing devices, installs and shared links keep working. See [`DOMAIN_MIGRATION.md`](DOMAIN_MIGRATION.md)
> before moving to a custom domain.

Player-facing game guide: [`SMUG_GAME_GUIDE.md`](SMUG_GAME_GUIDE.md).

A daily 10-question trivia game. One self-contained `index.html` (inline CSS + JS, no build step,
no dependencies), hosted on GitHub Pages: <https://yaronbada.github.io/knowit/>.

```
index.html              the whole game
schedule.json           frozen question ids per puzzle number (append-only)
tools/freeze-schedule.js  regenerates / extends schedule.json from index.html
manifest.webmanifest    PWA manifest (Smug: Daily Trivia)
sw.js                   service worker (app-shell cache smug-vNN)
assets/                 smug-symbol.svg (outline >=40px) + smug-symbol-solid.svg (<40px)
SMUG_GAME_GUIDE.md      player-facing guide
SMUG_HANDOFF.md         architecture, deploy and data-model handover
DOMAIN_MIGRATION.md     checklist for moving to the smug.game target domain
```

## Puzzle numbering

Puzzle **#1 = 2026-11-18 (UTC)**; each puzzle runs from 00:00 UTC and everyone gets the same ten
questions in the same order. There are **1,105 questions** and **150 frozen days** (through
2027-04-16).

Daily play feeds a **Smug Rating**, anchored at 100: ±5 per answer, ±10 with a bet placed, clamped
to 35–165. Legacy ±1 / ±2 records are lifted ×5 for display only.

Two scales live in the app; do not mix them:

- **Duel links** carry the rating: `?d={puzzle}&vs={rating}_{seconds}[_{name}]`. Links shared before
  the 100-anchored change carry the old ±1/±2 point total (−13…13) and are lifted on read
  (`100 + score × 5`), so they still open a duel.
- **`POST /submit` and `GET /agg?points=`** are on the legacy ±1/±2 point total (−13…13). New runs
  store ±5/±10 deltas, so the client divides by 5 (`aggPoints`) before calling the worker, which
  keeps the KV histogram comparable with every puzzle already stored.

The share string leads with the score and rating (`SMUG #29 · 8/10 · 135`), then the 2×5 emoji
grid, then archetype · time · blindspot (· top percentile when the worker has one), and a final
hook line: `Beat my 135 → <duel link>` for the challenge share, or `10 questions a day: <site>?s=c`
for the plain copy. A finished run ends on the Results screen; Home or a reopen shows the
completed-day hub.

## Why schedule.json exists

The daily set is computed from the whole `QUESTIONS` bank. That means any edit to `QUESTIONS`,
`HOLD_IDS`, `NO_SAME_DAY` or the tier queues silently changes which questions past and future
puzzles use — and breaks every old challenge link, replay and saved result that references them.

`schedule.json` freezes the answer:

```json
{ "version": 1, "launch": "2026-11-18", "days": { "1": ["p37", "b9", …], "2": [ … ] } }
```

- The game fetches it at startup and plays the stored ids when the day is present and every id
  still exists in `QUESTIONS` (otherwise it falls back to the computed set).
- The file is **append-only**. `tools/freeze-schedule.js` keeps existing entries byte-for-byte and
  only appends days beyond the highest one already stored.
- If a recomputed day disagrees with the stored one the script prints a warning and keeps the
  stored ids — that is your signal that a bank edit has drifted a published puzzle.


## Settings, Untimed mode

The gear at the top-right of the home screen opens a bottom sheet with three rows: **Countdown
Timer**, **Sound Effects**, **Backup & Restore**.

- Settings live in `stats.settings = { timerEnabled, soundEnabled }` inside `knowit_stats_v3`, so
  the backup code carries them and a restore applies the sender's choices.
- **Untimed** hides the clock and its bar for the whole session, never times a question out, and
  records `untimed: true` on the Daily result. Untimed runs show an `UNTIMED` tag on the receipt,
  label the CTA **Share Score**, and their share text omits the time and never carries a `?vs=`
  duel payload - an untimed run cannot enter a timed head-to-head.
- The Countdown Timer switch is locked while a Daily set is mid-run (`knowit_progress_v1` holds
  today's puzzle with answers but fewer than ten), so the rules cannot change under a run.

## Accounts (email sign-in)

Optional. Signed out, none of it runs. Signed in, the same JSON the backup code carries is kept
on the server so a player's streak, stats and today's run follow them to another phone.

```
POST /auth/request   {email}        → emails a single-use link (15 min, rate limited per IP and address)
GET  /auth/verify?t=…               → 302 back to the game with ?auth=<session>, or ?auth_error=…
GET  /auth/me                       → {email, payload, updatedAt}                    (Bearer)
POST /auth/sync      {payload}      → stores the snapshot (≤24 KB, validated)        (Bearer)
POST /auth/signout                  → kills this session                             (Bearer)
POST /auth/delete                   → deletes user, snapshot, sessions, tokens       (Bearer)
GET  /auth/health                   → {ok, mail} — the client hides the link when false
```

- **Sessions are bearer tokens in localStorage**, not cookies: the game is served from
  `github.io`, and a `SameSite=None` cookie is refused outright by Safari.
- Tokens are stored **hashed** (SHA-256); the emailed link is single-use and never stored raw.
- The client merges the pulled snapshot with the local one using the *same* rules as the backup
  code (max per counter, streak by latest `lastDate`, categories by `answered`), then pushes.
- Nothing is stored but an email address, the snapshot, and hashed tokens — no IPs, no answer
  history, no names.

Deploy (one time):

```
npx wrangler d1 create knowit-users                 # paste the id into worker/wrangler.toml
npx wrangler d1 execute knowit-users --remote --file=worker/schema.sql
npx wrangler secret put RESEND_KEY                  # Resend API key
npx wrangler deploy
```

Until `DB` has a real id the whole `/auth/*` group answers `503 not_configured` and the
Sign in link never appears, and it also stays hidden while `/auth/health` answers `mail:false` (no
`RESEND_KEY` yet), so a half-configured deploy is invisible rather than broken.

## Adding questions safely

1. Add the question object to the `QUESTIONS` array in `index.html` (unique `id`, `difficulty`,
   `category` from `UMBRELLA_CATEGORIES`, `options`, `correctIndex`, `didYouKnow`).
2. Run the freeze script:
   ```bash
   node tools/freeze-schedule.js            # append missing days up to #150
   node tools/freeze-schedule.js --days 365 # extend further out
   node tools/freeze-schedule.js --check    # report missing days / drift, write nothing
   ```
3. Commit both files together — `index.html` **and** `schedule.json`:
   ```bash
   git add index.html schedule.json && git commit -m "content: add questions, extend schedule"
   ```
4. If the script warns that published days no longer recompute identically, do **not** delete them
   unless you intend to invalidate old links. New questions only enter play once the schedule
   reaches days that had not been frozen yet.

## Editing a question

Text, options and `didYouKnow` edits are safe: schedule.json stores ids, not content, so every
already-frozen day keeps the same picks. Only removing or renaming an `id` breaks frozen days —
in that case the game falls back to the computed set for those days (the id check fails).

## Anonymous score aggregation (optional)

`API_BASE` in `index.html` points at the live worker
(`https://knowit-stats.ybachmandagan.workers.dev`), so aggregation is **on**. Set it to `''` to turn
it off completely — nothing is sent and the results screen is exactly as it always was.

### What is collected

After a **completed, ranked daily** (never a replay, never Endless), the client makes one
`POST /submit` and one `GET /agg`. The POST body is:

| field | meaning |
|---|---|
| `puzzle` | the puzzle number, e.g. `12` |
| `points` | your total for the set, −13 … 13 |
| `correctByPos` | ten booleans — whether position 1…10 was answered correctly |
| `seconds` | rounded total time on the ten questions |
| `playerId` | a random UUID generated on this device, stored in `knowit_pid` |

Nothing else is sent. **No picked options, no answer text, no names, no email, no
`knowit_name`, no challenge links, no IP address is stored** (the IP is only used in memory for
the per-minute rate limit). The Worker keeps one aggregate per puzzle — a count, a points
histogram, and how many players got each position right — plus a 3-day de-dupe key that stops the
same device counting twice for one puzzle.

What you see back: “Top X% today” under the stat bar from **2** submitted players (a percentile
needs a second player to mean anything) and “Hardest today: Q9 (48% got it)” under the grid from
**20**. If the API is slow, missing or erroring, both lines are simply absent — the game is unchanged.

### Deploying the Worker

The worker is already deployed and its KV namespace already holds data, so a redeploy must reuse
that namespace. Running `wrangler kv namespace create STATS` a second time creates a new, empty
namespace and the percentile lines silently reset to nothing.

```bash
node worker/kv-id.mjs          # records the existing STATS namespace id in worker/wrangler.toml
node worker/kv-id.mjs --check  # exit 1 while the id is still a placeholder
cd worker && wrangler deploy   # note the printed https origin
```

On a brand-new account with no namespace yet, create it once (`wrangler kv namespace create STATS`)
and then run `node worker/kv-id.mjs`. Both commands need `npx wrangler login` once, on the machine
that will deploy.

Then set `API_BASE` in `index.html` to that origin and commit. The Worker only answers CORS for
`https://yaronbada.github.io` (plus local dev origins), and accepts puzzle numbers for today or
yesterday UTC only. KV is eventually consistent — a lost increment just nudges a percentage.

## Funnel analytics (first-party)

`track(name, props)` in `index.html` feeds two sinks, both fire-and-forget and silent on failure:

1. **The worker's own counters** — `POST /event` with `{ name, props, playerId }`, always on while
   `API_BASE` is set. Per UTC day under `ev:{date}` it stores a count per event and a count per
   **bucketed** dimension value (correct 0–10, bets 0–10, streak and endless run in buckets, short
   labels for source / share type / method / duel outcome). Unknown events and unknown props are
   dropped, and every dimension keeps at most 16 distinct values with the rest folded into
   `other`. One `pv:{date}:{playerId}` key per player per day (60-day TTL) gives the day its
   unique-player count. No IPs, no answers, no names.
2. **Plausible** — only when `PLAUSIBLE_DOMAIN` in `index.html` is set to a real domain. Empty (the
   default) means no third-party script is loaded at all.

Events: `landing_view{source,is_duel,returning}`, `daily_start{resumed,is_duel}`,
`daily_complete{correct,bets_used,streak}`, `endless_start`, `endless_complete{run}`,
`share_tap{type,method}`, `brainprint_open`, `duel_accept`, `duel_result{outcome}`,
`question_abandon{q_index}`.

Read it back — one object per day, the last N days (1–31, default 7):

```bash
curl -s 'https://knowit-stats.ybachmandagan.workers.dev/stats/events?days=7'
# { "days": { "2026-12-16": { "n": 42, "players": 9, "e": { "landing_view": { "n": 9, "d": { "source": { "direct": 9 } } } } } } }
```

The funnel is `landing_view.n` → `daily_start.n` → `daily_complete.n` → `share_tap.n`; `players` is
the DAU line, and `landing_view.d.source` splits share channels (`c` copy, `g` challenge, `h` hub,
`b` brainprint, `direct`). `node tools/tests/worker-events.test.mjs` pins the contract.

## Local development

```bash
python3 -m http.server 8799 --bind 127.0.0.1   # from the repo root, then open /index.html
```

The service worker only registers on `https:` or `localhost`/`127.0.0.1`. Bump `CACHE` in `sw.js`
whenever the app shell changes.
