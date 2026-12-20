/**
 * SMUG — anonymous daily score aggregation.
 *
 *   POST /submit  { puzzle, points, correctByPos[10], seconds, playerId }
 *   GET  /agg?puzzle=N[&points=P]  → { n, percentileFor?, qRate[10] }
 *
 * What is stored: one aggregate counter per puzzle (n, a points histogram, and how
 * many players got each of the ten positions right), plus a short-lived de-dupe key
 * and a rate-limit counter. No answers' picked options, no names, no IPs kept.
 *
 * KV is eventually consistent and has no compare-and-swap, so a concurrent
 * read-modify-write can lose a single increment. For a "you beat X% of players"
 * banner that is completely fine, and it keeps this free to run.
 *
 * Deploy:  node kv-id.mjs  → records the existing STATS namespace id in wrangler.toml
 *          wrangler deploy → (do NOT run `kv namespace create` again; it would orphan the live data)
 */

const LAUNCH_UTC = Date.UTC(2026, 10, 18);   // puzzle #1 = 2026-11-18 UTC
const MIN_POINTS = -13;
const MAX_POINTS = 13;
const Q_COUNT = 10;
const RATE_LIMIT = 30;          // requests per IP per minute
const RATE_WINDOW_SEC = 60;
const DEDUPE_TTL_SEC = 3 * 24 * 60 * 60;

// The site origin only (plus local dev). Anything else gets no CORS grant.
// `ALLOWED_ORIGINS` in wrangler.toml is a comma-separated allowlist read at request time, so a
// custom domain can be added without a code change; the defaults below always stay allowed.
const ALLOWED_ORIGINS = new Set([
  'https://yaronbada.github.io',
  'http://localhost:8799',
  'http://127.0.0.1:8799',
  'http://127.0.0.1:8801',
  'http://localhost:8801',
]);
function originSet(env) {
  const out = new Set(ALLOWED_ORIGINS);
  const extra = String((env && env.ALLOWED_ORIGINS) || '').split(',');
  extra.forEach(o => { const v = o.trim().replace(/\/$/, ''); if (v) out.add(v); });
  return out;
}
function corsOrigin(origin) {
  // fetch() normalises the request Origin through originSet(env) before handlers run; an
  // unvalidated/empty origin still falls back to the canonical site origin.
  return origin && origin !== 'null' ? origin : 'https://yaronbada.github.io';
}
function headers(origin, extra) {
  return Object.assign({
    'access-control-allow-origin': corsOrigin(origin),
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-max-age': '86400',
    'cache-control': 'no-store',
    vary: 'Origin',
  }, extra || {});
}
function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: headers(origin, { 'content-type': 'application/json' }),
  });
}
function blankAgg() {
  return { n: 0, pointsHist: {}, qCorrect: new Array(Q_COUNT).fill(0) };
}

function puzzleNumberFor(ms) {
  const d = new Date(ms);
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.floor((day - LAUNCH_UTC) / 86400000) + 1;
}

function isInt(v, min, max) {
  return Number.isInteger(v) && v >= min && v <= max;
}

// Crude per-IP limiter. KV counters can race, which only makes the limit fuzzy.
async function rateLimited(env, request, minute) {
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  const key = `rl:${ip}:${minute}`;
  const current = parseInt(await env.STATS.get(key), 10) || 0;
  if (current >= RATE_LIMIT) return true;
  await env.STATS.put(key, String(current + 1), { expirationTtl: RATE_WINDOW_SEC * 2 });
  return false;
}

// ---------------------------------------------------------------- accounts
//
// Email sign-in, no passwords. A one-time token is emailed, exchanged for a bearer
// session, and the session reads/writes a snapshot of the same JSON the backup code
// carries. Sessions travel as `Authorization: Bearer` rather than cookies: the game is
// served from github.io, and a SameSite=None cookie is blocked outright by Safari.
//
// Requires the DB binding plus RESEND_KEY / MAIL_FROM / SITE_URL. If DB is missing the
// whole group answers 503 not_configured and the client hides the sign-in entry.

const TOKEN_TTL_MS = 15 * 60 * 1000;
const SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_PAYLOAD_CHARS = 24000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const AUTH_IP_LIMIT = 12;      // magic links requested per IP per hour
const AUTH_EMAIL_LIMIT = 5;    // magic links per address per hour

function b64url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function randomToken() {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return b64url(b);
}
async function sha256hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function normEmail(v) { return String(v || '').trim().toLowerCase(); }
function dbReady(env) { return !!(env && env.DB && typeof env.DB.prepare === 'function'); }
function siteUrl(env) {
  const u = (env && env.SITE_URL) || 'https://yaronbada.github.io/knowit/';
  return u.endsWith('/') ? u : u + '/';
}
function workerOrigin(request) { return new URL(request.url).origin; }

