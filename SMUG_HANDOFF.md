# SMUG — handover

Last updated **2026-12-20** · last code commit **`2e69098`** · service worker **`smug-v1`** · Day 33 of 150.

A daily general-knowledge game: ten questions, one set a day, the same set for everyone, plus an
endless mode as a 100-anchored rating run with three bets. It is one HTML file served statically, with a Cloudflare Worker for
anonymous score aggregates, optional email accounts, and push reminders.


> **Naming:** the product is **Smug**. The `knowit_*` localStorage keys, the `knowit-stats` worker,
> the `knowit-users` D1 database, the KV/D1 bindings and the GitHub repo name are legacy and
> intentionally unchanged so existing player data, installs and share links keep working. The
> player-facing guide is [`SMUG_GAME_GUIDE.md`](SMUG_GAME_GUIDE.md); the design rules are
> [`DESIGN-SYSTEM.md`](DESIGN-SYSTEM.md).

---

## 1. Where everything lives

| | |
|---|---|
| Live site | https://yaronbada.github.io/knowit/ |
| Repo | github.com/YaronBaDa/knowit (branch `main`, deploys on push) |
| Worker | https://knowit-stats.ybachmandagan.workers.dev |
| Push / accounts | same worker, `/push/*` and `/auth/*` |
| Design rules | `DESIGN-SYSTEM.md` (normative — read before any UI change) |
| Domain migration plan | `DOMAIN_MIGRATION.md` (do not migrate until the domain is bought) |
| Player guide | `SMUG_GAME_GUIDE.md` |
| Domain (not yet attached) | smug.game is the target; see `DOMAIN_MIGRATION.md`. (Earlier plan fadeagain.com is not used.) |

**Status right now:** site live and current. Worker deployed and **configured for push**
(`/push/health` → `{"ok":true}`). Worker is **one version behind the repo** — `/push/status` returns
404 until you redeploy. Accounts are bound to D1 but **cannot send email** yet (`mail:false`, no
Resend key).

## 2. Repo map

| File | Size | Role |
|---|---|---|
| `index.html` | 621 KB, 7,429 lines | the entire game: markup, CSS, JS, 1,105 questions, embedded Lexend Zetta wordmark font |
| `sw.js` | 5 KB | app-shell cache + `push` / `notificationclick` handlers |
| `schedule.json` | 22 KB | 150 days × 10 question ids, frozen |
| `DESIGN-SYSTEM.md` | 15 KB | tokens, type scale, radii, components, exceptions register |
| `manifest.webmanifest` | 800 B | standalone PWA, icons 192/512/maskable/apple/favicon |
| `worker/index.js` | 31 KB | aggregate stats, accounts, Web Push (VAPID + RFC 8291 on WebCrypto), cron |
| `worker/schema.sql` | 1.4 KB | D1 tables: users, login_tokens, sessions, snapshots |
| `worker/wrangler.toml` | 2.5 KB | bindings, KV/D1 ids, `[triggers] crons`, VAPID public var |
| `worker/kv-id.mjs` | 4.6 KB | reads the existing KV namespace id (`--check` validates) |
| `tools/freeze-schedule.js` | 9.6 KB | builds/verifies `schedule.json` |
| `tools/tests/` | — | three regression harnesses (see §9) |

No build step, no dependencies, no framework. `index.html` is hand-edited; the worker is a single
ES module file.

## 3. Deploying the site

```bash
# from the repo root
git add index.html sw.js && git commit -m "…" && git push origin main
```

Rules that are not optional:

1. **Every `index.html` change bumps `CACHE` in `sw.js`** (`smug-vNN`, currently `smug-v1`). Without it,
   returning players keep the old shell.
2. **GitHub Pages CDN caches `index.html` for ~10 minutes.** Verify the real content with a
   cache-buster (`…/index.html?t=NN`) or the Contents API — never by reloading the bare URL.
3. Push with the SSH deploy key already configured (`git@github.com:YaronBaDa/knowit.git`). If a
   push is rejected, `git pull --rebase origin main` first — the owner also edits through github.com.

## 4. Deploying the worker

```bash
cd worker
node kv-id.mjs                          # writes the real STATS KV id (needs `npx wrangler login` once)
npx wrangler secret put VAPID_PRIVATE   # from /root/kn_vapid.txt — never from the repo
npx wrangler secret put VAPID_SUBJECT   # mailto:login@fadeagain.com
npx wrangler secret put RESEND_KEY      # only when email sign-in should go live
npx wrangler deploy                     # cron trigger is declared in wrangler.toml
```

