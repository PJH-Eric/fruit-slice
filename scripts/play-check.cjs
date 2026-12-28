// 用真的瀏覽器操作檢查整個遊戲，並截圖到 screenshots/。先啟動遊戲再執行。
// 用法：node scripts/play-check.cjs [flow|screens|full|edge]
//   flow：五種尺寸走完教學、四種模式、暫停、結算、分享（用快轉縮短）
//   screens：每個畫面 × 五種尺寸 × 三種語言檢查有沒有超出、重疊、缺翻譯
//   full：平板橫向不快轉，同時各玩一局限時切切與一關訂單，再來一局
//   edge：多指、旋轉、儲存被擋、切換語言、鍵盤、壞存檔、大廳連結與流暢度
// 需要 Playwright：PLAYWRIGHT_DIR 可指定其他專案的 node_modules/playwright。
const path = require('node:path'), fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright');
const URL_ = process.env.GAME_URL || 'http://localhost:3250/', OUT = path.join(__dirname, '..', 'screenshots');
const SIZES = { 'tablet-land': [1024, 768], 'tablet-port': [768, 1024], 'phone-port': [375, 812], 'phone-land': [812, 375], desktop: [1600, 900] };
const KEY = 'fruitslice:v1', mode = process.argv[2] || 'flow';
const state = (p) => p.evaluate(() => __game.state());
const brief = (l) => { const m = new Map(); for (const s of l) { const k = s.replace(/：[^：]*$/, ''); m.set(k, [...(m.get(k) || []), s]); } return [...m.values()].map((v) => v[0] + (v.length > 1 ? `（共 ${v.length} 個）` : '')).join('\n     '); };
const until = (p, fn, arg, ms = 15000) => p.waitForFunction(fn, arg, { timeout: ms });