function bearer(request) {
  const h = request.headers.get('authorization') || '';
  const m = /^Bearer\s+([A-Za-z0-9_-]{20,200})$/.exec(h.trim());
  return m ? m[1] : null;
}
async function sessionUser(env, request) {
  const raw = bearer(request);
  if (!raw) return null;
  const hash = await sha256hex(raw);
  const row = await env.DB.prepare(
    'SELECT s.token_hash, s.expires_at, u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?'
  ).bind(hash).first();
  if (!row) return null;
  if (Number(row.expires_at) < Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(hash).run();
    return null;
  }
  return { userId: row.id, email: row.email, tokenHash: hash };
}
async function hitLimit(env, key, max) {
  const k = 'rl:' + key + ':' + Math.floor(Date.now() / 3600000);
  const n = parseInt((await env.STATS.get(k)) || '0', 10) || 0;
  if (n >= max) return true;
  await env.STATS.put(k, String(n + 1), { expirationTtl: 3600 });
  return false;
}

// The snapshot is the backup payload: { v:1, stats:{…}, result: today|null }.
function payloadProblem(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return 'payload must be an object';
  if (obj.v !== 1) return 'unsupported payload version';
  const st = obj.stats;
  if (!st || typeof st !== 'object' || Array.isArray(st)) return 'payload.stats missing';
  const nums = ['played', 'streak', 'maxStreak', 'totalCorrect', 'totalAnswered', 'bestEndless', 'betsUsed', 'betsHit', 'freezes'];
  for (const k of nums) {
    if (st[k] !== undefined && (typeof st[k] !== 'number' || !isFinite(st[k]))) return 'payload.stats.' + k + ' is not a number';
  }
  if (st.categories !== undefined && (typeof st.categories !== 'object' || Array.isArray(st.categories))) return 'payload.stats.categories malformed';
  if (obj.result !== null && obj.result !== undefined) {
    if (typeof obj.result !== 'object' || !Array.isArray(obj.result.answers)) return 'payload.result malformed';
  }
  return null;
}

async function sendMagicLink(env, to, link) {
  if (!env.RESEND_KEY) return false;
  const from = env.MAIL_FROM || 'Smug <login@fadeagain.com>';
  const text = 'Tap to sign in to Smug:\n\n' + link + '\n\nThis link works once, for 15 minutes. If it was not you, ignore this email — nothing happens.';
  const html = '<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:16px;line-height:1.5;color:#140F12">'
    + '<p style="margin:0 0 16px">Tap to sign in to Smug:</p>'
    + '<p style="margin:0 0 16px"><a href="' + link + '" style="display:inline-block;padding:14px 20px;border-radius:12px;background:#F454B0;color:#140F12;font-weight:700;text-decoration:none">Sign in</a></p>'
    + '<p style="margin:0;font-size:14px;color:#5b5560">This link works once, for 15 minutes. If it was not you, ignore this email — nothing happens.</p></div>';
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + env.RESEND_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject: 'Your Smug sign-in link', text, html }),
    });
    return res.ok;
  } catch (e) {
    return false;
  }
}