- `[triggers] crons = ["*/15 * * * *"]` — the push scheduler. It exists only while deployed.
- Bindings: `STATS` (KV, live aggregates **and** push subscriptions), `DB` (D1, accounts).
- **Never run `wrangler kv namespace create STATS`** — the live one holds real aggregates; creating a
  second silently splits them.
- Verify after deploy: `curl -s https://knowit-stats.ybachmandagan.workers.dev/push/health`.

## 5. Data model (all client-side unless stated)

localStorage keys — additive only, never renamed or removed:

| Key | Holds |
|---|---|
| `knowit_stats_v3` | the whole player record: `played`, `totalAnswered`, `totalCorrect`, `streak`, `maxStreak`, `lastDate`, `completedDaily`, `bestEndless`, `answers{}` (per-question history), `settings{}`, `pendingPushSync` |
| `knowit_result_v1` | today's receipt (ids, compact answers, duration, untimed flag) |
| `knowit_progress_v1` | mid-run progress, used to resume and to lock the timer toggle |
| `knowit_schedule_v2` | cached copy of `schedule.json` |
| `knowit_endless_miss_v1` | endless spaced repetition: `{misses, lastSeen, due, recovered}` per question |
| `knowit_recent_q_v1` | last 80 question ids shown (daily + endless) — Endless prefers unseen ones across runs |
| `knowit_push_enabled_v1` | local mirror of the reminder choice (the switch still trusts the live subscription) |
| `knowit_auth_ok` / `_at` | daily cache of `/auth/health` |
| `knowit_session` | session token after email sign-in |
| `knowit_pid` | anonymous player id for aggregates |
| `knowit_a2hs_dismissed`, `knowit_seen_bet_intro`, `knowit_name`, `knowit_muted` | UI state |

`settings` inside `knowit_stats_v3` carries `timerEnabled`, `soundEnabled`, `reminders` — it travels
with Backup & Restore by design.

Backup is the "Move to a new phone" sheet: a base64 code, no account needed. Merge rules are
`mergeBackup()`; sign-in reuses them.

## 6. Content & scheduling

- **1,105 questions**, six umbrellas (Science & Nature, Geography, History, Sports & Leisure, Pop
  Culture, Arts & Lit), roughly 430 easy / 414 medium / 261 hard. Id prefixes `sn/gg/hs/sl/pc/al`.
- **150 days × 10 questions**, 3 easy / 4 medium / 3 hard, Day 1 = 2026-11-18, Day 150 = 2027-04-16.
- `schedule.json` is written by `tools/freeze-schedule.js`: each difficulty is dealt as a **fixed
  seeded permutation** reused per cycle, and published days are replayed verbatim (no re-shuffle).
  That is why newly generated days keep questions ≥62 days apart and 1,100 of 1,105 questions get used.
  **Days 1–31 predate the deck-replay fix** and contain some short-gap repeats (4–15 days); from
  **Day 32** on, the published replay seeds each tier deck before removing published ids, so
  days 32–150 have zero repeats within 30 days (shortest gap 62 days).
  `--check` proves the file is internally consistent; `--regenerate-from N` rewrites the tail.
- **Days 1–22 are frozen byte content.** Do not regenerate them; append only.
- Question rules: stems ≤110 chars, four distinct options in the same domain, no relative-time
  words, `didYouKnow` ≤90 chars.

## 7. Scoring, rating, modes

- **Daily:** 10 questions, 20 s each, 1,500 ms feedback on correct / 3,500 ms on wrong.
- **Rating:** starts at 100, ±5 standard, ±10 with a bet, range 35–165. Three bets per day, swipe to
  place them.
- **Endless:** a 100-anchored **rating run**, not a lives game. Start at 100, and the run ends the
  moment the rating hits 0. Stakes follow the clock tiers: Q1–Q5 ±5 / ±10 with a bet, Q6–Q10 ±10 /
  ±20, Q11+ ±15 / ±30. Three bet bolts to start, and **four consecutive correct answers restore one**
  (max 3). Missed questions return after 1/3/7 days; recovering one (**REDEEM**) pays **+15** rating
  on top of the question's points. `stats.bestEndless` tracks questions survived and
  `stats.bestEndlessPeak` the best peak rating (both additive). The results card leads with
  **Questions Survived**, then `Peak: N · c/t correct`, and its tiles are the same rubric tiles as
  the daily strip: a bet tile carries the dark-ink bolt glyph, never an amber frame.
- **Untimed mode** (Settings): hides the clock, disables timeout penalties, tags the result, and
  locks the toggle mid-run.
- **Duel links** carry the daily rating: `?d={puzzle}&vs={rating}_{seconds}[_{name}]`. Legacy links
  with a ±13 total are lifted to `100 + score × 5` on read. The result compares rating, then time.