async function open(browser, [width, height], { save, query = '?seed=7', touch } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: !!touch }), page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  page.setDefaultTimeout(8000);
  if (save) await ctx.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(save)]);
  await page.goto(URL_ + query);
  return page;
}
// 照看得到的水果出刀，避開蜂窩，直到 stop(state) 成立
async function cutUntil(page, stop, [width, height], limit = 40000) {
  const end = Date.now() + limit;
  for (;;) {
    const s = await state(page);
    if (page.errors.length) throw Error(page.errors[0]);
    if (Date.now() > end) throw Error('卡住：' + JSON.stringify(s));
    if (s.screen !== 'game' || s.over || stop(s)) return s;
    const all = (await page.evaluate(() => __game.live())).filter((f) => f.y < height * 0.82 && f.age > 0.3), fruit = all.filter((f) => f.type !== 'hive' && f.wanted).sort((a, b) => a.x - b.x), hive = all.filter((f) => f.type === 'hive');
    if (!fruit.length || s.count > 0 || s.tut === 1 && fruit.length < 3) { await page.waitForTimeout(30); continue; }
    // 真實快滑只需一段 pointermove，避免測試機併行負載把六段滑動拖成 >0.25 秒。
    // 教學第二步等待三顆都可切，訂單模式則要避開不是訂單的水果。
    const avoid = s.mode === 'level' ? all.filter(f => !f.wanted || f.type === 'hive') : hive;
    const r = Math.min(width, height) * 0.16;
    const segment = (a, b) => {
      const d = Math.hypot(b.x-a.x,b.y-a.y) || 1, ux=(b.x-a.x)/d, uy=(b.y-a.y)/d;
      const x0=Math.max(1,Math.min(width-1,a.x-ux*r)), y0=Math.max(1,Math.min(height-1,a.y-uy*r));
      const x1=Math.max(1,Math.min(width-1,b.x+ux*r)), y1=Math.max(1,Math.min(height-1,b.y+uy*r));
      const dx=x1-x0,dy=y1-y0,len=dx*dx+dy*dy || 1;
      if(avoid.some(h=>{const k=Math.max(0,Math.min(1,((h.x-x0)*dx+(h.y-y0)*dy)/len));return Math.hypot(h.x-x0-k*dx,h.y-y0-k*dy)<r*1.1;})) return null;
      return [x0,y0,x1,y1];
    };
    const pair=fruit.length>1 && segment(fruit[0],fruit[fruit.length-1]);
    const stroke=pair || (s.tut===1 ? null : fruit.map(a=>segment(a,{x:a.x+50,y:a.y-50})).find(Boolean));
    if(!stroke){await page.waitForTimeout(40);continue;}
    await page.mouse.move(stroke[0],stroke[1]); await page.mouse.down(); await page.mouse.move(stroke[2],stroke[3]); await page.mouse.up(); await page.waitForTimeout(80);
  }
}
// 目前這一層有沒有超出畫面、文字被切掉、按鈕太小、蓋到右上角
const layout = (page) => page.evaluate(() => {
  const bad = [], layer = document.querySelector('.layer:not([hidden])'), card = layer?.querySelector('.card'), tools = document.querySelector('#tools').getBoundingClientRect(), hit = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
  if (document.documentElement.scrollWidth > innerWidth) bad.push('整頁水平溢出');
  if (card) {
    const b = card.getBoundingClientRect();
    if (b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight) bad.push('卡片超出畫面');
    if (card.scrollWidth > card.clientWidth + 1) bad.push('卡片水平溢出');
    if (hit(b, tools)) bad.push('卡片蓋到右上角按鈕');
    if (!layer.matches('.page') && card.scrollHeight > card.clientHeight + 1) bad.push(`要捲動 ${card.scrollHeight - card.clientHeight}px`);
  }
  for (const n of document.querySelectorAll('button, a[href], b, span, em, p, h1, h2, h3, dt, dd, li')) {
    if (!n.offsetParent && getComputedStyle(n).position !== 'fixed') continue;
    const r = n.getBoundingClientRect();
    if (!r.width || n.closest('#langMenu')) continue;
    if (n.scrollWidth > n.clientWidth + 2 && n.clientWidth && getComputedStyle(n).display !== 'inline') bad.push('文字超出：' + n.textContent.slice(0, 14));
    if (n.matches('button, a') && (r.height < 44 || r.width < 40)) bad.push(`按鈕太小 ${Math.round(r.width)}×${Math.round(r.height)}：${n.textContent.slice(0, 10)}`);
    if (r.right > innerWidth + 1 || r.left < -1) bad.push('超出左右：' + n.textContent.slice(0, 14));
  }
  const hud = [...document.querySelectorAll('#play > *, #tools > button, #order, #double')].filter((n) => !n.hidden && n.offsetParent !== null || (getComputedStyle(n).position === 'fixed' && !n.hidden)).map((n) => [n.id || n.className, n.getBoundingClientRect()]).filter(([, r]) => r.width);
  hud.forEach(([a, r], i) => hud.slice(i + 1).forEach(([b, q]) => hit(r, q) && bad.push(`${a} 和 ${b} 重疊`)));
  if (document.documentElement.lang === 'en') { const zh = document.querySelector('.layer:not([hidden]) .card')?.innerText.match(/[\u4e00-\u9fff]+/); if (zh) bad.push('英文畫面有中文：' + zh[0]); }
  return [...new Set(bad)];
});
const KINDS = ['watermelon', 'pineapple', 'mango', 'guava', 'dragonfruit', 'papaya', 'kiwi', 'starfruit', 'apple', 'orange', 'lemon', 'peach', 'strawberry', 'avocado'];
const SAVE = { version: 1, tutorial: true, best: { timed: 1985, endless: 73.4 }, levels: Object.fromEntries(Array.from({ length: 29 }, (_, i) => [i + 1, 1 + i % 3])), seen: Object.fromEntries(KINDS.map((k, i) => [k, 9 + i * 13])), played: { timed: 21, level: 40, endless: 9, kids: 3 }, cuts: 3260, done: { first: 1.79e12, triple: 1.79e12, order: 1.79e12, stall: 1.79e12 }, rounds: ['timed', 'level', 'endless', 'kids', 'level'].map((m, i) => ({ id: 'x' + i, mode: m, at: 1.79e12 - i * 9e6, score: 1985, time: 73.4, cuts: 96, level: m === 'level' ? 12 + i : 0, stars: 2 })) };