async function handleAuth(request, env, url, origin) {
  if (!dbReady(env)) return json({ error: 'not_configured' }, 503, origin);
  const now = Date.now();

  if (request.method === 'GET' && url.pathname === '/auth/health') {
    return json({ ok: true, mail: !!env.RESEND_KEY, site: siteUrl(env) }, 200, origin);
  }

  // 1. Ask for a link
  if (request.method === 'POST' && url.pathname === '/auth/request') {
    let body;
    try { body = await request.json(); } catch (e) { return json({ error: 'bad_json' }, 400, origin); }
    const email = normEmail(body && body.email);
    if (!EMAIL_RE.test(email) || email.length > 200) return json({ error: 'bad_email' }, 400, origin);
    if (!env.STATS) return json({ error: 'not_configured' }, 503, origin);
    if (await hitLimit(env, 'ip:' + (request.headers.get('cf-connecting-ip') || 'x'), AUTH_IP_LIMIT)) {
      return json({ error: 'rate_limited' }, 429, origin);
    }
    if (await hitLimit(env, 'em:' + email, AUTH_EMAIL_LIMIT)) {
      return json({ error: 'rate_limited' }, 429, origin);
    }
    const raw = randomToken();
    const hash = await sha256hex(raw);
    // Drop dead tokens every time a link is asked for: unverified addresses never reach the
    // cleanup that runs on verify, so this is the only place that keeps the table bounded.
    await env.DB.prepare('DELETE FROM login_tokens WHERE expires_at < ?').bind(now - 3600000).run();
    await env.DB.prepare('INSERT INTO login_tokens (token_hash, email, expires_at, used_at) VALUES (?, ?, ?, NULL)')
      .bind(hash, email, now + TOKEN_TTL_MS).run();
    const link = workerOrigin(request) + '/auth/verify?t=' + raw;
    const sent = await sendMagicLink(env, email, link);
    if (!sent) return json({ error: 'mail_failed' }, 502, origin);
    return json({ ok: true }, 200, origin);
  }

  // 2. The link itself. Always ends at the game, with a session or a reason.
  if (request.method === 'GET' && url.pathname === '/auth/verify') {
    const raw = String(url.searchParams.get('t') || '');
    const dest = siteUrl(env);
    if (!/^[A-Za-z0-9_-]{20,200}$/.test(raw)) return Response.redirect(dest + '?auth_error=bad', 302);
    const hash = await sha256hex(raw);
    const row = await env.DB.prepare('SELECT email, expires_at, used_at FROM login_tokens WHERE token_hash = ?').bind(hash).first();
    if (!row || row.used_at || Number(row.expires_at) < now) return Response.redirect(dest + '?auth_error=expired', 302);
    await env.DB.prepare('UPDATE login_tokens SET used_at = ? WHERE token_hash = ?').bind(now, hash).run();

    const email = row.email;
    let user = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
    if (!user) {
      const id = crypto.randomUUID();
      await env.DB.prepare('INSERT INTO users (id, email, created_at, last_seen) VALUES (?, ?, ?, ?)')
        .bind(id, email, now, now).run();
      user = { id };
    } else {
      await env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(now, user.id).run();
    }
    const session = randomToken();
    await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind(await sha256hex(session), user.id, now, now + SESSION_TTL_MS).run();
    // Opportunistic housekeeping so the tables cannot grow without bound.
    await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now).run();
    await env.DB.prepare('DELETE FROM login_tokens WHERE expires_at < ?').bind(now - 86400000).run();
    return Response.redirect(dest + '?auth=' + session, 302);
  }

  // 3. Everything below needs a session
  const who = await sessionUser(env, request);
  if (!who) return json({ error: 'unauthorized' }, 401, origin);

  if (request.method === 'GET' && url.pathname === '/auth/me') {
    const snap = await env.DB.prepare('SELECT payload, updated_at FROM snapshots WHERE user_id = ?').bind(who.userId).first();
    let payload = null;
    if (snap && snap.payload) { try { payload = JSON.parse(snap.payload); } catch (e) { payload = null; } }
    return json({ ok: true, email: who.email, payload, updatedAt: snap ? Number(snap.updated_at) : null }, 200, origin);
  }

  if (request.method === 'POST' && url.pathname === '/auth/sync') {
    let body;
    try { body = await request.json(); } catch (e) { return json({ error: 'bad_json' }, 400, origin); }
    const payload = body && body.payload;
    const problem = payloadProblem(payload);
    if (problem) return json({ error: 'bad_payload', detail: problem }, 400, origin);
    const text = JSON.stringify(payload);
    if (text.length > MAX_PAYLOAD_CHARS) return json({ error: 'payload_too_large' }, 413, origin);
    await env.DB.prepare(
      'INSERT INTO snapshots (user_id, payload, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at'
    ).bind(who.userId, text, now).run();
    await env.DB.prepare('UPDATE users SET last_seen = ? WHERE id = ?').bind(now, who.userId).run();
    return json({ ok: true, updatedAt: now }, 200, origin);
  }

  if (request.method === 'POST' && url.pathname === '/auth/signout') {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(who.tokenHash).run();
    return json({ ok: true }, 200, origin);
  }

  if (request.method === 'POST' && url.pathname === '/auth/delete') {
    await env.DB.prepare('DELETE FROM snapshots WHERE user_id = ?').bind(who.userId).run();
    await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(who.userId).run();
    await env.DB.prepare('DELETE FROM login_tokens WHERE email = ?').bind(who.email).run();
    await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(who.userId).run();
    return json({ ok: true }, 200, origin);
  }

  return json({ error: 'not_found' }, 404, origin);
}