- **Worker scale:** `/submit` and `/agg?points=` still take the legacy ±1/±2 point total (−13…13);
  the client normalises with `aggPoints()` (new deltas are ±5/±10, divided by 5 before sending).
  Do not send a rating to the worker or a point total in a duel link.
- **Flow:** a finished run always lands on Results (verdict hero + Share CTA); Home, or reopening
  the app, shows the completed-day hub.
- One number drives the header: `RATING` in daily, `RUN` in endless, both on one baseline.

## 8. Design system

`DESIGN-SYSTEM.md` is normative and versioned with the code. The short version:

- 4px grid (4/8/12/16/20/24/28/40/60/64); 1px borders exempt.
- Lexend only, weights **400 and 700**, six sizes 14→32, 14px floor; Lexend Zetta strictly the
  wordmark.
- Semantic tokens only; no decorative glows or tints. Pink `#F454B0`, mint `#5CCB9D`, coral
  `#E8675E` / text `#F0918B`, amber `#E0A855`, canvas `#140F12`, card `#1F181C`, subtle `#2B2227`.
- Buttons 48/44/40 tall, radius 12; cards 16/20; switches 48×28; sheet radius 20.
- Every deviation is listed in the **exceptions register** (§11) with a reason. The live doc is
  updated in the same commit as the code.

## 9. Testing

