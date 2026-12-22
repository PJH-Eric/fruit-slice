// 用真的瀏覽器操作檢查一局的流程，並截圖到 screenshots/。先啟動遊戲再執行。
// 用法：node scripts/play-check.cjs [sizes|full]
//   sizes：五種尺寸同時檢查，用快轉縮短；full：平板橫向不快轉，完整玩兩局（約兩分鐘半）
// 需要 Playwright：PLAYWRIGHT_DIR 可指定其他專案的 node_modules/playwright。
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright');
const URL_ = process.env.GAME_URL || 'http://localhost:3250/';
const OUT = path.join(__dirname, '..', 'screenshots');
const SIZES = { 'tablet-land': [1024, 768], 'tablet-port': [768, 1024], 'phone-port': [375, 812], 'phone-land': [812, 375], desktop: [1600, 900] };
const mode = process.argv[2] || 'sizes';
const state = (p) => p.evaluate(() => __game.state());

async function open(browser, [width, height], errors) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.setDefaultTimeout(8000); page.errors = errors;
  await page.goto(URL_ + '?seed=7');
  return page;
}
// 照看得到的水果出刀，避開蜂窩，直到遊戲時間 until
async function cutUntil(page, until, [width, height], shot) {
  let shots = 0;
  const stop = Date.now() + (until - (await state(page)).t) * 1300 + 12000;
  for (;;) {
    const s = await state(page);
    if (page.errors.length) throw Error(page.errors[0]);
    if (Date.now() > stop) throw Error('時間沒有前進：' + JSON.stringify(s));
    if (s.over || s.t >= until) return s;
    const all = (await page.evaluate(() => __game.live())).filter((f) => f.y < height * 0.8 && f.age > 0.3);
    const fruit = all.filter((f) => f.type !== 'hive').sort((a, b) => a.x - b.x), hive = all.filter((f) => f.type === 'hive');
    if (!fruit.length || s.count > 0) { await page.waitForTimeout(30); continue; }
    const a = fruit[0], b = fruit.length > 1 ? fruit[fruit.length - 1] : { x: a.x + 60, y: a.y - 60 };
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, r = Math.min(width, height) * 0.2;
    if (hive.some((h) => Math.abs((h.x - a.x) * uy - (h.y - a.y) * ux) < r)) { await page.waitForTimeout(40); continue; }
    await page.mouse.move(a.x - ux * r, a.y - uy * r); await page.mouse.down();
    await page.mouse.move(b.x + ux * r, b.y + uy * r, { steps: 6 });
    if (shot && shots < 3 && fruit.length > 1) await page.screenshot({ path: path.join(OUT, `${shot}${++shots}.png`) });
    await page.mouse.up(); await page.waitForTimeout(90);
  }
}
const fits = (page, sel) => page.evaluate((q) => { const c = document.querySelector(q + ' .card'), b = c.getBoundingClientRect(); return c.scrollHeight - c.clientHeight <= 1 && c.scrollWidth <= c.clientWidth + 1 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight; }, sel);

async function sizes(browser) {
  const res = await Promise.all(Object.entries(SIZES).map(async ([name, size]) => {
    const errors = [], bad = [], ok = (c, t) => { if (!c) bad.push(t); };
    const page = await open(browser, size, errors), snap = (n) => page.screenshot({ path: path.join(OUT, `${name}-${n}.png`) });
    await snap('home'); ok(await fits(page, '#home'), '首頁超出');
    await page.click('#start'); await page.waitForTimeout(500); await snap('count');
    let s = await state(page); ok(s.count > 0 && s.t === 0, '沒有倒數');
    await page.waitForFunction(() => __game.state().t > 0.2);
    s = await cutUntil(page, 5, size); ok(s.cuts > 0, '切不到');
    await page.keyboard.press('Escape'); await snap('pause'); ok((await state(page)).screen === 'pause', '沒有暫停'); ok(await fits(page, '#pause'), '暫停超出');
    const t0 = (await state(page)).t; await page.waitForTimeout(400); ok((await state(page)).t === t0, '暫停時還在走');
    await page.click('#resume'); ok((await state(page)).count > 0, '繼續沒有倒數');
    await page.evaluate(() => __game.jump(45.8)); s = await cutUntil(page, 53, size, `${name}-play`);
    // 故意切蜂窩（用畫面上的蜂窩；沒有就略過）
    await page.evaluate(() => __game.jump(56)); s = await cutUntil(page, 58, size); await snap('hurry');
    await page.waitForFunction(() => __game.state().screen === 'over', null, { timeout: 15000 }); await snap('result'); ok(await fits(page, '#result'), '結算超出');
    s = await state(page); ok(s.best === s.score && s.score > 0, '沒有存最高分');
    ok(await page.evaluate(() => document.activeElement.id === 'again' && document.querySelector('#top').inert), '結算焦點');
    await page.click('#again'); s = await state(page); ok(s.score === 0 && s.count > 2, '再來一局沒有重來');
    await page.click('#settingsBtn'); await snap('settings'); ok(await fits(page, '#settings'), '設定超出');
    await page.click('[data-key="sound"][data-v="off"]'); await page.click('#closeSettings'); await page.click('#toHome');
    ok((await state(page)).screen === 'home', '回不了首頁');
    const best = (await state(page)).best; await page.reload(); s = await state(page);
    ok(s.best === best && await page.evaluate(() => JSON.parse(localStorage.getItem('fruitslice:v1')).settings.sound === 'off'), '重新整理後沒保留');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '水平溢出');
    ok(!errors.length, errors.join()); await page.close();
    console.log(bad.length ? '失敗' : '通過', name, `最高分 ${best}`, bad.join('、'));
    return !bad.length;
  }));
  return res.every(Boolean);
}
async function full(browser) {
  const size = SIZES['tablet-land'], errors = [], page = await open(browser, size, errors), out = [];
  await page.click('#start');
  for (let i = 0; i < 2; i++) {
    const t = Date.now();
    await page.waitForFunction(() => __game.state().t > 0 && !__game.state().over);
    await cutUntil(page, 60, size); await page.waitForFunction(() => __game.state().screen === 'over');
    out.push({ ...(await state(page)), 實際秒數: Math.round((Date.now() - t) / 1000) });
    if (!i) await page.click('#again');
  }
  for (const s of out) console.log('完整一局', JSON.stringify(s));
  return !errors.length && out.every((s) => s.over && s.score > 300 && s.t === 60);
}
(async () => {
  let browser;
  try { browser = await chromium.launch(); } catch (e) { browser = await chromium.launch({ channel: 'msedge' }); }
  const ok = await (mode === 'full' ? full : sizes)(browser).catch((e) => { console.error(e); return false; });
  await browser.close(); process.exit(ok ? 0 : 1);
})();