// ---------------------------------------------------------------- Funnel events
//
//   POST /event                    { name, props?, playerId }  → { ok: true }
//   GET  /stats/events?days=7[&…]                              → { days: { YYYY-MM-DD: { n, players, e } } }
//
// First-party, cookieless product analytics: how many people land, start, finish, share and
// come back. One JSON blob per UTC day under `ev:{date}` and one short-lived
// `pv:{date}:{pid}` key per player per day so a day can report a unique-player count.
// No IPs, no answers, no names, nothing that identifies a person.
//
// The event names and their dimensions are fixed here, and every dimension value is bucketed
// server-side, so a crafted POST can neither grow the blob nor invent a field.

const EVENTS = {
  landing_view:     { source: 'label', is_duel: 'bool', returning: 'bool' },
  daily_start:      { resumed: 'bool', is_duel: 'bool' },
  daily_complete:   { correct: 'int10', bets_used: 'int10', streak: 'bucket' },
  endless_start:    {},
  endless_complete: { run: 'bucket' },
  share_tap:        { type: 'label', method: 'label' },
  brainprint_open:  {},
  duel_accept:      {},
  duel_result:      { outcome: 'label' },
  question_abandon: { q_index: 'int10' },
};
const DIM_MAX_KEYS = 16;          // distinct values kept per dimension; the rest fold into "other"
const EVENT_BODY_MAX = 1024;      // characters of JSON accepted for one event
const EVENT_DAY_MAX = 250000;     // events per UTC day before writes stop (blob size guard)
const PLAYER_TTL_SEC = 60 * 24 * 60 * 60;
const STATS_DAYS_MAX = 31;
const STATS_PAGE_GUARD = 20;      // 20 × 1000 players per day is the ceiling for the unique count

function utcDayString(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}
function labelValue(value) {
  const s = String(value == null ? '' : value).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 16);
  return s || 'other';
}
function dimValue(kind, value) {
  if (kind === 'bool') return (value === true || value === 'true' || value === 'y' || value === 1) ? 'y' : 'n';
  if (kind === 'int10') {
    const n = Math.trunc(Number(value));
    return Number.isFinite(n) ? String(Math.max(0, Math.min(10, n))) : 'x';
  }
  if (kind === 'bucket') {
    const n = Math.max(0, Math.trunc(Number(value)) || 0);
    return n === 0 ? '0' : n <= 2 ? '1-2' : n <= 5 ? '3-5' : n <= 9 ? '6-9' : n <= 19 ? '10-19' : n <= 49 ? '20-49' : '50+';
  }
  return labelValue(value);
}

async function handleEvent(request, env, origin) {
  const text = await request.text();
  if (text.length > EVENT_BODY_MAX) return json({ error: 'too_large' }, 413, origin);
  let body;
  try { body = JSON.parse(text); } catch (e) { return json({ error: 'bad_json' }, 400, origin); }
  if (!body || typeof body !== 'object') return json({ error: 'bad_body' }, 400, origin);
  const name = String(body.name || '');
  if (!Object.prototype.hasOwnProperty.call(EVENTS, name)) return json({ error: 'bad_event' }, 400, origin);
  const dims = EVENTS[name];
  const pid = (typeof body.playerId === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(body.playerId)) ? body.playerId : '';

  const now = Date.now();
  const day = utcDayString(now);
  const key = 'ev:' + day;
  const blob = (await env.STATS.get(key, 'json')) || { n: 0, e: {} };
  if (!blob.e || typeof blob.e !== 'object') blob.e = {};
  if ((blob.n || 0) >= EVENT_DAY_MAX) return json({ ok: true, capped: true }, 200, origin);
  blob.n = (blob.n || 0) + 1;

  const ev = blob.e[name] || (blob.e[name] = { n: 0, d: {} });
  ev.n = (ev.n || 0) + 1;
  if (!ev.d || typeof ev.d !== 'object') ev.d = {};
  const props = (body.props && typeof body.props === 'object') ? body.props : {};
  for (const field of Object.keys(dims)) {
    if (!Object.prototype.hasOwnProperty.call(props, field)) continue;
    const val = dimValue(dims[field], props[field]);
    const bucket = ev.d[field] || (ev.d[field] = {});
    if (Object.prototype.hasOwnProperty.call(bucket, val)) bucket[val]++;
    else if (Object.keys(bucket).length < DIM_MAX_KEYS) bucket[val] = 1;
    else bucket.other = (bucket.other || 0) + 1;
  }

  await env.STATS.put(key, JSON.stringify(blob));
  if (pid) await env.STATS.put('pv:' + day + ':' + pid, '1', { expirationTtl: PLAYER_TTL_SEC });
  return json({ ok: true }, 200, origin);
}

