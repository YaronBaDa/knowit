# Regression harnesses

Three scripts that were used to verify the build; they are the closest thing to a test suite.

```bash
# once, from the repo root
npm i playwright            # browser harnesses only

# layout: no horizontal overflow, one active screen at a time, 360/390/430
python3 -m http.server 8799 --bind 127.0.0.1 &
node tools/tests/screens.test.js

# settings: reminders on / off-after-restore / denied / iOS tab / refused subscribe / offline queue
node tools/tests/push-client.test.js

# worker: RFC 8291 encryption round-trip, VAPID JWT, cron decisions, dedupe, paging, 410 pruning
VAPID_PUBLIC=… VAPID_PRIVATE=… node tools/tests/worker-push.test.mjs

# worker: funnel events — bucketing, dimension caps, TTLs, paged unique players, rate limit
node tools/tests/worker-events.test.mjs

# share loop: payload strings, duel-link parse (new + legacy), aggPoints bounds, results landing
node tools/tests/share-loop.test.js

# rebrand: legacy knowit_* keys, old duel links, old backup code, SMUG share head, title/manifest
node tools/tests/rebrand.test.js
```

The worker test is the one to run after touching `worker/index.js`: it decrypts the body the sender
produced the way a browser would, so a mistake in the HKDF info strings or the record header fails
loudly instead of silently on a user's phone.

The browser harnesses expect the page at `http://127.0.0.1:8799/index.html` and stub
`navigator.serviceWorker.ready`, `Notification` and the worker's `/push/*` routes — they never touch
production.
