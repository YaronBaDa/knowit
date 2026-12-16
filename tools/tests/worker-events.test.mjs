// Funnel-event harness: drives the real worker with a stubbed KV (paged, TTL-recording),
// then checks what one /event writes and what /stats/events reads back.
//
//   node tools/tests/worker-events.test.mjs
//
// It pins the contract the client relies on: unknown events and unknown props are dropped,
// dimension values are bucketed server-side, a day's blob cannot grow unbounded, and the
// unique-player count pages through pv:{day}:{pid} keys.
import assert from 'node:assert/strict';
import { webcrypto as crypto } from 'node:crypto';

const mod = await import('../../worker/index.js');

const store = new Map();
const stats = { get: 0, put: 0, list: 0 };
const kv = {
  async get(k, type) {
    stats.get++;
    const e = store.get(k);
    if (!e) return null;
    return type === 'json' ? JSON.parse(e.value) : e.value;
  },
  async put(k, v, opts) {
    stats.put++;
    store.set(k, { value: v, ttl: opts && opts.expirationTtl });
  },
  async delete(k) { store.delete(k); },
  async list({ prefix, limit = 1000, cursor }) {
    stats.list++;
    const all = [...store.keys()].filter(k => k.startsWith(prefix)).sort();
    const from = cursor ? Number(cursor) : 0;
    const pageSize = Math.min(limit, 2);            // force paging across several calls
    const slice = all.slice(from, from + pageSize);
    return { keys: slice.map(name => ({ name })), cursor: from + pageSize < all.length ? String(from + pageSize) : undefined };
  },
};
const env = { STATS: kv };

let ipCounter = 0;
const call = async (path, body, { ip = '10.0.0.' + (++ipCounter), raw } = {}) => {
  const init = { method: body === undefined ? 'GET' : 'POST', headers: { origin: 'https://yaronbada.github.io', 'cf-connecting-ip': ip } };
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = raw !== undefined ? raw : JSON.stringify(body);
  }
  const res = await mod.default.fetch(new Request('https://x.workers.dev' + path, init), env);
  return { status: res.status, json: await res.json() };
};
const today = new Date().toISOString().slice(0, 10);
const dayBlob = () => JSON.parse(store.get('ev:' + today).value);
const PID1 = 'aaaaaaaa-1111-4111-8111-111111111111';
const PID2 = 'bbbbbbbb-2222-4222-8222-222222222222';
const PID3 = 'cccccccc-3333-4333-8333-333333333333';

// 1. A landing view: known props land in fixed buckets, unknown props are dropped
let r = await call('/event', { name: 'landing_view', props: { source: ' C! ', is_duel: false, returning: true, evil: 'x' }, playerId: PID1 });
assert.equal(r.status, 200);
assert.deepEqual(r.json, { ok: true });
let blob = dayBlob();
assert.equal(blob.n, 1);
assert.deepEqual(blob.e.landing_view, { n: 1, d: { source: { c: 1 }, is_duel: { n: 1 }, returning: { y: 1 } } });
assert.equal(blob.e.landing_view.d.evil, undefined, 'unknown prop must not be stored');
console.log('landing_view:', JSON.stringify(blob.e.landing_view));

// 2. daily_complete: numbers are clamped / bucketed, not stored raw
r = await call('/event', { name: 'daily_complete', props: { correct: 8, bets_used: 12, streak: 10 }, playerId: PID2 });
assert.equal(r.status, 200);
blob = dayBlob();
assert.deepEqual(blob.e.daily_complete.d, { correct: { 8: 1 }, bets_used: { 10: 1 }, streak: { '10-19': 1 } });
console.log('daily_complete:', JSON.stringify(blob.e.daily_complete.d));

// 3. share_tap: a hostile label is sanitised, never stored raw
r = await call('/event', { name: 'share_tap', props: { type: '<script>alert(1)</script>', method: 'native' }, playerId: PID1 });
assert.equal(r.status, 200);
blob = dayBlob();
assert.ok(Object.keys(blob.e.share_tap.d.type)[0].startsWith('scriptalert1'), 'label must be stripped of markup');
assert.equal(blob.e.share_tap.d.method.native, 1);

// 4. Dimension cap: 25 distinct sources → 16 kept, the rest fold into "other"
let rl = 0;
const capBefore = Object.keys(dayBlob().e.landing_view.d.source).length;
for (let i = 0; i < 25; i++) {
  const res = await call('/event', { name: 'landing_view', props: { source: 'src' + String(i).padStart(2, '0') }, playerId: PID1 });
  if (res.status === 429) rl++;
}
assert.equal(rl, 0, 'unique IPs must not hit the rate limiter');
blob = dayBlob();
const dims = blob.e.landing_view.d.source;
assert.equal(Object.keys(dims).length, 17, '16 kept values + other');
assert.equal(dims.other, 25 - (16 - capBefore), 'every overflow value is counted as other');
console.log('dim cap:', Object.keys(dims).length, 'keys | kept', JSON.stringify(dims));

// 5. Bad input is rejected, never written
assert.equal((await call('/event', { name: 'not_an_event' })).status, 400);
assert.equal((await call('/event', { name: 'landing_view' }, { raw: '{oops' })).status, 400);
assert.equal((await call('/event', { name: 'landing_view' }, { raw: JSON.stringify({ name: 'landing_view', pad: 'x'.repeat(2000) }) })).status, 413);
const nBefore = dayBlob().n;
await call('/event', { name: 'landing_view', playerId: 'not a valid id!' });
assert.equal(dayBlob().n, nBefore + 1, 'a bad playerId is ignored, the event still counts');
assert.equal([...store.keys()].filter(k => k.startsWith('pv:' + today + ':')).length, 2, 'the bad playerId wrote no pv key');
await call('/event', { name: 'endless_start', playerId: PID3 });   // third player of the day

// 6. Unique players are counted through paged list(), and pv keys carry the TTL
const pvKeys = [...store.keys()].filter(k => k.startsWith('pv:' + today + ':'));
assert.ok(pvKeys.every(k => store.get(k).ttl > 0), 'every pv key has an expiry');
r = await call('/stats/events?days=1');
assert.equal(r.status, 200);
assert.equal(Object.keys(r.json.days).length, 1);
const day = r.json.days[today];
assert.equal(day.players, 3);
assert.equal(day.e.landing_view.n, 1 + 25 + 1);
console.log('stats/events: players', day.players, '| total events', day.n, '| list calls', stats.list);

// 7. An out-of-range days value falls back to the 7-day default
r = await call('/stats/events?days=999');
assert.equal(r.status, 200);
assert.equal(Object.keys(r.json.days).length, 7);

// 8. Rate limiting still applies to the endpoint (same IP, 30/min)
let limited = false;
for (let i = 0; i < 40; i++) {
  const res = await call('/event', { name: 'brainprint_open' }, { ip: '10.9.9.9' });
  if (res.status === 429) { limited = true; break; }
}
assert.ok(limited, 'the per-IP limiter must cover /event');
console.log('rate limited after burst: ok');

console.log('\nAll funnel-event assertions passed.');