async function handleEventStats(url, env, origin) {
  const asked = parseInt(url.searchParams.get('days') || '', 10);
  const days = isInt(asked, 1, STATS_DAYS_MAX) ? asked : 7;
  const end = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
  const out = {};
  for (let i = days - 1; i >= 0; i--) {
    const day = utcDayString(end - i * 86400000);
    const blob = (await env.STATS.get('ev:' + day, 'json')) || { n: 0, e: {} };
    let players = 0;
    let cursor;
    let pages = 0;
    do {
      const page = await env.STATS.list({ prefix: 'pv:' + day + ':', limit: 1000, cursor });
      players += (page.keys || []).length;
      cursor = page.cursor;
      pages++;
    } while (cursor && pages < STATS_PAGE_GUARD);
    out[day] = { n: blob.n || 0, players, e: blob.e || {} };
  }
  return json({ days: out }, 200, origin);
}

export default {
  
  async fetch(request, env) {
    const rawOrigin = request.headers.get('origin') || '';
    const origin = originSet(env).has(rawOrigin) ? rawOrigin : 'https://yaronbada.github.io';
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: headers(origin) });
    }

    // Accounts live in their own group: they need D1, not the stats KV, so they are routed
    // before the STATS binding guard below.
    if (url.pathname.startsWith('/auth/')) {
      return handleAuth(request, env, url, origin);
    }

    // Web Push needs the STATS KV only; it must also be reachable before the binding guard so
    // /push/health can answer "not configured" instead of a 500.
    if (url.pathname.startsWith('/push/')) {
      return handlePush(request, env, url, origin, json);
    }

    // Config drift guard: a deploy whose wrangler.toml still carries the placeholder id, or a
    // binding dropped by hand, would throw on the first KV call and answer an opaque CF 500.
    // Fail loudly-but-cleanly instead; the client already ignores any non-ok response.
    if (!env || !env.STATS || typeof env.STATS.get !== 'function') {
      return json({ error: 'not_configured' }, 503, origin);
    }

    const minute = Math.floor(Date.now() / 60000);
    if (await rateLimited(env, request, minute)) {
      return json({ error: 'rate_limited' }, 429, origin);
    }

    // Funnel counters: one POST per client event, one GET for the daily roll-up.
    if (request.method === 'POST' && url.pathname === '/event') {
      return handleEvent(request, env, origin);
    }
    if (request.method === 'GET' && url.pathname === '/stats/events') {
      return handleEventStats(url, env, origin);
    }

    if (request.method === 'POST' && url.pathname === '/submit') {
      let body;
      try { body = await request.json(); } catch (e) { return json({ error: 'bad_json' }, 400, origin); }
      if (!body || typeof body !== 'object') return json({ error: 'bad_body' }, 400, origin);

      const { puzzle, points, correctByPos, seconds, playerId } = body;
      const today = puzzleNumberFor(Date.now());
      if (!isInt(puzzle, today - 1, today)) return json({ error: 'bad_puzzle' }, 400, origin);
      if (!isInt(points, MIN_POINTS, MAX_POINTS)) return json({ error: 'bad_points' }, 400, origin);
      if (!Array.isArray(correctByPos) || correctByPos.length !== Q_COUNT) return json({ error: 'bad_positions' }, 400, origin);
      if (!correctByPos.every(v => typeof v === 'boolean')) return json({ error: 'bad_positions' }, 400, origin);
      if (typeof playerId !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(playerId)) return json({ error: 'bad_player' }, 400, origin);
      if (seconds !== undefined && (typeof seconds !== 'number' || !isFinite(seconds) || seconds < 0 || seconds > 86400)) {
        return json({ error: 'bad_seconds' }, 400, origin);
      }

      const seenKey = `p:${puzzle}:${playerId}`;
      if (await env.STATS.get(seenKey)) {
        const agg = (await env.STATS.get(`agg:${puzzle}`, 'json')) || blankAgg();
        return json({ ok: true, duplicate: true, n: agg.n || 0 }, 200, origin);
      }

      const agg = (await env.STATS.get(`agg:${puzzle}`, 'json')) || blankAgg();
      agg.n = (agg.n || 0) + 1;
      agg.pointsHist = agg.pointsHist || {};
      agg.pointsHist[String(points)] = (agg.pointsHist[String(points)] || 0) + 1;
      if (!Array.isArray(agg.qCorrect) || agg.qCorrect.length !== Q_COUNT) agg.qCorrect = new Array(Q_COUNT).fill(0);
      for (let i = 0; i < Q_COUNT; i++) if (correctByPos[i]) agg.qCorrect[i]++;

      await env.STATS.put(`agg:${puzzle}`, JSON.stringify(agg));
      await env.STATS.put(seenKey, '1', { expirationTtl: DEDUPE_TTL_SEC });
      return json({ ok: true, n: agg.n }, 200, origin);
    }

    if (request.method === 'GET' && url.pathname === '/agg') {
      const puzzle = parseInt(url.searchParams.get('puzzle'), 10);
      if (!Number.isInteger(puzzle) || puzzle < 1) return json({ error: 'bad_puzzle' }, 400, origin);

      const agg = (await env.STATS.get(`agg:${puzzle}`, 'json')) || blankAgg();
      const n = agg.n || 0;
      const qRate = new Array(Q_COUNT).fill(0).map((_, i) => (n > 0 ? (agg.qCorrect[i] || 0) / n : 0));

      const out = { n, qRate };
      const pointsParam = url.searchParams.get('points');
      if (pointsParam !== null) {
        const points = parseInt(pointsParam, 10);
        if (!isInt(points, MIN_POINTS, MAX_POINTS)) return json({ error: 'bad_points' }, 400, origin);
        // Share of players with strictly fewer points, plus half of those tied with you
        let less = 0, equal = 0;
        for (const key of Object.keys(agg.pointsHist || {})) {
          const value = parseInt(key, 10);
          const count = agg.pointsHist[key] || 0;
          if (value < points) less += count;
          else if (value === points) equal += count;
        }
        out.percentileFor = n > 0 ? Math.round(((less + equal / 2) / n) * 1000) / 10 : null;
      }
      return json(out, 200, origin);
    }

    return json({ error: 'not_found' }, 404, origin);
  },

  // Cron: every 15 minutes, see pushScheduled().
  async scheduled(event, env, ctx) {
    ctx.waitUntil(pushScheduled(env));
  },
};

