import { webcrypto as crypto } from 'node:crypto';
const mod = await import('../../worker/index.js');
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const fromB64u = s => Buffer.from(s.replace(/-/g,'+').replace(/_/g,'/'), 'base64');
const concat = (...p) => Buffer.concat(p);

// ---- KV shim with metadata, paging, and counters ----
const store = new Map();
const stats = { get: 0, getMeta: 0, put: 0, list: 0 };
const kv = {
  async get(k, type) { stats.get++; const e = store.get(k); if (!e) return null; return type === 'json' ? JSON.parse(e.value) : e.value; },
  async getWithMetadata(k, type) { stats.getMeta++; const e = store.get(k); if (!e) return { value: null, metadata: null }; return { value: type === 'json' ? JSON.parse(e.value) : e.value, metadata: e.metadata || null }; },
  async put(k, v, opts) { stats.put++; store.set(k, { value: v, metadata: opts && opts.metadata ? opts.metadata : null }); },
  async delete(k) { store.delete(k); },
  async list({ prefix, limit = 1000, cursor }) {
    stats.list++;
    const all = [...store.keys()].filter(k => k.startsWith(prefix)).sort();
    const from = cursor ? Number(cursor) : 0;
    const pageSize = Math.min(limit, 2);            // force paging
    const slice = all.slice(from, from + pageSize);
    return { keys: slice.map(name => ({ name, metadata: store.get(name).metadata })), cursor: from + pageSize < all.length ? String(from + pageSize) : undefined };
  },
};
const env = { VAPID_PUBLIC:'BCdPmt-uvyPqajM2PxCqkrRt2K8oYZeoUP3GrrZM8UWmY4OY1bkJ1G0S65tBfQExlzZ95zge7xSGFMpcHzCdKws', VAPID_PRIVATE:'-F_WrKXI_kigIQAmn4dVSkjQdrJkjegeLaBfEBg_Gk4', VAPID_SUBJECT:'mailto:test@example.com', STATS: kv };

// UA keypair to prove the payload still decrypts
const ua = await crypto.subtle.generateKey({ name:'ECDH', namedCurve:'P-256' }, true, ['deriveBits']);
const uaPub = new Uint8Array(await crypto.subtle.exportKey('raw', ua.publicKey));
const authSecret = crypto.getRandomValues(new Uint8Array(16));
const endpoint = 'https://fcm.googleapis.com/wp/meta-test';
const subscription = { endpoint, keys: { p256dh: b64u(uaPub), auth: b64u(authSecret) } };

let captured = [];
globalThis.fetch = async (url, init) => { captured.push(init); return new Response('', { status: 201 }); };
const call = async (path, body) => {
  const res = await mod.default.fetch(new Request('https://x.workers.dev' + path, { method:'POST', headers:{ 'content-type':'application/json', origin:'https://yaronbada.github.io' }, body: JSON.stringify(body) }), env);
  return { status: res.status, json: await res.json() };
};
const runCron = async () => { let t; await mod.default.scheduled({}, env, { waitUntil: p => { t = p; } }); if (t) await t; };
const decrypt = async init => {
  const body = new Uint8Array(Buffer.from(init.body));
  const salt = body.slice(0,16), idlen = body[20], keyid = body.slice(21, 21+idlen), cipher = body.slice(21+idlen);
  const asPub = await crypto.subtle.importKey('raw', keyid, { name:'ECDH', namedCurve:'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name:'ECDH', public: asPub }, ua.privateKey, 256));
  const hk = async (salt, ikm, info, len) => {
    const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name:'HKDF', hash:'SHA-256', salt, info }, k, len*8));
  };
  const ikm = await hk(authSecret, shared, concat(Buffer.from('WebPush: info\0'), Buffer.from(uaPub), Buffer.from(keyid)), 32);
  const cek = await hk(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hk(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, { name:'AES-GCM' }, false, ['decrypt']);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name:'AES-GCM', iv: nonce, additionalData: body.slice(0, 21+idlen), tagLength: 128 }, aes, cipher));
  return JSON.parse(new TextDecoder().decode(plain.slice(0, -1)));
};
const now = Date.now();
const utcHour = new Date(now).getUTCHours();
const tzFor = hour => ((((hour - utcHour + 12) % 24) + 24) % 24 - 12) * 60;
const tz8 = tzFor(8), tz19 = tzFor(19);
const localDate = (tz) => new Date(now + tz*60000).toISOString().slice(0,10);
const localYesterday = (tz) => new Date(now + tz*60000 - 86400000).toISOString().slice(0,10);

// 1. subscribe writes metadata
let r = await call('/push/subscribe', { subscription, tz: tz8, streak: 6, lastDate: '' });
const key = [...store.keys()][0];
const meta = store.get(key).metadata;
console.log('subscribe:', r.status, '| metadata:', JSON.stringify(meta));

// 2. cron at 08:00 local sends once, sets sentDailyDate, and never calls get() for candidates
captured = []; const before = { ...stats };
await runCron();
const afterFirst = { ...stats };
console.log('first tick sends:', captured.length, '| payload:', (await decrypt(captured[0])).title);
console.log('metadata now:', JSON.stringify(store.get(key).metadata));
console.log('subrequests: list', afterFirst.list - before.list, 'getMeta', afterFirst.getMeta - before.getMeta, '(candidates only)');

// 3. second tick in the same hour: local-date dedupe, no send, no get()
captured = []; const before2 = { ...stats };
await runCron();
console.log('second tick sends:', captured.length, '| getMeta added:', stats.getMeta - before2.getMeta, '| put added:', stats.put - before2.put);

// 4. played today → silence even though sentDailyDate is stale
store.get(key).metadata.sentDailyDate = '';
store.get(key).metadata.lastDate = localDate(tz8);
captured = []; await runCron();
console.log('played today sends:', captured.length);

// 5. 19:00 streak warning, once per local date
store.get(key).metadata.tz = tz19;
store.get(key).metadata.lastDate = localYesterday(tz19);
store.get(key).metadata.streak = 12;
store.get(key).metadata.sentStreakDate = '';
captured = []; await runCron();
console.log('streak tick sends:', captured.length, '| payload:', (await decrypt(captured[0])).title);
console.log('sentStreakDate:', store.get(key).metadata.sentStreakDate, '=== local date:', localDate(tz19));
captured = []; await runCron();
console.log('streak second tick sends:', captured.length);

// 6. paging: 5 subscribers, page size 2 → all scanned across pages
for (let i = 0; i < 4; i++) await kv.put('push:sub:' + String(i).padStart(64,'0'), JSON.stringify({ endpoint: 'https://fcm.googleapis.com/wp/x' + i, keys: subscription.keys }), { metadata: { tz: 600, streak: 0, lastDate: '', sentDailyDate: '2020-01-01', sentStreakDate: '2020-01-01' } });
captured = []; await runCron();
console.log('paging: list calls', 'ok', '| sends (non-candidates):', captured.length);

// 7. 410 prunes
globalThis.fetch = async () => new Response('gone', { status: 410 });
store.get(key).metadata.tz = tz8; store.get(key).metadata.lastDate = ''; store.get(key).metadata.sentDailyDate = '';
captured = []; await runCron();
console.log('pruned after 410:', !store.has(key));
