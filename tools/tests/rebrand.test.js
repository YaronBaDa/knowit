// Rebrand regression harness: old-device compatibility, legacy duel links, old backup codes,
// the SMUG share head, and document/manifest identity.
//
//   python3 -m http.server 8799 --bind 127.0.0.1 &
//   node tools/tests/rebrand.test.js
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const ORIGIN = 'http://127.0.0.1:8799';
const OLD_BACKUP_CODE = 'eyJ2IjoxLCJzdGF0cyI6eyJwbGF5ZWQiOjQyLCJzdHJlYWsiOjksIm1heFN0cmVhayI6MTIsInRvdGFsQ29ycmVjdCI6MzEwLCJ0b3RhbEFuc3dlcmVkIjo0MjAsImJlc3RFbmRsZXNzIjoyNiwibGFzdERhdGUiOiIyMDI2LTEyLTE3IiwiY29tcGxldGVkRGFpbHkiOiIyMDI2LTEyLTE3IiwibGFzdFJhdGluZyI6MTM1LCJsYXN0Q29ycmVjdCI6OCwibGFzdFRvdGFsIjoxMCwibGFzdFB1enpsZSI6MzAsImJldHNVc2VkIjoyNywiYmV0c0hpdCI6MTYsImZyZWV6ZXMiOjEsImZyZWV6ZVVzZWRPbiI6W10sImNhdGVnb3JpZXMiOnsiU2NpZW5jZSAmIE5hdHVyZSI6eyJhbnN3ZXJlZCI6MTIsImNvcnJlY3QiOjgsImJldHNXb24iOjIsImJldHNMb3N0IjoxfX0sInNldHRpbmdzIjp7InRpbWVyRW5hYmxlZCI6ZmFsc2UsInNvdW5kRW5hYmxlZCI6dHJ1ZX19LCJyZXN1bHQiOm51bGx9';