// ---------------------------------------------------------------- Web Push
//
// Three requests and one cron:
//   POST /push/subscribe    { subscription, tz, streak, lastDate }
//   POST /push/sync         { endpoint, streak, lastDate }
//   POST /push/unsubscribe  { endpoint }
//   GET  /push/health       → { ok, configured }
//   scheduled()             → at 08:00 local: "today's set is ready" (if not played)
//                             at 19:00 local: "your streak ends tonight" (if streak alive, not played)
//
// Encryption is RFC 8291 (aes128gcm) with VAPID, done with WebCrypto so the worker stays a single
// file with no dependencies. Secrets: VAPID_PUBLIC, VAPID_PRIVATE (base64url, P-256),
// VAPID_SUBJECT (mailto:).

const PUSH_PREFIX = 'push:sub:';
const PUSH_SENT_PREFIX = 'push:sent:';
const PUSH_DAILY_HOUR = 8;
const PUSH_STREAK_HOUR = 19;

function b64uToBytes(s) {
  const b = String(s).replace(/-/g, '+').replace(/_/g, '/');
  const pad = b.length % 4 ? '='.repeat(4 - (b.length % 4)) : '';
  const bin = atob(b + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToB64u(bytes) {
  let bin = '';
  const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function concatBytes(...parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  parts.forEach(p => { out.set(p, at); at += p.length; });
  return out;
}
async function hkdf(salt, ikm, info, len) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, len * 8);
  return new Uint8Array(bits);
}
async function sha256hexBytes(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function pushConfigured(env) {
  return !!(env && env.VAPID_PUBLIC && env.VAPID_PRIVATE && env.STATS);
}

// VAPID JWT: ES256 over {aud, exp, sub}, signed with the private half of the key pair.
async function vapidToken(env, endpoint) {
  const pub = b64uToBytes(env.VAPID_PUBLIC);
  const jwk = {
    kty: 'EC', crv: 'P-256',
    x: bytesToB64u(pub.slice(1, 33)),
    y: bytesToB64u(pub.slice(33, 65)),
    d: bytesToB64u(b64uToBytes(env.VAPID_PRIVATE)),
  };
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const header = bytesToB64u(new TextEncoder().encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = bytesToB64u(new TextEncoder().encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: env.VAPID_SUBJECT || 'mailto:login@fadeagain.com',
  })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key,
    new TextEncoder().encode(header + '.' + claims)));
  return header + '.' + claims + '.' + bytesToB64u(sig);
}