Three harnesses live in `tools/tests/` (copied out of the session's `/tmp` so they survive):

```bash
# browser harnesses need Playwright and a local server
python3 -m http.server 8799          # from the repo root
npm i playwright                     # once
node tools/tests/screens.test.js     # layout: no overflow, one active screen, 360/390/430
node tools/tests/push-client.test.js # settings states: registered / restored / denied / iOS / refused

# worker harness: pure node, no browser
VAPID_PUBLIC=… VAPID_PRIVATE=… node tools/tests/worker-push.test.mjs
```

`worker-push.test.mjs` is the important one: it stubs `fetch` and KV, runs the real sender, then
**decrypts the captured body as a browser would** (RFC 8291) and verifies the VAPID JWT signature. It
also drives the cron at 08:00 / 19:00 with a fake clock, checks local-date dedupe, paging, and 410
pruning. If you change anything in `worker/index.js` push code, run it.

Manual checks that must not regress: the sheet at 360×640, the header at 360 px (`ENDLESS · Q12`
must not ellipsise), and `scrollHeight === innerHeight` on the home screen (it is a 100dvh flex
column).

## 10. Push reminders — how it actually works

- VAPID key pair: public half in `index.html` (`VAPID_PUBLIC_KEY`) and `worker/wrangler.toml`
  (`[vars]`); **private half in `/root/kn_vapid.txt` and as a worker secret — nowhere in git.**
  Rotating the public half orphans every existing subscription; ship the client first if you must.
- `POST /push/subscribe` stores the subscription in KV keyed by `sha256(endpoint)`, with
  `{tz, streak, lastDate, sentDailyDate, sentStreakDate}` as **metadata**. The cron decides from
  `list()` metadata (1 subrequest per 1,000 keys), reads only the few that are due, and caps sends
  per tick.
- Two messages: **08:00 local** "Today's set is ready" (only if not played), **19:00 local** "Your
  N-day streak ends tonight" (only if the streak is alive and yesterday was the last play). Dedupe is
  by the subscriber's **local date**, so repeated ticks and DST cannot double-send.
- The switch never lies: it reads `pushManager.getSubscription()`, then asks `POST /push/status`
  whether the worker actually has the record, and repairs silently. Denied permission and iOS-in-a-tab
  show the row **locked** with the reason instead of hiding it.
- Known platform reality: **iOS only delivers to an installed PWA** (16.4+); **Brave on Android** is
  the least reliable pusher — Shields can swallow the permission prompt, and a PWA install is the
  only dependable path. Chrome on Android is the reference target.

## 11. Accounts (built, not yet usable)

Email magic link, no passwords. `POST /auth/request` → 15-minute single-use token by email;
`GET /auth/verify` → 90-day session in an `Authorization` header (no cookie, because Safari rejects
`SameSite=None`); `/auth/sync` stores a ≤24 KB snapshot; sign-in merges with `mergeBackup()`.

**Current state:** `/auth/health` returns `{"ok":true,"mail":false}` — D1 is bound but there is no
`RESEND_KEY`, so no email can be sent. The client gates the Sign in link on `ok && mail` (cached as
`mail`), so the link is **hidden** until Resend is configured; an existing session still sees
`Account`. To go live: set `RESEND_KEY` + a verified `MAIL_FROM`; the link appears on the next
health check (within 24 h, or clear `knowit_auth_ok_at`).

## 12. Open items, in priority order

1. **Redeploy the worker** (`npx wrangler deploy`) — the repo has `/push/status` and the funnel
   endpoints `/event` + `/stats/events`; production has none of them, so analytics records nothing.
2. **Delete a stray KV record** written during a CORS check:
   `npx wrangler kv key delete --namespace-id=7a605d20cc234bba88809f93e3c5faa9 "push:sub:2dd6a3a684956bd31445348d20c8c44c5b452cfa54c31ebbc4b97c26cec7c109"`
3. **Prove push end to end** on a real device (Chrome Android): enable in Settings, confirm the next
   08:00 nudge arrives. Nothing has been delivered through FCM/APNs yet — encryption, cron and the
   client contract are all verified, delivery is not.
4. **Brave Android** — unresolved; parking it until the Chrome path is proven.
5. **Configure Resend** to turn accounts on — the Sign in link is already hidden until then (see §11).
6. **Android PWA splash** shows the app name in system Roboto with a fixed gap; not styleable from
   the page. Accept or supply a different splash approach.
7. **No CI.** Everything is verified by hand before pushing. GitHub Actions running the three
   harnesses would be the highest-value infrastructure addition.
8. `fadeagain.com` is not attached to the project yet; the live URL is the `github.io` one.

## 13. Runbook

| Task | Do this |
|---|---|
| Ship a UI change | edit `index.html` → bump `CACHE` in `sw.js` → commit → push → verify with `?t=NN` after ~85 s |
| Roll the cache without a code change | bump `CACHE` only |
| Add questions | append to the bank, then `node tools/freeze-schedule.js --regenerate-from <tomorrow>` and commit both files |
| Verify the schedule | `node tools/freeze-schedule.js --check` |
| Force a player's app to update | they close and reopen; the SW activates on next load |
| Read push health | `curl -s .../push/health` → `ok:true` means VAPID + KV are wired |
| Kill one subscription | `wrangler kv key delete … "push:sub:<sha256(endpoint)>"` |
| Rotate VAPID | generate a pair, ship the new public key in `index.html` + `wrangler.toml`, `wrangler secret put VAPID_PRIVATE`, redeploy worker, tell users to re-enable |

## 14. Security & access

- The repo holds **no secrets**. The VAPID private key lives in `/root/kn_vapid.txt` on the build box
  and as a worker secret; the deploy key is `/root/.ssh/knowit_deploy` (repo-scoped, revocable in
  GitHub → Settings → Deploy keys).
- Worker stores only **hashed** login/session tokens; no raw token in D1.
- Subscriptions are anonymous — the endpoint is the identity, no account required.
- `/auth/delete` erases the snapshot and sessions on request (GDPR-shaped).
- Owner preference: **solo authorship**, no collaborators; verify before adding anyone to the repo.

## 15. Decisions worth not re-litigating

- **Play-first landing.** Login comes after the first completed daily, never as a wall.
- **Schedule by decks, not reshuffles.** The 3/4/3 mix needs more medium/hard slots than the bank has;
  fresh daily shuffles caused repeats within a week. Fixed seeded decks + the replay-seeding fix
  keep Day-32+ questions at least 62 days apart (zero within 30 days).
- **Endless recovery pays rating** (+15 REDEEM) instead of a heart — the run is a score chase.
- **Header: one anatomy both modes**, score chip inline on one baseline, caption doubles as the delta.
- **Push gated on `/push/health`**, so a half-configured backend shows nothing rather than a switch
  that never delivers.
- **Settings rows are the tap target**, not the 48×28 pill; locked rows are inert rather than hidden
  when the reason is actionable (iOS install, permission denied).

---

## 16. Funnel analytics

First-party and cookieless, on the stats worker: `POST /event` and `GET /stats/events?days=N`.
One `ev:{YYYY-MM-DD}` KV blob per UTC day (counts per whitelisted event and per bucketed
dimension, max 16 distinct values each) plus `pv:{date}:{pid}` keys with a 60-day TTL for the
unique-player count. Event names and dimensions are fixed server-side, so a crafted POST cannot
grow the blob. The Plausible placeholder script is gone — Plausible is opt-in via
`PLAUSIBLE_DOMAIN` in `index.html` (empty = no third-party request at all).

Counters are a worker version, not a site asset: they only start when the worker is deployed.
Read: `curl -s https://knowit-stats.ybachmandagan.workers.dev/stats/events?days=7`. Harness:
`node tools/tests/worker-events.test.mjs`. Contract and event list: README §Funnel analytics.

---

*Everything in this document was verified against the repo at `678fcbd`; anything not verified is
labelled as such. The one thing no local test covers is delivery through FCM/APNs.*
