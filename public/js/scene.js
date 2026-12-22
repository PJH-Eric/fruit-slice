// 三家店的背景。都壓低對比，水果和果汁才看得清楚。
import { makeRng } from './rules.js';
import { counterHeight, OUTSIDE_ART } from './art.js';

const KAI = '"DFKai-SB","BiauKai","Kaiti TC","STKaiti",serif';
export function drawScene(g, w, h, name) { ({ stall, parlor, market })[name](g, w, h); }

function parlor(g, w, h) {
  const u = Math.max(44, Math.min(w, h) * 0.085), dado = h * 0.6;
  g.fillStyle = '#d3e2da'; g.fillRect(0, 0, w, h);
  const rng = makeRng(11);
  for (let y = 0; y < h; y += u) {
    const low = y + u > dado;
    for (let x = 0; x < w; x += u) {
      const n = rng() * 0.07;
      g.fillStyle = low ? '#5d958a' : '#e4eee6'; g.fillRect(x, y, u - 2, u - 2);
      g.fillStyle = `rgba(20,60,55,${n})`; g.fillRect(x, y, u - 2, u - 2);
      g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + 3, y + 3, u - 10, 2);
    }
  }
  const band = Math.floor(dado / u) * u;
  g.fillStyle = '#a5382f'; g.fillRect(0, band - 9, w, 7);
  // 手寫價目條：窄畫面少掛幾張
  const items = [['西瓜汁', '三十'], ['鳳梨汁', '卅五'], ['楊桃湯', '廿五'], ['紅豆冰', '三十'], ['木瓜牛奶', '四十']];
  const fs = Math.max(15, Math.min(30, h * 0.03)), pw = fs * 1.9, gap = pw * 1.5;
  const count = Math.max(2, Math.min(items.length, Math.floor(w * 0.6 / gap)));
  const top = Math.max(76, h * 0.13);
  if (h > 460) for (let i = 0; i < count; i++) {
    const x = w / 2 + (i - (count - 1) / 2) * gap, ph = fs * 7.6;
    g.save(); g.translate(x, top); g.rotate((rng() - 0.5) * 0.05);
    g.fillStyle = 'rgba(30,60,50,.16)'; g.fillRect(-pw / 2 + 4, 5, pw, ph);
    g.fillStyle = i % 2 ? '#f6ecd0' : '#f3ddd2'; g.fillRect(-pw / 2, 0, pw, ph);
    g.fillStyle = 'rgba(150,45,38,.62)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${fs}px "DFKai-SB","BiauKai","Kaiti TC","STKaiti",serif`;
    [...items[i][0]].forEach((c, k) => g.fillText(c, 0, fs * (0.9 + k * 1.08)));
    g.fillStyle = 'rgba(40,60,55,.6)'; g.font = `700 ${fs * 0.8}px "DFKai-SB","BiauKai","Kaiti TC","STKaiti",serif`;
    [...items[i][1]].forEach((c, k) => g.fillText(c, 0, fs * (5.55 + k * 0.95)));
    g.restore();
  }
  const sun = g.createLinearGradient(0, 0, w, h);          // 斜斜照進來的午後陽光
  sun.addColorStop(0, 'rgba(255,240,190,.34)'); sun.addColorStop(0.45, 'rgba(255,240,190,.05)'); sun.addColorStop(1, 'rgba(10,45,50,.22)');
  g.fillStyle = sun; g.fillRect(0, 0, w, h);
}