// RFC 8291 aes128gcm single record.
async function encryptPush(subscription, payloadText) {
  const uaPub = b64uToBytes(subscription.keys.p256dh);      // 65 bytes, uncompressed
  const authSecret = b64uToBytes(subscription.keys.auth);   // 16 bytes
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const ephPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));

  const authInfo = concatBytes(new TextEncoder().encode('WebPush: info\0'), uaPub, ephPub);
  const ikm = await hkdf(authSecret, shared, authInfo, 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, new TextEncoder().encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, new TextEncoder().encode('Content-Encoding: nonce\0'), 12);

  const plaintext = concatBytes(new TextEncoder().encode(payloadText), new Uint8Array([2]));
  const header = concatBytes(
    salt,
    new Uint8Array([0, 0, 16, 0]),   // record size 4096
    new Uint8Array([ephPub.length]),
    ephPub,
  );
  const aes = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: header, tagLength: 128 }, aes, plaintext));
  return concatBytes(header, cipher);
}

async function sendPush(env, sub, message) {
  if (!pushConfigured(env)) return { ok: false, status: 0 };
  const body = await encryptPush(sub, JSON.stringify(message));
  const jwt = await vapidToken(env, sub.endpoint);
  try {
    const res = await fetch(sub.endpoint, {
      method: 'POST',
      headers: {
        'content-encoding': 'aes128gcm',
        'content-type': 'application/octet-stream',
        ttl: '86400',
        urgency: 'normal',
        authorization: 'vapid t=' + jwt + ', k=' + env.VAPID_PUBLIC,
      },
      body,
    });
    return { ok: res.ok, status: res.status };
  } catch (e) {
    return { ok: false, status: 0 };
  }
}

function localParts(record, nowMs) {
  const tz = Number(record.tz) || 0;                     // minutes east of UTC
  const local = new Date(nowMs + tz * 60000);
  return {
    hour: local.getUTCHours(),
    date: local.toISOString().slice(0, 10),
    yesterday: new Date(nowMs + tz * 60000 - 86400000).toISOString().slice(0, 10),
  };
}

async function pushRecord(env, endpoint) {
  const key = PUSH_PREFIX + await sha256hexBytes(endpoint);
  const raw = await env.STATS.get(key, 'json');
  return raw ? { key, record: raw } : { key, record: null };
}

async function handlePush(request, env, url, origin, json) {
  if (request.method === 'GET' && url.pathname === '/push/health') {
    return json({ ok: pushConfigured(env), configured: pushConfigured(env) }, 200, origin);
  }
  if (!pushConfigured(env)) return json({ error: 'not_configured' }, 503, origin);

  if (request.method === 'POST' && url.pathname === '/push/subscribe') {
    let body;
    try { body = await request.json(); } catch (e) { return json({ error: 'bad_json' }, 400, origin); }
    const sub = body && body.subscription;
    if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint)) return json({ error: 'bad_subscription' }, 400, origin);
    if (!sub.keys || typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string') return json({ error: 'bad_keys' }, 400, origin);
    if (sub.keys.p256dh.length > 200 || sub.keys.auth.length > 100) return json({ error: 'bad_keys' }, 400, origin);
    const meta = {
      tz: Number.isFinite(body.tz) ? Math.max(-840, Math.min(840, Math.round(body.tz))) : 0,
      streak: Math.max(0, Math.round(Number(body.streak) || 0)),
      lastDate: typeof body.lastDate === 'string' && body.lastDate.length === 10 ? body.lastDate : '',
      sentDailyDate: '',
      sentStreakDate: '',
    };
    const value = { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }, created: Date.now() };
    // The subscription lives in the value; everything the cron needs to decide lives in metadata,
    // so one list() (1 subrequest per 1,000 keys) replaces a get() per subscriber.
    await env.STATS.put(PUSH_PREFIX + await sha256hexBytes(sub.endpoint), JSON.stringify(value), { metadata: meta });
    return json({ ok: true }, 200, origin);
  }

  if (request.method === 'POST' && url.pathname === '/push/sync') {
    let body;
    try { body = await request.json(); } catch (e) { return json({ error: 'bad_json' }, 400, origin); }
    if (!body || typeof body.endpoint !== 'string') return json({ error: 'bad_endpoint' }, 400, origin);
    const key = PUSH_PREFIX + await sha256hexBytes(body.endpoint);
    const got = await env.STATS.getWithMetadata(key, 'json');
    if (!got || !got.value) return json({ ok: true, stored: false }, 200, origin);
    const meta = Object.assign({}, got.metadata || {});
    meta.streak = Math.max(0, Math.round(Number(body.streak) || 0));
    if (typeof body.lastDate === 'string' && body.lastDate.length === 10) meta.lastDate = body.lastDate;
    if (Number.isFinite(body.tz)) meta.tz = Math.max(-840, Math.min(840, Math.round(body.tz)));
    if (!meta.sentDailyDate) meta.sentDailyDate = '';
    if (!meta.sentStreakDate) meta.sentStreakDate = '';
    await env.STATS.put(key, JSON.stringify(got.value), { metadata: meta });
    return json({ ok: true, stored: true }, 200, origin);
  }

  // Lets the client check that its device is actually registered (a switch that says on while the
  // server has no record is worse than no switch at all).
  if (request.method === 'POST' && url.pathname === '/push/status') {
    let body;
    try { body = await request.json(); } catch (e) { return json({ error: 'bad_json' }, 400, origin); }
    if (!body || typeof body.endpoint !== 'string') return json({ error: 'bad_endpoint' }, 400, origin);
    const key = PUSH_PREFIX + await sha256hexBytes(body.endpoint);
    const got = await env.STATS.getWithMetadata(key, 'json');
    if (!got || !got.value) return json({ stored: false }, 200, origin);
    const m = got.metadata || {};
    return json({ stored: true, tz: m.tz, streak: m.streak, lastDate: m.lastDate, sentDailyDate: m.sentDailyDate, sentStreakDate: m.sentStreakDate }, 200, origin);
  }

  if (request.method === 'POST' && url.pathname === '/push/unsubscribe') {
    let body;
    try { body = await request.json(); } catch (e) { return json({ error: 'bad_json' }, 400, origin); }
    if (!body || typeof body.endpoint !== 'string') return json({ error: 'bad_endpoint' }, 400, origin);
    await env.STATS.delete(PUSH_PREFIX + await sha256hexBytes(body.endpoint));
    return json({ ok: true }, 200, origin);
  }

  return json({ error: 'not_found' }, 404, origin);
}