function todayUTC(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

async function newPage(b, { storage = null, url = '/index.html' } = {}) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/knowit-stats.ybachmandagan.workers.dev/**', route => {
    const u = new URL(route.request().url());
    if (u.pathname === '/push/health') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":false}' });
    if (u.pathname === '/auth/health') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"mail":false}' });
    if (u.pathname === '/agg') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"n":0,"qRate":[]}' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  });
  if (storage) {
    await p.addInitScript(entries => {
      localStorage.clear();
      Object.entries(entries).forEach(([k, v]) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)));
    }, storage);
  }
  await p.goto(ORIGIN + url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  return { p, errs };
}

(async () => {
  const b = await chromium.launch();

  // 1. Pre-seeded old knowit_* keys load with streak, stats and today's result intact
  {
    const today = todayUTC();
    const dayNum = Math.floor((Date.UTC(...today.split('-').map((n, i) => i === 1 ? Number(n) - 1 : Number(n))) - Date.UTC(2026, 10, 18)) / 86400000) + 1;
    const answers = Array.from({ length: 10 }, (_, i) => ({ id: 'q' + i, category: 'History', picked: i < 8 ? 0 : 1, correct: i < 8, time: 5000, bet: false, points: i < 8 ? 5 : -5 }));
    const stats = {
      played: 42, streak: 9, maxStreak: 12, totalCorrect: 310, totalAnswered: 420,
      bestEndless: 26, lastDate: today, completedDaily: today, lastRating: 135,
      lastCorrect: 8, lastTotal: 10, lastPuzzle: dayNum,
      betsUsed: 27, betsHit: 16, freezes: 1, freezeUsedOn: [],
      categories: { 'Science & Nature': { answered: 12, correct: 8, betsWon: 2, betsLost: 1 } },
      settings: { timerEnabled: true, soundEnabled: true },
    };
    const result = { date: today, puzzle: dayNum, durationSec: 120, untimed: false, answers };
    const { p, errs } = await newPage(b, {
      storage: { knowit_stats_v3: JSON.stringify(stats), knowit_result_v1: JSON.stringify(result), knowit_a2hs_dismissed: '1' },
    });
    const out = await p.evaluate(() => ({
      streak: stats.streak,
      played: stats.played,
      totalAnswered: stats.totalAnswered,
      bestEndless: stats.bestEndless,
      completed: stats.completedDaily,
      result: loadResult() && loadResult().puzzle,
      statsKey: !!localStorage.getItem('knowit_stats_v3'),
      resultKey: !!localStorage.getItem('knowit_result_v1'),
      landingStreak: (document.getElementById('landing-streak-text') || {}).textContent || '',
    }));
    assert.equal(out.streak, 9, 'streak survives from knowit_stats_v3');
    assert.equal(out.played, 42);
    assert.equal(out.totalAnswered, 420);
    assert.equal(out.bestEndless, 26);
    assert.equal(out.completed, today);
    assert.equal(out.result, dayNum, "today's result survives from knowit_result_v1");
    assert.equal(out.statsKey, true, 'legacy stats key still used');
    assert.equal(out.resultKey, true, 'legacy result key still used');
    assert.deepEqual(errs, [], 'no page errors: ' + JSON.stringify(errs));
    console.log('old keys:', JSON.stringify(out));
    await p.context().close();
  }

  // 2. Old-format ?d=<puzzle>&vs=<rating>_<seconds> link opens the duel modal and plays
  {
    const today = todayUTC();
    const dayNum = Math.floor((Date.UTC(...today.split('-').map((n, i) => i === 1 ? Number(n) - 1 : Number(n))) - Date.UTC(2026, 10, 18)) / 86400000) + 1;
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('**/knowit-stats.ybachmandagan.workers.dev/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":false}' }));
    await p.goto(`${ORIGIN}/index.html?d=${dayNum}&vs=125_76.4_Alex`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(700);
    const modal = await p.evaluate(() => ({
      visible: getComputedStyle(document.getElementById('duel-modal')).display !== 'none',
      text: document.getElementById('duel-modal').innerText.replace(/\s+/g, ' ').slice(0, 160),
      parsed: parseDuelParam(),
    }));
    assert.equal(modal.visible, true, 'duel modal opens from old-format link');
    assert.equal(modal.parsed.score, 125);
    assert.equal(modal.parsed.name, 'Alex');
    assert.equal(modal.parsed.puzzle, dayNum);
    await p.locator('#duel-accept').click();
    await p.waitForTimeout(700);
    const playing = await p.evaluate(() => ({
      active: document.querySelector('.screen.active').id,
      q: document.getElementById('q-text').textContent.length > 0,
    }));
    assert.equal(playing.active, 'screen-playing', 'accepting the duel starts the daily set');
    assert.equal(playing.q, true, 'question rendered');
    assert.deepEqual(errs, []);
    console.log('legacy duel:', JSON.stringify({ modal: modal.text.slice(0, 60), ...playing }));
    await p.context().close();
  }

  // 3. An old backup code restores correctly
  {
    const { p, errs } = await newPage(b);
    const out = await p.evaluate(async code => {
      const obj = parseBackupCode(code);
      mergeBackup(obj);
      saveStats();
      return {
        parsed: { v: obj.v, streak: obj.stats.streak, played: obj.stats.played },
        stats: { streak: stats.streak, played: stats.played, totalAnswered: stats.totalAnswered, bestEndless: stats.bestEndless, betsHit: stats.betsHit, freezes: stats.freezes },
        cat: stats.categories['Science & Nature'],
        timer: timerEnabled(),
      };
    }, OLD_BACKUP_CODE);
    assert.deepEqual(out.parsed, { v: 1, streak: 9, played: 42 });
    assert.equal(out.stats.streak, 9);
    assert.equal(out.stats.played, 42);
    assert.equal(out.stats.totalAnswered, 420);
    assert.equal(out.stats.bestEndless, 26);
    assert.equal(out.stats.betsHit, 16);
    assert.equal(out.stats.freezes, 1);
    assert.equal(out.cat.answered, 12);
    assert.equal(out.timer, false, 'backup settings restored');
    assert.deepEqual(errs, []);
    console.log('old backup:', JSON.stringify(out.stats));
    await p.context().close();
  }

  // 4. Share payload starts with SMUG #
  {
    const { p, errs } = await newPage(b);
    const head = await p.evaluate(() => {
      const answers = Array.from({ length: 10 }, (_, i) => ({ id: 'q' + i, correct: i < 8, bet: i === 5, category: 'History', picked: i < 8 ? 0 : 1, time: 7000, points: i < 8 ? (i === 5 ? 10 : 5) : -5 }));
      window.getDuelUrl = () => 'DUEL';
      return { full: buildDailySharePayload(answers, 29, 4).shareFull, untimed: buildDailySharePayload(answers, 29, 4, undefined, undefined, true).shareFull };
    });
    assert.ok(head.full.startsWith('SMUG #29 · 8/10 · 135'), head.full.split('\n')[0]);
    assert.ok(head.untimed.startsWith('SMUG #29 · 8/10 · 135 (untimed)'), head.untimed.split('\n')[0]);
    assert.deepEqual(errs, []);
    console.log('share head:', JSON.stringify(head.full.split('\n')[0]));
    await p.context().close();
  }

  // 5. document.title equals Smug: Daily Trivia and manifest name/short_name are correct
  {
    const { p, errs } = await newPage(b);
    const title = await p.title();
    assert.equal(title, 'Smug: Daily Trivia');
    const manifest = await p.evaluate(async () => {
      const r = await fetch('./manifest.webmanifest', { cache: 'no-store' });
      return r.json();
    });
    assert.equal(manifest.name, 'Smug: Daily Trivia');
    assert.equal(manifest.short_name, 'Smug');
    assert.equal(manifest.id, './');
    assert.equal(manifest.start_url, './');
    assert.equal(manifest.scope, './');
    assert.deepEqual(errs, []);
    console.log('title/manifest:', JSON.stringify({ title, name: manifest.name, short_name: manifest.short_name }));
    await p.context().close();
  }

  await b.close();
  console.log('\nAll rebrand assertions passed.');
})().catch(e => { console.error(e); process.exit(1); });
