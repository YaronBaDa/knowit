/**
 * KNOWIT — anonymous daily score aggregation.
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
const ALLOWED_ORIGINS = new Set([
  'https://yaronbada.github.io',
  'http://localhost:8799',
  'http://127.0.0.1:8799',
  'http://127.0.0.1:8801',
  'http://localhost:8801',
]);

function corsOrigin(origin) {
  return ALLOWED_ORIGINS.has(origin) ? origin : 'https://yaronbada.github.io';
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
  const from = env.MAIL_FROM || 'KNOWIT <login@fadeagain.com>';
  const text = 'Tap to sign in to KNOWIT:\n\n' + link + '\n\nThis link works once, for 15 minutes. If it was not you, ignore this email — nothing happens.';
  const html = '<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:16px;line-height:1.5;color:#140F12">'
    + '<p style="margin:0 0 16px">Tap to sign in to KNOWIT:</p>'
    + '<p style="margin:0 0 16px"><a href="' + link + '" style="display:inline-block;padding:14px 20px;border-radius:12px;background:#F454B0;color:#140F12;font-weight:700;text-decoration:none">Sign in</a></p>'
    + '<p style="margin:0;font-size:14px;color:#5b5560">This link works once, for 15 minutes. If it was not you, ignore this email — nothing happens.</p></div>';
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + env.RESEND_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject: 'Your KNOWIT sign-in link', text, html }),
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

export default {
  
  async fetch(request, env) {
    const origin = request.headers.get('origin') || '';
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: headers(origin) });
    }

    // Accounts live in their own group: they need D1, not the stats KV, so they are routed
    // before the STATS binding guard below.
    if (url.pathname.startsWith('/auth/')) {
      return handleAuth(request, env, url, origin);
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
};
