// 用真的瀏覽器與指標操作試切，並截圖到 screenshots/。
// 需要 Playwright：PLAYWRIGHT_DIR 可指定其他專案的 node_modules/playwright。
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright');
const URL_ = process.env.GAME_URL || 'http://localhost:3250/';
const OUT = path.join(__dirname, '..', 'screenshots');
const SIZES = { 'tablet-land': [1024, 768], 'tablet-port': [768, 1024], 'phone-port': [375, 812], 'phone-land': [812, 375], desktop: [1600, 900] };

(async () => {
  let browser;
  try { browser = await chromium.launch(); } catch (e) { browser = await chromium.launch({ channel: 'msedge' }); }
  let failed = false;
  await Promise.all(Object.entries(SIZES).map(async ([name, [width, height]]) => {   // 各尺寸同時跑
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(URL_);
    await page.screenshot({ path: path.join(OUT, `${name}-intro.png`) });
    await page.click('#start');
    const end = Date.now() + 14000;
    let swipes = 0, shots = 0, frames = 0;
    await page.evaluate(() => { window.__f = []; let l = performance.now(); const k = (t) => { __f.push(t - l); l = t; requestAnimationFrame(k); }; requestAnimationFrame(k); });
    while (Date.now() < end) {
      const f = (await page.evaluate(() => __m0.fruits())).filter((q) => q.y < height * 0.6);
      if (!f.length) { await page.waitForTimeout(30); continue; }
      f.sort((a, b) => a.x - b.x);
      const a = f[0], b = f.length > 1 ? f[f.length - 1] : { x: a.x + 60, y: a.y - 70 + Math.random() * 140 };
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, r = Math.min(width, height) * 0.2;
      await page.mouse.move(a.x - ux * r, a.y - uy * r);
      await page.mouse.down();
      await page.mouse.move(b.x + ux * r, b.y + uy * r, { steps: 7 });
      if (shots < 4 && swipes >= 2 && f.length > 1) { await page.screenshot({ path: path.join(OUT, `${name}-play${++shots}.png`) }); }
      await page.mouse.up();
      swipes++;
      await page.waitForTimeout(120);
    }
    const s = await page.evaluate(() => ({ ...__m0.stats(), avg: __f.reduce((a, b) => a + b, 0) / __f.length }));
    // 面板：開啟時暫停、選項會保存、關閉後繼續
    await page.click('#open');
    const paused = !(await page.evaluate(() => __m0.stats().running));
    await page.click('[data-key="size"][data-v="big"]');
    await page.screenshot({ path: path.join(OUT, `${name}-panel.png`) });
    const fit = await page.evaluate(() => { const c = document.querySelector('#panel .card'); return { over: c.scrollHeight - c.clientHeight, page: document.documentElement.scrollWidth - innerWidth }; });
    await page.keyboard.press('Escape');
    const resumed = await page.evaluate(() => __m0.stats().running);
    await page.reload();
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('fruitslice:m0')).size === 'big');
    // 按著不動不會切
    await page.click('#start'); await page.mouse.move(width / 2, height * 0.4); await page.mouse.down(); await page.waitForTimeout(4000); await page.mouse.up();
    const still = await page.evaluate(() => __m0.stats().cuts);
    const ok = !errors.length && s.cuts > 5 && paused && resumed && kept && still === 0 && fit.over <= 0 && fit.page <= 0;
    failed ||= !ok;
    console.log(ok ? '通過' : '失敗', name, JSON.stringify({ swipes, cuts: s.cuts, best: s.best, 每格毫秒: +s.avg.toFixed(1), paused, resumed, kept, still, fit, errors }));
    await page.close();
  }));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
