// 產生圖示、分享圖與封面。先啟動遊戲再執行：node scripts/make-art.cjs（需要 Playwright，用法同 play-check）
// 圖示來自 public/favicon.svg；分享圖與封面直接用遊戲自己的水果畫。
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright');
const PUB = path.join(__dirname, '..', 'public'), URL_ = process.env.GAME_URL || 'http://localhost:3250/';

function paint([W, H, title]) {
  return Promise.all([import('/js/art.js'), import('/js/scene.js'), document.fonts.ready]).then(([art, scene]) => {
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d', { alpha: false });     // 不透明、品質 1：輸出無損 WebP，與其他遊戲一致
    scene.drawScene(g, W, H, 'stall'); g.fillStyle = 'rgba(255,248,225,.35)'; g.fillRect(0, 0, W, H); art.drawCounter(g, W, H);
    const cx = title ? W * 0.31 : W * 0.5, cy = H * 0.5, R = H * 0.31;
    const whole = (k, x, y, r, rot) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(r, r); art.OUTSIDE_ART(g, k); g.restore(); };
    const cut = (k, x, y, r, rot, sy = 0.92) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, sy); g.drawImage(art.face(k, r * 2.2), -r * 1.1, -r * 1.1, r * 2.2, r * 2.2); g.restore(); };
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const juice = (x, y, r, colors, n) => { for (let i = 0; i < n; i++) { const a = -0.72 + (rnd() - 0.5) * 1.1 + (rnd() < 0.35 ? Math.PI : 0), d = r * (0.8 + rnd() * 1.15), s = r * (0.015 + rnd() ** 2 * 0.07); g.fillStyle = colors[i % colors.length]; g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, s * 1.5, s, a, 0, 7); g.fill(); } };
    if (title) { whole('pineapple', W * 0.075, H * 0.27, R * 0.42, -0.5); cut('kiwi', W * 0.09, H * 0.71, R * 0.36, 0.2); cut('orange', W * 0.525, H * 0.73, R * 0.4, 0.3); cut('starfruit', W * 0.51, H * 0.2, R * 0.33, 0.25); }
    else { whole('pineapple', W * 0.13, H * 0.35, R * 0.62, -0.45); cut('kiwi', W * 0.17, H * 0.74, R * 0.45, 0.2); cut('orange', W * 0.84, H * 0.71, R * 0.52, 0.3); cut('starfruit', W * 0.86, H * 0.28, R * 0.46, 0.25); whole('strawberry', W * 0.7, H * 0.84, R * 0.26, 0.5); }
    juice(cx, cy, R, art.JUICE.watermelon, 90);
    // 西瓜沿刀痕切成兩半
    for (const side of [-1, 1]) {
      g.save(); g.translate(cx, cy); g.rotate(-0.72); g.translate(side * R * 0.07, side * R * 0.14);
      g.beginPath(); g.rect(-R * 2, side > 0 ? 0 : -R * 2, R * 4, R * 2); g.clip(); g.rotate(0.72); g.drawImage(art.face('watermelon', R * 2.2), -R * 1.1, -R * 1.1, R * 2.2, R * 2.2); g.restore();
    }
    g.save(); g.translate(cx, cy); g.rotate(-0.72);
    for (const [w, col] of [[0.075, 'rgba(18,70,74,.45)'], [0.045, '#fff']]) { g.fillStyle = col; g.beginPath(); g.moveTo(-R * 1.55, 0); g.quadraticCurveTo(R * 0.4, -R * w * 1.4, R * 1.6, 0); g.quadraticCurveTo(R * 0.4, R * w * 1.4, -R * 1.55, 0); g.fill(); }
    g.restore();
    if (title) {                                            // 手寫招牌
      const x = W * 0.61, y = H * 0.2, w = W * 0.33, h = H * 0.56;
      g.fillStyle = 'rgba(20,50,45,.25)'; g.fillRect(x + 10, y + 12, w, h); g.fillStyle = '#a5281f'; g.fillRect(x, y, w, h); g.strokeStyle = '#fffaf0'; g.lineWidth = 6; g.strokeRect(x + 14, y + 14, w - 28, h - 28);
      g.fillStyle = '#fffaf0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${H * 0.2}px "DFKai-SB","BiauKai","Kaiti TC",serif`; g.fillText('水果', x + w / 2, y + h * 0.3); g.font = `900 ${H * 0.175}px "DFKai-SB","BiauKai","Kaiti TC",serif`; g.fillText('切切樂', x + w / 2, y + h * 0.7);
    }
    return c.toDataURL('image/webp', 1);
  });
}
// 只留下影像本身的 VP8L 區塊，去掉瀏覽器附加的色彩描述
function plain(b) {
  const at = b.indexOf('VP8L'), body = b.subarray(at, at + 8 + b.readUInt32LE(at + 4) + (b.readUInt32LE(at + 4) & 1)), head = Buffer.from('RIFF0000WEBP');
  head.writeUInt32LE(body.length + 4, 4); return Buffer.concat([head, body]);
}
(async () => {
  let browser; try { browser = await chromium.launch(); } catch (e) { browser = await chromium.launch({ channel: 'msedge' }); }
  const page = await browser.newPage(), svg = fs.readFileSync(path.join(PUB, 'favicon.svg'), 'utf8'), png = {};
  for (const n of [16, 32, 48, 96, 180, 192, 512]) {
    await page.setViewportSize({ width: n, height: n });
    const full = n === 180 ? svg.replace('rx="18"', '') : svg;       // iOS 會自己裁圓角
    await page.setContent(`<style>*{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>${full}`); png[n] = await page.screenshot({ omitBackground: true });
  }
  const put = (f, b) => { fs.writeFileSync(path.join(PUB, f), b); console.log(f, b.length); };
  put('favicon-96.png', png[96]); put('apple-touch-icon.png', png[180]); put('icons/icon-192.png', png[192]); put('icons/icon-512.png', png[512]);
  const list = [16, 32, 48], head = Buffer.alloc(6 + 16 * list.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(list.length, 4); let at = head.length;
  list.forEach((n, i) => { const o = 6 + i * 16; head[o] = head[o + 1] = n; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(png[n].length, o + 8); head.writeUInt32LE(at, o + 12); at += png[n].length; });
  put('favicon.ico', Buffer.concat([head, ...list.map((n) => png[n])]));
  await page.goto(URL_);
  for (const [f, size] of [['seo', [1200, 630, true]], ['cover', [1200, 675, false]]]) put(`assets/images/${f}.webp`, plain(Buffer.from((await page.evaluate(paint, size)).split(',')[1], 'base64')));
  await browser.close();
})();