async function flow(browser) {
  const one = async ([name, size]) => {
    const bad = [], ok = (c, s) => { if (!c) bad.push(s); }, page = await open(browser, size);
    const snap = (n) => page.screenshot({ path: path.join(OUT, `${name}-${n}.png`) }), check = async (n) => { for (const b of await layout(page)) bad.push(`${n}：${b}`); };
    try {
      // 第一次玩：先教學三步，再進入正式一局
      await page.click('[data-mode="timed"]'); ok((await state(page)).tut === 0, '第一次沒有教學'); await page.waitForTimeout(1400); await snap('tutorial'); await check('教學');
      await cutUntil(page, (s) => s.tut === null, size, 45000);
      let s = await state(page); ok(s.mode === 'timed' && s.count > 0 && s.t === 0, '教學後沒有倒數'); await snap('count');
      await until(page, () => __game.state().t > 0.2); s = await cutUntil(page, (q) => q.t > 4, size); ok(s.cuts > 0, '切不到');
      await page.keyboard.press('Escape'); s = await state(page); ok(s.screen === 'pause', '沒有暫停'); await check('暫停');
      await page.waitForTimeout(300); ok((await state(page)).t === s.t, '暫停時還在走'); await page.click('#resume'); ok((await state(page)).count > 0, '繼續沒有倒數');
      await page.evaluate(() => __game.jump(45.8)); await cutUntil(page, (q) => q.t > 48.5, size); await snap('play'); await check('遊戲中');
      await page.evaluate(() => __game.jump(56.5)); await cutUntil(page, () => false, size); await until(page, () => __game.state().screen === 'over'); await page.waitForTimeout(100); await snap('result'); await check('結算');
      s = await state(page); ok(s.best === s.score && s.score > 0, '沒有存最高分'); ok(await page.evaluate(() => document.activeElement.id === 'again' && document.querySelector('#top').inert), '結算焦點');
      // 分享圖片真的產生得出來
      await page.click('.result-share-trigger'); await page.waitForSelector('.result-share-image:not([hidden])', { timeout: 20000 }); await page.waitForTimeout(150); await snap('share');
      const src = await page.evaluate(async () => { const b = await (await fetch(document.querySelector('.result-share-image').src)).arrayBuffer(); let o = ''; new Uint8Array(b).forEach((c) => { o += String.fromCharCode(c); }); return btoa(o); });
      ok(src.length > 40000, '分享圖太小'); if (name === 'tablet-land') fs.writeFileSync(path.join(OUT, 'share-image.png'), Buffer.from(src, 'base64'));
      await page.keyboard.press('Escape');
      await page.click('#again'); s = await state(page); ok(s.score === 0 && s.count > 2 && s.tut === null, '再來一局沒有重來');
      await page.keyboard.press('Escape'); await page.click('#pause [data-home]');
      // 闖關第 1 關：訂單 → 過關 → 下一關說明
      await page.click('[data-mode="level"]'); await page.click('[data-level="1"]'); ok((await state(page)).layer === 'brief', '沒有訂單說明'); await page.click('#briefGo');
      await until(page, () => __game.state().t > 0.1); s = await cutUntil(page, () => false, size, 45000); ok(s.won, '第 1 關沒過'); await until(page, () => __game.state().screen === 'over'); await page.waitForTimeout(80); await snap('level-win'); await check('過關'); s = await state(page); ok(s.stars === 3, '第 1 關星數 ' + s.stars);
      await page.click('#next'); ok((await page.textContent('#briefT')).includes('2'), '下一關不對'); await page.keyboard.press('Escape'); ok(await page.evaluate(() => !document.querySelector('[data-level="2"]').disabled && document.querySelector('[data-level="3"]').disabled), '解鎖不對'); await page.keyboard.press('Escape');
      // 不漏接：放著不切，三次就結束
      await page.click('[data-mode="endless"]'); await page.evaluate(() => __game.jump(0.01)); await until(page, () => __game.state().lives === 2); await snap('endless'); await check('不漏接'); await until(page, () => __game.state().screen === 'over', null, 25000); s = await state(page); ok(s.lives === 0 && s.missed >= 3, '不漏接沒有結束'); await page.waitForTimeout(80); await check('不漏接結算'); await page.click('#result [data-home]');
      // 幼幼班：點一下就切開
      await page.click('[data-mode="kids"]'); await page.evaluate(() => __game.jump(0.01)); await page.waitForTimeout(1500);
      for (let i = 0; i < 3; i++) { const f = (await page.evaluate(() => __game.live())).find((q) => q.y < size[1] * 0.8); if (f) { await page.mouse.move(f.x, f.y); await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up(); if (i === 0) await snap('kids'); } await page.waitForTimeout(800); }
      ok((await state(page)).cuts > 0, '幼幼班點不開'); await page.evaluate(() => __game.jump(59.5)); await until(page, () => __game.state().screen === 'over'); await page.waitForTimeout(80); await snap('kids-end'); await check('幼幼班結算'); await page.click('#result [data-home]');
      // 重新整理後保留；清除後歸零
      const before = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY); ok(before.rounds.length === 4 && before.tutorial, '紀錄筆數 ' + before.rounds.length);
      await page.reload(); await page.click('[data-go="records"]'); await page.click('#clear'); await check('清除確認'); await page.click('#confirm [data-back]'); ok((await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY)).rounds.length === 4, '取消卻清掉了');
      await page.click('#clear'); await page.click('#clearYes'); const after = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY); ok(!after.rounds.length && !after.best.timed && after.tutorial, '清除不完整');
    } catch (e) { bad.push('中斷：' + e.message.split('\n').slice(0, 9).join(' ').slice(0, 420)); await snap('error'); }
    ok(!page.errors.length, page.errors.join()); await page.context().close();
    console.log(bad.length ? '失敗' : '通過', name, brief(bad)); return !bad.length;
  };
  return (await Promise.all(Object.entries(SIZES).map(one))).every(Boolean);
}