// Cron entry point. Every 15 minutes:
//   - list() returns up to 1,000 keys per call WITH their metadata, so the decision costs one
//     subrequest per 1,000 subscribers instead of one get() each (the free plan allows 50);
//   - only subscribers whose local hour is 08 or 19 are candidates, and each kind fires at most
//     once per local date, so repeated ticks and DST hour-shifts cannot double-send;
//   - sends are capped per tick, so a large list simply finishes on the next tick of the same hour.
const MAX_SENDS_PER_TICK = 12;

async function pushScheduled(env) {
  if (!pushConfigured(env)) return { sent: 0, skipped: 'not_configured' };
  const now = Date.now();
  const utcToday = new Date(now).toISOString().slice(0, 10);
  const utcYesterday = new Date(now - 86400000).toISOString().slice(0, 10);
  let cursor, scanned = 0, sent = 0, pruned = 0, deferred = false;

  do {
    const page = await env.STATS.list({ prefix: PUSH_PREFIX, limit: 1000, cursor });
    cursor = page.cursor;
    for (const entry of page.keys || []) {
      scanned++;
      const meta = entry.metadata || {};
      const { hour, date, yesterday } = localParts({ tz: meta.tz }, now);
      const playedToday = meta.lastDate === date || meta.lastDate === utcToday;
      const playedYesterday = meta.lastDate === yesterday || meta.lastDate === utcYesterday;

      let kind = null, message = null;
      if (hour === PUSH_DAILY_HOUR && !playedToday && meta.sentDailyDate !== date) {
        kind = 'daily';
        message = { title: 'Smug: today\u2019s set is ready', body: 'Ten questions, same set for everyone.', tag: 'smug-daily', url: './' };
      } else if (hour === PUSH_STREAK_HOUR && !playedToday && Number(meta.streak) > 0 && playedYesterday && meta.sentStreakDate !== date) {
        kind = 'streak';
        const n = Number(meta.streak);
        message = { title: `Smug: your ${n}-day streak ends tonight`, body: 'One set keeps it alive.', tag: 'smug-streak', url: './' };
      }
      if (!kind) continue;
      if (sent >= MAX_SENDS_PER_TICK) { deferred = true; break; }

      const got = await env.STATS.getWithMetadata(entry.name, 'json');
      if (!got || !got.value || !got.value.endpoint) continue;
      const result = await sendPush(env, got.value, message);
      if (result.ok) {
        const next = Object.assign({}, got.metadata || meta);
        if (kind === 'daily') next.sentDailyDate = date; else next.sentStreakDate = date;
        await env.STATS.put(entry.name, JSON.stringify(got.value), { metadata: next });
        sent++;
      } else if (result.status === 404 || result.status === 410) {
        await env.STATS.delete(entry.name);   // endpoint is gone for good
        pruned++;
      }
    }
    if (deferred) break;
  } while (cursor);

  return { sent, pruned, scanned, deferred };
}
