const { chromium } = require('playwright');

async function setup(b, { stored, subscribeOk, subExists }) {
  const p = await b.newPage({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(({ subExists }) => {
    Object.defineProperty(window, 'Notification', { configurable:true, value: Object.assign(function(){}, { permission:'granted', requestPermission: async()=> 'granted' }) });
    const sub = { endpoint:'https://fcm.googleapis.com/fake', toJSON(){ return {endpoint:this.endpoint, keys:{p256dh:'BAx',auth:'sh'}}; }, unsubscribe: async()=>{ window.__hasSub=false; return true; } };
    window.__hasSub = subExists;
    Object.defineProperty(navigator.serviceWorker, 'ready', { configurable:true, get: () => Promise.resolve({ pushManager:{ getSubscription: async()=> (window.__hasSub ? sub : null), subscribe: async()=>{ window.__hasSub = true; return sub; } }, showNotification: async()=>{} }) });
  }, { subExists });
  const calls = { status: 0, subscribe: 0 };
  await p.route('**/push/health', r => r.fulfill({ status:200, contentType:'application/json', body:'{"ok":true}' }));
  await p.route('**/push/status', r => { calls.status++; return r.fulfill({ status:200, contentType:'application/json', body: JSON.stringify({ stored: stored() }) }); });
  await p.route('**/push/subscribe', r => { calls.subscribe++; return r.fulfill({ status: subscribeOk ? 200 : 503, contentType:'application/json', body: subscribeOk ? '{"ok":true}' : '{"error":"not_configured"}' }); });
  await p.route('**/push/sync', r => r.fulfill({ status:200, contentType:'application/json', body:'{"ok":true}' }));
  await p.goto('http://127.0.0.1:8799/index.html', { waitUntil:'networkidle' });
  await p.waitForTimeout(900);
  return { p, errs, calls };
}

(async () => {
  const b = await chromium.launch();
  const out = {};

  // (a) subscription + server has the record → on
  {
    const { p, errs, calls } = await setup(b, { stored: () => true, subscribeOk: true, subExists: true });
    await p.click('#btn-settings'); await p.waitForTimeout(600);
    out.registered = await p.evaluate(() => ({ on: document.getElementById('switch-reminders').classList.contains('on'), sub: document.getElementById('set-reminders-sub').textContent }));
    out.registered.calls = calls; out.registered.errs = errs.length ? errs : 'none';
    await p.context().close();
  }
  // (b) local sub, server has nothing, repair succeeds → on, and the repair POST happened
  {
    let repaired = false;
    const { p, errs, calls } = await setup(b, { stored: () => repaired, subscribeOk: true, subExists: true });
    await p.route('**/push/subscribe', r => { calls.subscribe++; repaired = true; return r.fulfill({ status:200, contentType:'application/json', body:'{"ok":true}' }); });
    await p.click('#btn-settings'); await p.waitForTimeout(800);
    out.repaired = await p.evaluate(() => ({ on: document.getElementById('switch-reminders').classList.contains('on'), sub: document.getElementById('set-reminders-sub').textContent }));
    out.repaired.calls = calls; out.repaired.errs = errs.length ? errs : 'none';
    await p.context().close();
  }
  // (c) local sub, server has nothing, repair fails → off, honest copy
  {
    const { p, errs, calls } = await setup(b, { stored: () => false, subscribeOk: false, subExists: true });
    await p.click('#btn-settings'); await p.waitForTimeout(800);
    out.broken = await p.evaluate(() => ({ on: document.getElementById('switch-reminders').classList.contains('on'), stored: JSON.parse(localStorage.getItem('knowit_stats_v3') || '{}').settings?.reminders, sub: document.getElementById('set-reminders-sub').textContent }));
    out.broken.calls = calls; out.broken.errs = errs.length ? errs : 'none';
    await p.context().close();
  }
  // (d) toggling on while the worker refuses (online) → stays off with an error, not a false on
  {
    const { p, errs } = await setup(b, { stored: () => false, subscribeOk: false, subExists: false });
    await p.click('#btn-settings'); await p.waitForTimeout(500);
    await p.click('#switch-reminders'); await p.waitForTimeout(700);
    out.refused = await p.evaluate(() => ({ on: document.getElementById('switch-reminders').classList.contains('on'), sub: document.getElementById('set-reminders-sub').textContent, pending: JSON.parse(localStorage.getItem('knowit_stats_v3')).pendingPushSync || null }));
    out.refused.errs = errs.length ? errs : 'none';
    await p.context().close();
  }
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