async function screens(browser) {
  let count = 0;
  const one = async ([name, size]) => {
    const bad = [], page = await open(browser, size, { save: SAVE }), langs = { 'zh-Hant': '繁', 'zh-Hans': '简', en: 'English' };
    const visit = async (n) => {
      for (const lang of ['en', 'zh-Hans', 'zh-Hant']) {
        await page.click('#langBtn'); await page.click(`#langMenu [data-lang="${lang}"]`); await page.waitForTimeout(40); count++;
        for (const b of await layout(page)) bad.push(`${n}／${langs[lang]}：${b}`);
        if (lang !== 'zh-Hans') await page.screenshot({ path: path.join(OUT, `${name}-${n}-${lang === 'en' ? 'en' : 'zh'}.png`) });
      }
    };
    const esc = () => page.keyboard.press('Escape'), end = async (n) => { await until(page, () => __game.state().screen === 'over'); await visit(n); await page.click('#result [data-home]'); };
    try {
      await visit('home');
      await page.click('[data-mode="level"]'); await visit('levels'); await page.click('[data-level="30"]'); await visit('brief');
      await page.click('#briefGo'); await page.evaluate(() => __game.jump(33)); await page.waitForTimeout(1500); await visit('level30');    // 開語言選單會自動暫停
      await page.click('#resume'); await page.evaluate(() => __game.jump(33)); await page.waitForTimeout(1500); for (const b of await layout(page)) bad.push('第 30 關遊戲中：' + b); await page.screenshot({ path: path.join(OUT, `${name}-market.png`) });
      await page.evaluate(() => __game.jump(59.9)); await end('level-lose');
      for (const n of ['help', 'dex', 'records']) { await page.click(`[data-go="${n}"]`); await visit(n); await esc(); }
      await page.click('[data-go="dex"]'); await page.click('.lock'); await visit('dex-lock'); await esc();
      await page.click('#settingsBtn'); await visit('settings'); await esc();
      await page.click('[data-mode="timed"]'); await page.evaluate(() => __game.jump(59.9)); await end('timed-end');
      await page.click('[data-mode="kids"]'); await page.evaluate(() => __game.jump(59.9)); await end('kids-zero');
      await page.click('[data-go="help"]'); await page.click('#practice'); await page.waitForTimeout(300); for (const lang of ['en', 'zh-Hant']) { await page.click('#langBtn'); await page.click(`#langMenu [data-lang="${lang}"]`); await page.click('#resume'); await page.waitForTimeout(500); for (const b of await layout(page)) bad.push(`練習／${lang}：${b}`); await page.screenshot({ path: path.join(OUT, `${name}-practice-${lang}.png`) }); }
      await page.click('#skip'); if ((await state(page)).screen !== 'home') bad.push('跳過練習沒回首頁');
    } catch (e) { bad.push('中斷：' + e.message.split('\n').slice(0, 9).join(' ').slice(0, 420)); await page.screenshot({ path: path.join(OUT, `${name}-error.png`) }); }
    if (page.errors.length) bad.push(page.errors.join()); await page.context().close();
    console.log(bad.length ? '失敗' : '通過', name, brief(bad)); return !bad.length;
  };
  const ok = (await Promise.all(Object.entries(SIZES).map(one))).every(Boolean); console.log(`共檢查 ${count} 個畫面`); return ok;
}