function pile(g, x, y, r, kinds, rng, rows) {              // 一簍水果
  for (let row = 0; row < rows; row++) for (let i = 0; i < kinds.n - row; i++) {
    const k = kinds.list[Math.floor(rng() * kinds.list.length)];
    g.save(); g.translate(x + (i - (kinds.n - row - 1) / 2) * r * 1.75, y - row * r * 1.45); g.rotate((rng() - 0.5) * 0.9); g.scale(r, r); OUTSIDE_ART(g, k); g.restore();
  }
}
// 巷口水果攤：早上的街口、條紋遮雨棚、木箱上一簍一簍的水果
function stall(g, w, h) {
  const rng = makeRng(5), floor = h - counterHeight(h), s = Math.min(w, h);
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#cfe3e6'); sky.addColorStop(0.7, '#eef0dc'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  for (let x = -20, i = 0; x < w; i++) {                   // 對街的老公寓
    const bw = s * (0.22 + rng() * 0.14), bh = h * (0.4 + rng() * 0.2), top = floor - bh;
    g.fillStyle = ['#c3cfc4', '#d2cdb9', '#bccac9'][i % 3]; g.fillRect(x, top, bw, bh);
    for (let y = top + s * 0.05; y < floor - s * 0.1; y += s * 0.12) for (let k = 0; k < 2; k++) {
      const wx = x + bw * (0.14 + k * 0.44), ww = bw * 0.3, wh = s * 0.065;
      g.fillStyle = '#9fb4b1'; g.fillRect(wx, y, ww, wh);
      g.strokeStyle = '#dfe3d6'; g.lineWidth = 2; g.beginPath(); for (let q = 0; q <= 4; q++) { g.moveTo(wx + ww * q / 4, y); g.lineTo(wx + ww * q / 4, y + wh); } g.stroke();
    }
    x += bw + 3;
  }
  const n = Math.max(6, Math.round(w / 74)), aw = w / n, ah = Math.max(64, h * 0.12);
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? '#f5f1e2' : '#6aa074'; g.fillRect(i * aw, 0, aw + 1, ah);
    g.beginPath(); g.arc((i + 0.5) * aw, ah, aw / 2, 0, Math.PI); g.fill();
  }
  g.fillStyle = 'rgba(30,60,50,.12)'; g.fillRect(0, ah - 8, w, 8);
  const boxes = Math.max(2, Math.round(w / 250)), bw = w / boxes, bh = h * 0.1, r = Math.min(bw * 0.115, h * 0.05);
  const sets = [['orange', 'orange', 'lemon'], ['guava', 'waxapple'], ['apple', 'peach'], ['mango', 'papaya'], ['kiwi', 'passionfruit'], ['pineapple'], ['mangosteen', 'pomegranate']];
  for (let i = 0; i < boxes; i++) {
    const x = (i + 0.5) * bw; pile(g, x, floor - bh - r * 0.5, r, { n: 4, list: sets[i % sets.length] }, rng, 2);
    g.fillStyle = '#b48a56'; g.fillRect(x - bw * 0.45, floor - bh, bw * 0.9, bh); g.fillStyle = 'rgba(80,50,20,.28)';
    for (let k = 1; k < 3; k++) g.fillRect(x - bw * 0.45, floor - bh + bh * k / 3, bw * 0.9, 3);
    g.fillRect(x - bw * 0.45, floor - bh, 5, bh); g.fillRect(x + bw * 0.45 - 5, floor - bh, 5, bh);
  }
  g.fillStyle = 'rgba(232,240,228,.42)'; g.fillRect(0, ah + aw / 2, w, h);        // 退到後面，不搶前景
}
// 夜市果汁攤：深藍夜色、燈串、招牌與果汁桶
function market(g, w, h) {
  const rng = makeRng(9), floor = h - counterHeight(h), s = Math.min(w, h);
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#1f3350'); sky.addColorStop(0.65, '#3c4f6e'); sky.addColorStop(1, '#6d5b5f'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const signs = [['果汁', '#8e4038'], ['冰品', '#3d7276'], ['芋圓', '#856a34'], ['蔥餅', '#4d6b47'], ['豆花', '#7a4a66'], ['滷味', '#5b5480']];
  const count = Math.max(3, Math.round(w / 210)), gap = w / count;
  for (let i = 0; i < count; i++) {                        // 後排攤位與直式招牌
    const x = gap * i, [text, color] = signs[i % signs.length], th = h * (0.24 + rng() * 0.05), sw = s * 0.085, sx = x + gap * (0.25 + rng() * 0.3), sy = h * (0.2 + rng() * 0.12);
    g.fillStyle = '#2b3950'; g.fillRect(x + 4, floor - th, gap - 8, th); g.fillStyle = '#c99d63'; g.globalAlpha = 0.45; g.fillRect(x + 12, floor - th * 0.72, gap - 24, th * 0.4); g.globalAlpha = 1;
    const m = 8, mw = (gap - 8) / m; for (let k = 0; k < m; k++) { g.fillStyle = k % 2 ? '#b9ad97' : color; g.fillRect(x + 4 + k * mw, floor - th - s * 0.02, mw + 0.5, s * 0.045); }
    g.fillStyle = color; g.fillRect(sx, sy, sw, sw * 2.5); g.strokeStyle = 'rgba(255,225,160,.55)'; g.lineWidth = 3; g.strokeRect(sx + 4, sy + 4, sw - 8, sw * 2.5 - 8);
    g.fillStyle = 'rgba(255,238,205,.75)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${sw * 0.72}px ${KAI}`; [...text].forEach((c, k) => g.fillText(c, sx + sw / 2, sy + sw * (0.75 + k)));
  }
  const y0 = Math.max(72, h * 0.12);
  g.strokeStyle = '#152236'; g.lineWidth = 2;              // 燈串
  for (let i = -1; i < w / 220 + 1; i++) {
    const x = i * 220; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + 110, y0 + 46, x + 220, y0); g.stroke();
    for (let k = 1; k < 5; k++) {
      const u = k / 5, lx = x + 220 * u, ly = y0 + 92 * u * (1 - u) + 7, glow = g.createRadialGradient(lx, ly, 1, lx, ly, 30);
      glow.addColorStop(0, 'rgba(255,214,130,.75)'); glow.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = glow; g.fillRect(lx - 30, ly - 30, 60, 60);
      g.fillStyle = '#ffe7b0'; g.beginPath(); g.arc(lx, ly, 5, 0, 7); g.fill();
    }
  }
  const jars = Math.max(3, Math.round(w / 170)), jw = Math.min(64, w / jars * 0.4), jh = jw * 1.35;
  for (let i = 0; i < jars; i++) {                         // 一排果汁桶
    const x = (i + 0.5) * w / jars; g.fillStyle = 'rgba(225,238,240,.3)'; g.fillRect(x - jw / 2, floor - jh, jw, jh);
    g.fillStyle = ['#c3484f', '#d49a35', '#7f9d44', '#c97534', '#8a4a74'][i % 5]; g.globalAlpha = 0.75; g.fillRect(x - jw / 2 + 4, floor - jh * 0.78, jw - 8, jh * 0.78 - 4); g.globalAlpha = 1;
    g.fillStyle = '#a9b0ae'; g.fillRect(x - jw / 2 - 3, floor - jh - 6, jw + 6, 8);
  }
}
