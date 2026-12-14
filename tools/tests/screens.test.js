const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [w,h] of [[360,640],[390,844],[430,932]]) {
    const p = await b.newPage({ viewport:{width:w,height:h}, deviceScaleFactor:2, hasTouch:true, isMobile:true });
    const errs=[]; p.on('pageerror', e=>errs.push(e.message));
    await p.goto('http://127.0.0.1:8799/index.html', { waitUntil:'networkidle' });
    await p.waitForTimeout(600);
    const r = await p.evaluate(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      localStorage.clear(); localStorage.setItem('knowit_a2hs_dismissed','1');
      const answers = Array.from({length:10}, (_,i)=>({ id:'q'+i, category:'History', picked:i<7?0:1, correct:i<7, time:5000, bet:false, points:i<7?5:-5 }));
      localStorage.setItem('knowit_result_v1', JSON.stringify({ date:getToday(), puzzle:getDailyNum(), durationSec:200, answers }));
      stats.completedDaily=getToday(); stats.lastDate=getToday(); stats.streak=4; stats.played=8; saveStats();
      renderLanding(); renderHub();
      const names = [...document.querySelectorAll('.screen')].map(s => s.id.replace('screen-',''));
      const rows = [];
      for (const n of names) {
        showScreen(n);
        const act = [...document.querySelectorAll('.screen.active')];
        const others = [...document.querySelectorAll('.screen')].filter(s => !s.classList.contains('active'));
        const inFlow = others.filter(s => s.offsetParent !== null || s.getBoundingClientRect().height > 0).map(s => s.id);
        const a = act[0] ? act[0].getBoundingClientRect() : null;
        rows.push({ n, active: act.length, top: a ? Math.round(a.top) : null, inFlow });
      }
      showScreen('landing'); renderLanding(); await wait(200);
      const body = document.querySelector('.landing-body');
      return { rows, docW: document.documentElement.scrollWidth, vw: innerWidth,
               homeFit: { scroll: body.scrollHeight - body.clientHeight,
                          bottomGap: Math.round(innerHeight - document.getElementById('endless-teaser').getBoundingClientRect().bottom) } };
    });
    console.log(`\n${w}x${h}  docW ${r.docW}/${r.vw}  home scroll ${r.homeFit.scroll} bottomGap ${r.homeFit.bottomGap}`);
    r.rows.forEach(x => console.log(`  ${x.n.padEnd(10)} active:${x.active} top:${x.top} inFlow:${JSON.stringify(x.inFlow)}`));
    if (errs.length) console.log('  ERRORS', errs);
    await p.close();
  }
  await b.close();
})();