async function full(browser) {
  const size = SIZES['tablet-land'];
  const runs = await Promise.all([['timed', async (p) => { await p.click('[data-mode="timed"]'); }, 90000], ['level', async (p) => { await p.click('[data-mode="level"]'); await p.click('[data-level="21"]'); await p.click('#briefGo'); }, 80000]].map(async ([name, go, ms]) => {
    const page = await open(browser, size, { save: SAVE }), at = Date.now(); await go(page); await until(page, () => __game.state().t > 0);
    await cutUntil(page, () => false, size, ms); await until(page, () => __game.state().screen === 'over'); const s = await state(page);
    console.log(name, JSON.stringify({ ...s, 實際秒數: Math.round((Date.now() - at) / 1000) })); await page.click('#again'); const n = await state(page); await page.context().close();
    return !page.errors.length && s.over && s.cuts > 5 && n.score === 0 && n.count > 0 && (name === 'timed' ? s.t === 60 : s.won);
  }));
  return runs.every(Boolean);
}
async function edge(browser) {
  const size = SIZES['tablet-land'], tests = {
    async 幼幼班雙指同時切() {
      const p = await open(browser, size, { save: SAVE, touch: true }); await p.click('[data-mode="kids"]'); await p.evaluate(() => __game.jump(0.01));
      await until(p, () => __game.live().filter((f) => f.y < innerHeight * 0.8).length >= 2, null, 25000);
      const cdp = await p.context().newCDPSession(p), pts = (await p.evaluate(() => __game.live())).slice(0, 2).map((f, id) => ({ x: f.x, y: f.y, id }));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts }); await p.waitForTimeout(80); const s = await state(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      return [s.cuts === 2 || '切開 ' + s.cuts, p];
    },
    async 旋轉螢幕自動暫停() {
      const p = await open(browser, size, { save: SAVE }); await p.click('[data-mode="timed"]'); await p.evaluate(() => __game.jump(10)); await p.waitForTimeout(300);
      await p.setViewportSize({ width: 768, height: 1024 }); await p.waitForFunction(() => __game.state().screen === 'pause', null, { timeout: 3000 }).catch(() => {}); const s = await state(p); await p.click('#resume'); const r = await state(p);
      return [(s.screen === 'pause' && r.count > 0 && Math.abs(r.t - s.t) < 0.05) || JSON.stringify([s.screen, r.count, s.t, r.t]), p];
    },
    async 切換語言不重置() {
      const p = await open(browser, size, { save: SAVE }); await p.click('[data-mode="level"]'); await p.click('[data-level="1"]'); await p.click('#briefGo'); await until(p, () => __game.state().t > 0.2); await cutUntil(p, (s) => s.cuts > 0, size); const a = await state(p);
      await p.click('#langBtn'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); const b = await state(p), txt = await p.textContent('#order'), lang = await p.evaluate(() => [document.documentElement.lang, localStorage.getItem('game-island-lang'), document.title]);
      return [(a.cuts <= b.cuts && b.screen === 'pause' && JSON.stringify(b.left) && txt.includes('Apple') && lang[0] === 'en' && lang[1] === 'en' && lang[2].startsWith('Fruit Slice')) || JSON.stringify([a, b, txt, lang]), p];
    },
    async 儲存被擋仍可玩() {
      const p = await open(browser, size, { query: '?seed=7' }); await p.context().addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('blocked'); }; Storage.prototype.getItem = () => { throw new Error('blocked'); }; });
      await p.reload(); await p.click('[data-mode="kids"]'); await p.evaluate(() => __game.jump(59.8)); await until(p, () => __game.state().screen === 'over'); return [(await p.textContent('#resNotes')).includes('擋住') || '沒有提示', p];
    },
    async 壞存檔可開啟() { const p = await open(browser, size, { save: { best: 'x', rounds: [null, 5, { id: 1 }], levels: [], done: 3, settings: null } }); return [(await state(p)).screen === 'home' || '開不了', p]; },
    async 鍵盤切水果與焦點() {
      const p = await open(browser, size, { save: SAVE }); await p.keyboard.press('Enter'); await until(p, () => __game.state().t > 0.2);
      for (let i = 0; i < 60 && !(await state(p)).cuts; i++) { const f = (await p.evaluate(() => __game.live())).find((q) => q.y < size[1] * 0.8); if (f) await p.keyboard.press(String(Math.floor(f.x / 1024 * 5) + 1)); await p.waitForTimeout(60); }
      const s = await state(p); await p.keyboard.press('Escape'); for (let i = 0; i < 7; i++) await p.keyboard.press('Tab'); const inside = await p.evaluate(() => !!document.activeElement.closest('#pause, #tools')); await p.keyboard.press('Escape');
      return [(s.cuts > 0 && inside && (await state(p)).screen === 'game') || JSON.stringify([s.cuts, inside]), p];
    },
    async 大廳連結與網址語言() {
      const p = await open(browser, size, { query: '?lang=zh-CN&lobby=https://example.com/hall/' }); const a = await p.getAttribute('#lobby', 'href'), l = await p.evaluate(() => document.documentElement.lang); await p.goto(URL_ + '?lobby=javascript:alert(1)'); const b = await p.getAttribute('#lobby', 'href');
      return [(a === 'https://example.com/hall/' && l === 'zh-Hans' && b.startsWith('https://')) || [a, l, b].join(), p];
    }
  };
  const res = await Promise.all(Object.entries(tests).map(async ([name, fn]) => { let r; try { r = await fn(); } catch (e) { r = [e.message.slice(0, 200), null]; } const ok = r[0] === true && !r[1]?.errors.length; console.log(ok ? '通過' : '失敗', name, ok ? '' : r[0] + ' ' + (r[1]?.errors || '')); await r[1]?.context().close(); return ok; }));
  // 流暢度單獨量：最後 20 秒水果最多的時候
  const p = await open(browser, size, { save: SAVE }); await p.click('[data-mode="timed"]'); await p.evaluate(() => { __game.jump(42); window.gaps = []; let a = performance.now(); (function f(t) { gaps.push(t - a); a = t; requestAnimationFrame(f); })(a); });
  await cutUntil(p, (s) => s.t > 52, size); const g = await p.evaluate(() => gaps.slice(5).sort((a, b) => a - b)), fps = 1000 / (g.reduce((a, b) => a + b, 0) / g.length);
  console.log('流暢度', fps.toFixed(0), 'FPS，最慢 1% 的一格', g[Math.floor(g.length * 0.99)].toFixed(1), 'ms'); return res.every(Boolean) && fps > 50;
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let browser;
  try { browser = await chromium.launch(); } catch (e) { browser = await chromium.launch({ channel: 'msedge' }); }
  const ok = await ({ flow, screens, full, edge }[mode])(browser).catch((e) => { console.error(e); return false; });
  await browser.close(); process.exit(ok ? 0 : 1);
})();
