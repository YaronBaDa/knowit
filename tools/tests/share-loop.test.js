// Share-loop harness: the share strings, the duel-link contract, the worker points scale, and
// the screen a daily run actually lands on.
//
//   python3 -m http.server 8799 --bind 127.0.0.1 &   (from the repo root)
//   node tools/tests/share-loop.test.js
//
// Everything the worker would answer is stubbed at the route layer; the assertions run against
// the real page functions, so a drift in the builder, the parser or the finishGame redirect fails
// here instead of in someone's group chat.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const ORIGIN = 'http://127.0.0.1:8799';

async function open(b) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errs = [];
  const seen = { submit: null, agg: null };
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/knowit-stats.ybachmandagan.workers.dev/**', route => {
    const req = route.request();
    const u = new URL(req.url());
    if (u.pathname === '/submit') seen.submit = JSON.parse(req.postData() || '{}');
    if (u.pathname === '/agg') seen.agg = Object.fromEntries(u.searchParams.entries());
    if (u.pathname === '/agg') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ n: 9, percentileFor: 80, qRate: new Array(10).fill(0.5), pointsHist: {} }) });
    }
    if (u.pathname === '/event') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    if (u.pathname === '/push/health') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":false}' });
    if (u.pathname === '/auth/health') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"mail":false}' });
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"stub"}' });
  });
  await p.goto(ORIGIN + '/index.html', { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  return { p, errs, seen };
}

// A fixed daily: 8/10, one bet hit at position 6, both misses in History (so the blindspot is
// History), every question 7.64 s → 76.4 s in total, 100-anchored rating 135 ("Smug.").
const FIXTURE = `(() => {
  const mk = (correct, bet, category, time) => ({ id: 'q', correct, bet, category, picked: correct ? 0 : 1, time, points: bet ? (correct ? 10 : -10) : (correct ? 5 : -5) });
  return [
    mk(true, false, 'Science', 7640),
    mk(true, false, 'Science', 7640),
    mk(true, false, 'Nature', 7640),
    mk(false, false, 'History', 7640),
    mk(false, false, 'History', 7640),
    mk(true, true, 'Geography', 7640),
    mk(true, false, 'Science', 7640),
    mk(true, false, 'Pop Culture', 7640),
    mk(true, false, 'Arts', 7640),
    mk(true, false, 'Sports', 7640),
  ];
})()`;

const GRID = '🟩🟩🟩🟥🟥\n✅🟩🟩🟩🟩';
const SITE = 'https://yaronbada.github.io/knowit/';

(async () => {
  const b = await chromium.launch();
  const { p, errs, seen } = await open(b);

  // 1. Share payload golden strings (duel URL stubbed so the host does not matter)
  const payloads = await p.evaluate(({ fixtureSrc, site }) => {
    const answers = eval(fixtureSrc);
    window.getDuelUrl = (score, time) => `DUEL(${score},${time})`;
    const plain = buildDailySharePayload(answers, 29, 4);
    const top = buildDailySharePayload(answers, 29, 4, undefined, 12);
    const untimed = buildDailySharePayload(answers, 29, 4, undefined, undefined, true);
    return { plain, top, untimed };
  }, { fixtureSrc: FIXTURE, site: SITE });

  assert.equal(payloads.plain.shareFull, [
    'KNOWIT #29 · 8/10 · 135',
    GRID,
    'Smug. · 1m 16s · Blindspot: History',
    'Beat my 135 → DUEL(135,76.4)&s=g',
  ].join('\n'));
  assert.equal(payloads.plain.shareClean, [
    'KNOWIT #29 · 8/10 · 135',
    GRID,
    'Smug. · 1m 16s · Blindspot: History',
    `10 questions a day: ${SITE}?s=c`,
  ].join('\n'));
  assert.equal(payloads.plain.totalPoints, 135);
  const topLines = payloads.top.shareFull.split('\n');
  assert.equal(topLines[topLines.length - 2], 'Smug. · 1m 16s · Blindspot: History · Top 12% today');
  assert.equal(topLines[topLines.length - 1], 'Beat my 135 → DUEL(135,76.4)&s=g');
  assert.equal(payloads.untimed.shareFull, payloads.untimed.shareClean, 'an untimed run never carries a duel link');
  const untimedLines = payloads.untimed.shareFull.split('\n');
  assert.equal(untimedLines[0], 'KNOWIT #29 · 8/10 · 135 (untimed)');
  assert.equal(untimedLines[untimedLines.length - 2], 'Smug. · Blindspot: History');
  console.log('payload:', JSON.stringify(payloads.plain.shareFull));

  // 2. The duel-link contract: new links carry the rating, legacy ±13 links are lifted
  const parses = await p.evaluate(() => {
    const at = qs => { history.replaceState({}, '', '/index.html' + qs); return parseDuelParam(); };
    return {
      plain: at('?d=29&vs=105_76.4'),
      named: at('?d=29&vs=105_76.4_Alex'),
      legacy: at('?d=29&vs=5_12.0_Alex'),
      legacyMin: at('?d=29&vs=-13_12.0'),
      tooHigh: at('?d=29&vs=200_10'),
      notStep: at('?d=29&vs=104_10'),
      noPuzzle: at('?vs=105_76.4'),
      badTime: at('?d=29&vs=105_-1'),
    };
  });
  assert.deepEqual(parses.plain, { score: 105, time: 76.4, name: 'Challenger', puzzle: 29 });
  assert.deepEqual(parses.named, { score: 105, time: 76.4, name: 'Alex', puzzle: 29 });
  assert.equal(parses.legacy.score, 125);
  assert.equal(parses.legacy.name, 'Alex');
  assert.equal(parses.legacyMin.score, 35);
  assert.equal(parses.tooHigh, null);
  assert.equal(parses.notStep, null);
  assert.equal(parses.noPuzzle, null);
  assert.equal(parses.badTime, null);
  console.log('parse:', JSON.stringify(parses.legacy), '| legacy →', parses.legacy.score);

  // 3. aggPoints keeps every fixture inside the worker's −13…13 bounds
  const aggs = await p.evaluate(({ fixtureSrc }) => {
    const fixture = eval(fixtureSrc);
    const allCorrect3Bets = fixture.map((a, i) => ({ ...a, correct: true, bet: i < 3, points: i < 3 ? 10 : 5 }));
    const allWrongNoBets = fixture.map(a => ({ ...a, correct: false, bet: false, points: -5 }));
    const mixed = fixture.map((a, i) => ({ ...a, correct: i < 3, bet: i < 3, points: i < 3 ? 10 : -5 }));
    const legacy = fixture.map((a, i) => ({ ...a, points: i < 7 ? 1 : -1 }));
    return {
      max: { sum: sumPoints(allCorrect3Bets), agg: aggPoints(allCorrect3Bets) },
      min: { sum: sumPoints(allWrongNoBets), agg: aggPoints(allWrongNoBets) },
      mixed: { sum: sumPoints(mixed), agg: aggPoints(mixed) },
      legacy: { sum: sumPoints(legacy), agg: aggPoints(legacy) },
    };
  }, { fixtureSrc: FIXTURE });
  assert.deepEqual(aggs.max, { sum: 65, agg: 13 });
  assert.deepEqual(aggs.min, { sum: -50, agg: -10 });
  assert.deepEqual(aggs.mixed, { sum: -5, agg: -1 });
  assert.equal(aggs.legacy.agg, aggs.legacy.sum, 'a legacy run is sent untouched');
  for (const k of ['max', 'min', 'mixed']) assert.ok(Math.abs(aggs[k].agg) <= 13, k + ' in bounds');
  console.log('aggPoints:', JSON.stringify(aggs));

  // 4. What the worker actually receives: /submit body and /agg query share one normalised value
  await p.evaluate(({ fixtureSrc }) => {
    const answers = eval(fixtureSrc);
    LAST_AGG = null;
    loadAggregates(answers, 29);
  }, { fixtureSrc: FIXTURE });
  await p.waitForTimeout(500);
  assert.ok(seen.submit, '/submit was not called');
  assert.equal(seen.submit.points, 7, '8 correct (one bet) − 2 wrong = +35 → 7 on the legacy scale');
  assert.ok(seen.agg && seen.agg.points === '7', '/agg must quote the same points');
  assert.ok(seen.submit.correctByPos.length === 10 && seen.submit.correctByPos.filter(Boolean).length === 8);
  console.log('worker saw:', JSON.stringify({ submitPoints: seen.submit.points, agg: seen.agg }));

  // 5. A finished ranked daily lands on Results — which IS the unified post-daily home.
  //    There is no footer Home link; reopening today's set re-renders the same summary.
  const flow = await p.evaluate(({ fixtureSrc }) => {
    localStorage.clear();
    localStorage.setItem('knowit_a2hs_dismissed', '1');
    const answers = eval(fixtureSrc).map((a, i) => ({ ...a, id: 'x' + i, q: { id: 'x' + i, category: a.category, question: 'q', options: ['a', 'b', 'c', 'd'], correctIndex: 0, didYouKnow: 'd' } }));
    state.mode = 'daily';
    state.replayDay = null;
    state.duel = null;
    state.questions = answers.map(a => a.q);
    state.answers = answers;
    state.currentQ = 10;
    finishGame();
    return {
      resultsActive: document.getElementById('screen-results').classList.contains('active'),
      challengeVisible: !!(document.getElementById('btn-challenge').offsetParent),
      unified: !document.getElementById('btn-home') && !document.getElementById('results-footer'),
      stripTiles: document.querySelectorAll('#ds-strip .rubric-tile[data-idx]').length,
    };
  }, { fixtureSrc: FIXTURE });
  assert.equal(flow.resultsActive, true, 'a ranked daily must land on Results');
  assert.equal(flow.challengeVisible, true, 'the Share CTA must be on screen');
  assert.equal(flow.unified, true, 'the unified post-daily view has no footer Home link');
  assert.equal(flow.stripTiles, 10, 'all ten summary tiles are interactive');
  await p.waitForTimeout(700);
  const hub = await p.evaluate(() => {
    viewTodaysResults();
    return {
      resultsActive: document.getElementById('screen-results').classList.contains('active'),
      hero: document.getElementById('result-score').textContent,
      cardVisible: !!document.getElementById('ds-card') && document.getElementById('ds-card').offsetParent !== null,
      meta: document.getElementById('ds-meta').textContent,
    };
  });
  assert.equal(hub.resultsActive, true, 'reopening today lands on the unified summary');
  assert.equal(hub.hero, '135');
  assert.ok(hub.cardVisible, 'the Daily Summary card is visible');
  assert.ok(/\/3 bets$/.test(hub.meta), 'daily bets denominator is always 3: ' + hub.meta);
  console.log('flow:', JSON.stringify({ ...flow, ...hub }));

  // 6. No runtime errors from any of it
  assert.deepEqual(errs, [], 'page errors: ' + JSON.stringify(errs));
  console.log('\nAll share-loop assertions passed.');

  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
