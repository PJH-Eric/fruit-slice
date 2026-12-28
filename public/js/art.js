// 水果外觀、剖面與場景，全部用程式繪製，沒有外部圖檔。
// 外觀以「基準半徑 = 1」作畫，上下為長軸；剖面畫在半徑 1 的圓內。
import { SHAPES, makeRng } from './rules.js';

const TAU = Math.PI * 2;
export const SPRITE_SPAN = 2.1;   // 外觀圖涵蓋的半徑（要放得下鳳梨葉）
export const FACE_SPAN = 1.06;

export const JUICE = {
  watermelon: ['#e8384a', '#f4636c', '#ff8d8a'],
  pineapple: ['#f2b51d', '#ffd34f', '#ffe68a'],
  starfruit: ['#d9cf3a', '#eee56a', '#f7f2a4'],
  dragonfruit: ['#e23c86', '#f7a9cb', '#ffffff'],
  mango: ['#f59a1c', '#ffb938', '#ffd36b'],
  guava: ['#b9cf6a', '#e6efb8', '#f6f8df'],
  papaya: ['#f0702a', '#fb9045', '#ffb277'],
  kiwi: ['#7fae2c', '#a5cc48', '#d3e58d'],
  apple: ['#e9d49a', '#f5e8bd', '#fff6da'],
  orange: ['#f58a14', '#ffa733', '#ffc66b'],
  lemon: ['#e9d32c', '#f7e85c', '#fdf4a0'],
  peach: ['#f29a7d', '#f9bfa0', '#fde0c4'],
  strawberry: ['#dc2436', '#f0525c', '#f99a9a'],
  avocado: ['#a9bf4c', '#d3dc7e', '#eef0b4'],
  coconut: ['#dfe9ea', '#f3f8f8', '#ffffff'],
  melon: ['#f39a3d', '#fbb765', '#fdd59b'],
  passionfruit: ['#e6a617', '#f8c832', '#7d2b5c'],
  pomegranate: ['#b8142f', '#dd3049', '#f27a86'],
  waxapple: ['#e98a96', '#f8c9ce', '#fff3f3'],
  mangosteen: ['#7a2350', '#f4ecec', '#ffffff'],
  banana: ['#f7d745', '#fff2b8', '#fffbdf'],
  grape: ['#69358f', '#abd18b', '#e3efc2'],
  pear: ['#b9d365', '#e7edc4', '#fffbe5'],
  cherry: ['#a41e35', '#e75564', '#f8a4a4'],
  lychee: ['#e28d93', '#f3e6dc', '#ffffff'],
  longan: ['#c5a16b', '#ead7ab', '#f6efda'],
  blueberry: ['#6a6ca6', '#aebeca', '#e5efdc'],
  persimmon: ['#f38e28', '#ffbb58', '#ffd78a']
};

function canvasOf(px, span) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(px * span * 2);
  const g = c.getContext('2d');
  g.translate(c.width / 2, c.height / 2);
  g.scale(px, px);
  g.lineCap = g.lineJoin = 'round';
  return [c, g];
}
function ellipse(g, rx, ry) { g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); }

// 邊緣變暗，讓水果看起來是圓的
function roundShade(g, a, b, color, strength) {
  g.save();
  g.scale(b, a);
  const s = g.createRadialGradient(0, 0, 0.45, 0, 0, 1);
  s.addColorStop(0, color + '00');
  s.addColorStop(0.7, color + Math.round(strength * 70).toString(16).padStart(2, '0'));
  s.addColorStop(1, color + Math.round(strength * 230).toString(16).padStart(2, '0'));
  g.fillStyle = s;
  g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill();
  g.restore();
}

function stem(g, a) {
  g.strokeStyle = '#6a5226'; g.lineWidth = 0.08; g.beginPath(); g.moveTo(0, -a + 0.03); g.lineTo(0.04, -a - 0.13); g.stroke();
}
function leafAt(g, x, y, len) {
  g.save(); g.translate(x, y); g.rotate(-0.35);
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.4, -len * 0.42, len, -0.02); g.quadraticCurveTo(len * 0.45, len * 0.24, 0, 0);
  g.fillStyle = '#5c9a3c'; g.fill(); g.strokeStyle = '#2f5e25'; g.lineWidth = 0.022; g.stroke();
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -len * 0.08, len * 0.92, -0.02); g.stroke();
  g.restore();
}

// 新增水果沿用原本的手繪陰影與切面材質。
function ovalFruit(g, a, b, light, mid, dark) {
  const fill = g.createRadialGradient(-b * 0.34, -a * 0.42, 0.06, 0, 0, Math.max(a, b));
  fill.addColorStop(0, light); fill.addColorStop(0.52, mid); fill.addColorStop(1, dark);
  ellipse(g, b, a); g.fillStyle = fill; g.fill();
}
function speckles(g, a, b, seed, color, n, size) {
  const rng = makeRng(seed); g.save(); ellipse(g, b, a); g.clip();
  for (let i = 0; i < n; i++) {
    g.fillStyle = color; g.beginPath();
    g.arc((rng() * 2 - 1) * b, (rng() * 2 - 1) * a, size * (0.6 + rng() * 0.8), 0, TAU); g.fill();
  }
  g.restore();
}
function calyx(g, y, radius, color) {
  g.save(); g.translate(0, y); g.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    g.save(); g.rotate(TAU * i / 5); g.beginPath(); g.ellipse(0, -radius * 0.42, radius * 0.28, radius * 0.62, 0, 0, TAU); g.fill(); g.restore();
  }
  g.restore();
}

const OUTSIDE = {
  banana(g, a, b) {
    // 窄背寬腹的彎月形，果柄與果尖留在命中區域附近。
    g.beginPath(); g.moveTo(-b * .22, -a);
    g.bezierCurveTo(b * .88, -a * .80, b * 1.22, -a * .02, b * .64, a * .62);
    g.quadraticCurveTo(b * .12, a * 1.03, -b * .68, a * .91);
    g.lineTo(-b * .79, a * .72);
    g.bezierCurveTo(b * .31, a * .22, b * .49, -a * .40, -b * .36, -a * .88);
    g.closePath();
    const f = g.createLinearGradient(-b, 0, b, 0);
    [[0, '#b9a92b'], [.35, '#ffe56a'], [.65, '#f8ce39'], [1, '#ca9221']].forEach(([x,c]) => f.addColorStop(x,c));
    g.fillStyle = f; g.fill(); g.strokeStyle = '#b98b24'; g.lineWidth = .025; g.stroke();
    g.strokeStyle = '#e9ad2b'; g.lineWidth = .038; g.beginPath(); g.moveTo(-b*.26,-a*.85); g.bezierCurveTo(b*.72,-a*.25,b*.8,a*.44,-b*.66,a*.84); g.stroke();
    g.fillStyle = '#7f7434'; g.fillRect(-b*.31,-a*1.07,b*.19,a*.16); g.fillStyle = '#705121'; g.beginPath(); g.ellipse(-b*.72,a*.82,.07,.095,-.6,0,TAU); g.fill();
  },
  grape(g, a, b) {
    ovalFruit(g,a,b,'#c3a1db','#7951a2','#352051'); speckles(g,a,b,83,'#e0cbe733',80,.024); stem(g,a);
  },
  pear(g, a, b) {
    g.beginPath(); g.moveTo(0,-a);
    g.bezierCurveTo(b*.48,-a,b*.35,-a*.32,b*.84,a*.02);
    g.bezierCurveTo(b*1.17,a*.44,b*.66,a,0,a);
    g.bezierCurveTo(-b*.66,a,-b*1.17,a*.44,-b*.84,a*.02);
    g.bezierCurveTo(-b*.35,-a*.32,-b*.48,-a,0,-a); g.closePath();
    const f = g.createRadialGradient(-.3,-.3,.04,0,0,a); f.addColorStop(0,'#e7eb85'); f.addColorStop(.6,'#b5cb5b'); f.addColorStop(1,'#718a30'); g.fillStyle=f; g.fill();
    g.save(); g.clip(); speckles(g,a,b,89,'#816f3988',95,.017); g.restore(); stem(g,a); leafAt(g,.04,-a*.98,.46);
  },
  cherry(g,a,b) {
    ovalFruit(g,a,b,'#f7a1a0','#c53248','#650b25');
    g.strokeStyle='#657b29'; g.lineWidth=.065; g.beginPath();g.moveTo(0,-a+.08);g.quadraticCurveTo(-.15,-a-.38,.15,-a-.68);g.stroke();leafAt(g,.14,-a-.68,.42);
  },
  lychee(g,a,b) {
    ovalFruit(g,a,b,'#f4ac9a','#d95862','#892c43');
    const rng=makeRng(97);g.save();ellipse(g,b,a);g.clip();
    for(let i=0;i<190;i++){const x=(rng()*2-1)*b,y=(rng()*2-1)*a;g.beginPath();g.ellipse(x,y,.068,.045,rng()*TAU,0,TAU);g.fillStyle=i%2?'#ef9a9255':'#842e3a55';g.fill();}g.restore();stem(g,a);
  },
  longan(g,a,b) {
    ovalFruit(g,a,b,'#f2d6a1','#c2975b','#78502e');speckles(g,a,b,101,'#74512f66',175,.018);stem(g,a);
  },
  blueberry(g,a,b) {
    ovalFruit(g,a,b,'#9eb9d9','#60749d','#263555');speckles(g,a,b,103,'#d8e6ef44',110,.027);calyx(g,-a*.79,.31,'#34446a');
  },
  persimmon(g,a,b) {
    ovalFruit(g,a,b,'#ffd885','#ef972f','#bc531c');
    calyx(g,-a*.86,.52,'#59783b');stem(g,a);
  },
  strawberry(g, a, b) {
    g.beginPath(); g.moveTo(0, -a * 0.86);
    g.bezierCurveTo(b * 0.7, -a * 1.08, b * 1.15, -a * 0.6, b * 0.92, -a * 0.02);
    g.bezierCurveTo(b * 0.7, a * 0.55, b * 0.3, a, 0, a);
    g.bezierCurveTo(-b * 0.3, a, -b * 0.7, a * 0.55, -b * 0.92, -a * 0.02);
    g.bezierCurveTo(-b * 1.15, -a * 0.6, -b * 0.7, -a * 1.08, 0, -a * 0.86); g.closePath();
    g.fillStyle = '#dd2536'; g.fill(); g.save(); g.clip(); roundShade(g, a, b, '#780a1c', 0.55);
    for (let r = 0; r < 8; r++) for (let c = -3; c <= 3; c++) {
      const x = (c + (r % 2) * 0.5) * 0.27, y = -a * 0.68 + r * 0.22;
      g.fillStyle = '#8d1020'; g.beginPath(); g.ellipse(x, y, 0.036, 0.05, 0, 0, TAU); g.fill();
      g.fillStyle = '#f7d777'; g.beginPath(); g.ellipse(x, y + 0.008, 0.022, 0.036, 0, 0, TAU); g.fill();
    }
    g.restore();
    for (let i = -3; i <= 3; i++) { g.save(); g.translate(0, -a * 0.84); g.rotate(i * 0.44); g.beginPath(); g.moveTo(-0.07, 0); g.quadraticCurveTo(-0.13, 0.26, 0.02, 0.46 - Math.abs(i) * 0.02); g.quadraticCurveTo(0.14, 0.24, 0.07, 0); g.fillStyle = i % 2 ? '#4c8f36' : '#69ab46'; g.fill(); g.strokeStyle = '#2f6326'; g.lineWidth = 0.016; g.stroke(); g.restore(); }
    g.strokeStyle = '#5b8f3a'; g.lineWidth = 0.08; g.beginPath(); g.moveTo(0, -a * 0.84); g.lineTo(0.05, -a * 1.12); g.stroke();
  },
  avocado(g, a, b) {
    g.beginPath(); g.moveTo(0, -a);
    g.bezierCurveTo(b * 0.55, -a, b * 0.62, -a * 0.35, b * 0.9, a * 0.05);
    g.bezierCurveTo(b * 1.2, a * 0.55, b * 0.6, a, 0, a);
    g.bezierCurveTo(-b * 0.6, a, -b * 1.2, a * 0.55, -b * 0.9, a * 0.05);
    g.bezierCurveTo(-b * 0.62, -a * 0.35, -b * 0.55, -a, 0, -a); g.closePath();
    g.fillStyle = '#3f6b2c'; g.fill(); g.save(); g.clip();
    const rng = makeRng(61);
    for (let i = 0; i < 220; i++) { g.fillStyle = rng() < 0.55 ? '#5f8f3f99' : '#24451c99'; g.beginPath(); g.arc((rng() - 0.5) * 2, (rng() - 0.5) * 2.5, 0.014 + rng() * 0.024, 0, TAU); g.fill(); }
    roundShade(g, a, b, '#10260d', 0.65); g.restore(); stem(g, a);
  },
  coconut(g, a, b) {
    ellipse(g, b, a); g.fillStyle = '#7b5230'; g.fill(); g.save(); g.clip();
    const rng = makeRng(67);
    for (let i = 0; i < 330; i++) { const x = (rng() - 0.5) * 2.1, y = (rng() - 0.5) * 2.1, l = 0.12 + rng() * 0.2; g.strokeStyle = ['#a77a4c99', '#54341b99', '#c29a6a77'][i % 3]; g.lineWidth = 0.018; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x * 1.03 + 0.02, y + l / 2, x * 0.98, y + l); g.stroke(); }
    roundShade(g, a, b, '#2a1609', 0.7);
    for (const [x, y] of [[-0.17, -0.5], [0.17, -0.5], [0, -0.23]]) { g.fillStyle = '#2a170b'; g.beginPath(); g.ellipse(x, y, 0.09, 0.1, 0, 0, TAU); g.fill(); g.strokeStyle = '#a77a4c'; g.lineWidth = 0.02; g.stroke(); }
    g.restore();
    g.strokeStyle = '#8f6539'; g.lineWidth = 0.02; for (let i = 0; i < 30; i++) { const t = rng() * TAU; g.beginPath(); g.moveTo(Math.cos(t) * b * 0.98, Math.sin(t) * a * 0.98); g.lineTo(Math.cos(t + 0.06) * b * 1.06, Math.sin(t + 0.06) * a * 1.06); g.stroke(); }
  },
  melon(g, a, b) {
    ellipse(g, b, a); g.fillStyle = '#b9b77a'; g.fill(); g.save(); g.clip();
    const rng = makeRng(71); g.strokeStyle = '#ece5bf'; g.lineWidth = 0.032;      // 哈密瓜的網紋
    for (let i = 0; i < 74; i++) { let x = (rng() - 0.5) * 2, y = (rng() - 0.5) * 2.2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rng() - 0.5) * 0.36; y += (rng() - 0.5) * 0.36; g.lineTo(x, y); } g.stroke(); }
    g.strokeStyle = '#8c935699'; g.lineWidth = 0.06; for (const x of [-0.75, -0.3, 0.3, 0.75]) { g.beginPath(); g.moveTo(0, -a); g.quadraticCurveTo(x * b * 1.9, 0, 0, a); g.stroke(); }
    roundShade(g, a, b, '#515220', 0.65); g.restore();
    g.strokeStyle = '#7c7b43'; g.lineWidth = 0.1; g.beginPath(); g.moveTo(0, -a + 0.03); g.lineTo(0, -a - 0.13); g.moveTo(-0.17, -a - 0.13); g.lineTo(0.17, -a - 0.15); g.stroke();
  },
  passionfruit(g, a, b) {
    ellipse(g, b, a); g.fillStyle = '#6b2350'; g.fill(); g.save(); g.clip();
    const rng = makeRng(73);
    for (let i = 0; i < 110; i++) { g.fillStyle = rng() < 0.5 ? '#94447899' : '#4a123699'; g.beginPath(); g.arc((rng() - 0.5) * 2, (rng() - 0.5) * 2, 0.012 + rng() * 0.03, 0, TAU); g.fill(); }
    g.strokeStyle = '#421030aa'; g.lineWidth = 0.022; for (let i = 0; i < 12; i++) { const x = (rng() - 0.5) * 1.4, y = (rng() - 0.5) * 1.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 0.1, y + 0.07, x + 0.2, y - 0.02); g.stroke(); }
    roundShade(g, a, b, '#220518', 0.7); g.restore();
    g.fillStyle = '#6f8a3a'; g.beginPath(); for (let i = 0; i < 10; i++) { const t = i / 10 * TAU, r = i % 2 ? 0.06 : 0.17; g.lineTo(Math.cos(t) * r, -a * 0.94 + Math.sin(t) * r * 0.5); } g.fill(); stem(g, a);
  },
  pomegranate(g, a, b) {
    g.beginPath(); g.moveTo(-0.2, -a * 0.86); g.lineTo(-0.3, -a * 1.28); g.lineTo(-0.13, -a * 1.12); g.lineTo(0, -a * 1.34); g.lineTo(0.13, -a * 1.12); g.lineTo(0.3, -a * 1.28); g.lineTo(0.2, -a * 0.86); g.closePath(); g.fillStyle = '#c0392d'; g.fill(); g.strokeStyle = '#7b1a1a'; g.lineWidth = 0.025; g.stroke();
    g.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90 * TAU, r = 1 + 0.022 * Math.cos(t * 6); g.lineTo(Math.cos(t) * b * r, Math.sin(t) * a * r); }
    g.fillStyle = '#cb3a34'; g.fill(); g.save(); g.clip();
    const rng = makeRng(79);
    for (let i = 0; i < 60; i++) { g.fillStyle = rng() < 0.5 ? '#e8885a55' : '#8f191f55'; g.beginPath(); g.ellipse((rng() - 0.5) * 2, (rng() - 0.5) * 2, 0.03 + rng() * 0.1, 0.03 + rng() * 0.07, rng() * 3, 0, TAU); g.fill(); }
    roundShade(g, a, b, '#5d0b14', 0.6); g.restore();
  },
  waxapple(g, a, b) {
    g.beginPath(); g.moveTo(0, -a);                        // 蓮霧：上窄下寬的鈴鐺形
    g.bezierCurveTo(b * 0.45, -a, b * 0.5, -a * 0.5, b * 0.8, -a * 0.02);
    g.bezierCurveTo(b * 1.12, a * 0.5, b * 1.05, a * 0.86, b * 0.62, a * 0.92);
    g.quadraticCurveTo(b * 0.34, a * 0.8, 0, a * 0.93); g.quadraticCurveTo(-b * 0.34, a * 0.8, -b * 0.62, a * 0.92);
    g.bezierCurveTo(-b * 1.05, a * 0.86, -b * 1.12, a * 0.5, -b * 0.8, -a * 0.02);
    g.bezierCurveTo(-b * 0.5, -a * 0.5, -b * 0.45, -a, 0, -a); g.closePath();
    const f = g.createLinearGradient(0, -a, 0, a); f.addColorStop(0, '#f2b3b4'); f.addColorStop(0.35, '#df5566'); f.addColorStop(1, '#a81a33');
    g.fillStyle = f; g.fill(); g.save(); g.clip();
    for (const x of [-0.6, -0.2, 0.25, 0.65]) { g.strokeStyle = '#ffd9d944'; g.lineWidth = 0.07; g.beginPath(); g.moveTo(x * 0.3, -a); g.quadraticCurveTo(x * 0.6, 0, x * 1.2, a); g.stroke(); }
    roundShade(g, a, b, '#5f0a1c', 0.5); g.restore();
    g.fillStyle = '#6e1524'; g.beginPath(); g.ellipse(0, a * 0.87, 0.22, 0.07, 0, 0, TAU); g.fill(); stem(g, a);
  },
  mangosteen(g, a, b) {
    ellipse(g, b, a); g.fillStyle = '#4b1a35'; g.fill(); g.save(); g.clip();
    const rng = makeRng(83); for (let i = 0; i < 50; i++) { g.fillStyle = rng() < 0.5 ? '#74345577' : '#2c0c1f77'; g.beginPath(); g.ellipse((rng() - 0.5) * 2, (rng() - 0.5) * 2, 0.04 + rng() * 0.12, 0.03 + rng() * 0.05, rng() * 3, 0, TAU); g.fill(); }
    roundShade(g, a, b, '#19040f', 0.7); g.restore();
    for (const [x, r, c] of [[-0.42, -0.35, '#8fae4c'], [0.42, 0.35, '#8fae4c'], [-0.17, -0.1, '#a9c55f'], [0.19, 0.12, '#a9c55f']]) { g.save(); g.translate(x, -a * 0.76); g.rotate(r); g.beginPath(); g.ellipse(0, 0, 0.27, 0.19, 0, 0, TAU); g.fillStyle = c; g.fill(); g.strokeStyle = '#55722c'; g.lineWidth = 0.022; g.stroke(); g.restore(); }
    g.strokeStyle = '#5b4a22'; g.lineWidth = 0.12; g.beginPath(); g.moveTo(0, -a * 0.86); g.lineTo(0.03, -a * 1.2); g.stroke();
  },

  mango(g, a, b) {
    const f = g.createLinearGradient(-b, -a, b, a);
    f.addColorStop(0, '#d8402f'); f.addColorStop(0.32, '#ee7d2c'); f.addColorStop(0.62, '#f7b52f'); f.addColorStop(1, '#c9b536');
    g.beginPath(); g.moveTo(-0.05, -a);
    g.bezierCurveTo(b * 1.1, -a * 1.02, b * 1.18, a * 0.25, b * 0.62, a * 0.78);
    g.bezierCurveTo(b * 0.3, a * 1.08, -b * 0.35, a * 1.04, -b * 0.72, a * 0.6);
    g.bezierCurveTo(-b * 1.22, a * 0.02, -b * 0.95, -a * 0.95, -0.05, -a); g.closePath();
    g.fillStyle = f; g.fill(); g.save(); g.clip();
    const rng = makeRng(31); g.fillStyle = '#fbe08a88';
    for (let i = 0; i < 90; i++) { g.beginPath(); g.arc((rng() - 0.5) * 2 * b, (rng() - 0.5) * 2 * a, 0.012, 0, TAU); g.fill(); }
    roundShade(g, a * 1.03, b * 1.05, '#7c2c10', 0.6); g.restore();
    stem(g, a);
  },
  guava(g, a, b) {
    const pts = [], rng = makeRng(13);
    for (let i = 0; i < 26; i++) pts.push(1 + (rng() - 0.5) * 0.05);
    g.beginPath();
    for (let i = 0; i <= 130; i++) {
      const u = i / 130 * 26, k = Math.floor(u) % 26, m = u % 1, s = m * m * (3 - 2 * m), r = pts[k] * (1 - s) + pts[(k + 1) % 26] * s, t = i / 130 * TAU;
      g.lineTo(Math.cos(t) * b * r, Math.sin(t) * a * r);
    }
    g.closePath(); g.fillStyle = '#a5c94e'; g.fill(); g.save(); g.clip();
    for (let i = 0; i < 46; i++) {                        // 凹凸的果皮
      const x = (rng() - 0.5) * 1.8, y = (rng() - 0.5) * 1.9, s = 0.08 + rng() * 0.1;
      g.fillStyle = '#7da33499'; g.beginPath(); g.arc(x + 0.03, y + 0.03, s, 0, TAU); g.fill();
      g.fillStyle = '#c3dd77aa'; g.beginPath(); g.arc(x, y, s * 0.8, 0, TAU); g.fill();
    }
    roundShade(g, a, b, '#3f6318', 0.65); g.restore();
    g.fillStyle = '#6c5a2d'; g.beginPath(); for (let i = 0; i < 10; i++) { const t = i / 10 * TAU, r = i % 2 ? 0.05 : 0.13; g.lineTo(Math.cos(t) * r, a * 0.9 + Math.sin(t) * r * 0.5); } g.fill();
    stem(g, a);
  },
  papaya(g, a, b) {
    g.beginPath(); g.moveTo(0, -a);
    g.bezierCurveTo(b * 0.62, -a * 0.98, b * 0.72, -a * 0.35, b * 0.96, a * 0.12);
    g.bezierCurveTo(b * 1.15, a * 0.62, b * 0.5, a * 0.98, 0, a);
    g.bezierCurveTo(-b * 0.5, a * 0.98, -b * 1.15, a * 0.62, -b * 0.96, a * 0.12);
    g.bezierCurveTo(-b * 0.72, -a * 0.35, -b * 0.62, -a * 0.98, 0, -a); g.closePath();
    const f = g.createLinearGradient(0, -a, 0, a);
    f.addColorStop(0, '#5f9438'); f.addColorStop(0.35, '#b9b13a'); f.addColorStop(0.7, '#f0a02f'); f.addColorStop(1, '#ea7d22');
    g.fillStyle = f; g.fill(); g.save(); g.clip();
    for (const x of [-0.5, 0, 0.5]) { g.strokeStyle = '#ffffff26'; g.lineWidth = 0.09; g.beginPath(); g.moveTo(0, -a); g.quadraticCurveTo(x * b * 1.7, 0.2, 0, a); g.stroke(); }
    roundShade(g, a, b, '#6a3a0c', 0.6); g.restore(); stem(g, a);
  },
  kiwi(g, a, b) {
    const rng = makeRng(17);
    g.strokeStyle = '#8a6a3c'; g.lineWidth = 0.016;
    for (let i = 0; i < 90; i++) { const t = rng() * TAU, l = 1.035 + rng() * 0.035; g.beginPath(); g.moveTo(Math.cos(t) * b * 0.96, Math.sin(t) * a * 0.96); g.lineTo(Math.cos(t + 0.05) * b * l, Math.sin(t + 0.05) * a * l); g.stroke(); }
    ellipse(g, b, a); g.fillStyle = '#96733f'; g.fill(); g.save(); g.clip();
    for (let i = 0; i < 420; i++) { const x = (rng() - 0.5) * 2 * b, y = (rng() - 0.5) * 2 * a; g.strokeStyle = rng() < 0.5 ? '#b99860aa' : '#6d5028aa'; g.lineWidth = 0.014; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.02, y + 0.07); g.stroke(); }
    roundShade(g, a, b, '#3b280f', 0.7); g.restore();
    g.fillStyle = '#4d3818'; g.beginPath(); g.ellipse(0, -a * 0.95, 0.12, 0.05, 0, 0, TAU); g.fill();
  },
  apple(g, a, b) {
    g.beginPath(); g.moveTo(0, -a * 0.8);
    g.bezierCurveTo(b * 0.4, -a * 1.12, b * 1.05, -a * 0.95, b, -a * 0.1);
    g.bezierCurveTo(b * 0.97, a * 0.62, b * 0.5, a * 1.08, 0, a * 0.9);
    g.bezierCurveTo(-b * 0.5, a * 1.08, -b * 0.97, a * 0.62, -b, -a * 0.1);
    g.bezierCurveTo(-b * 1.05, -a * 0.95, -b * 0.4, -a * 1.12, 0, -a * 0.8); g.closePath();
    g.fillStyle = '#cf2b2b'; g.fill(); g.save(); g.clip();
    const rng = makeRng(19);
    for (let i = 0; i < 34; i++) { const x = (rng() - 0.5) * 2; g.strokeStyle = rng() < 0.6 ? '#f0a04a2e' : '#8f141a22'; g.lineWidth = 0.02 + rng() * 0.02; g.beginPath(); g.moveTo(x * 0.3, -a * 0.8); g.quadraticCurveTo(x * 1.35, 0, x * 0.55, a); g.stroke(); }
    roundShade(g, a, b, '#5e0912', 0.6);
    g.fillStyle = '#6b1416'; g.beginPath(); g.ellipse(0, -a * 0.8, 0.26, 0.09, 0, 0, TAU); g.fill(); g.restore();
    g.strokeStyle = '#5b3a1c'; g.lineWidth = 0.07; g.beginPath(); g.moveTo(0, -a * 0.8); g.quadraticCurveTo(0.02, -a * 1.1, 0.12, -a * 1.28); g.stroke();
    leafAt(g, 0.08, -a * 1.05, 0.5);
  },
  orange(g, a, b) {
    ellipse(g, b, a); g.fillStyle = '#f5921e'; g.fill(); g.save(); g.clip();
    const rng = makeRng(29);
    for (let i = 0; i < 260; i++) { const t = rng() * TAU, r = Math.sqrt(rng()); g.fillStyle = rng() < 0.5 ? '#d9700e88' : '#ffc26688'; g.beginPath(); g.arc(Math.cos(t) * r * b, Math.sin(t) * r * a, 0.017, 0, TAU); g.fill(); }
    roundShade(g, a, b, '#8f3c04', 0.55); g.restore();
    g.fillStyle = '#5d7a2c'; g.beginPath(); for (let i = 0; i < 10; i++) { const t = i / 10 * TAU, r = i % 2 ? 0.05 : 0.12; g.lineTo(Math.cos(t) * r, -a * 0.9 + Math.sin(t) * r * 0.6); } g.fill();
    leafAt(g, 0.04, -a * 0.93, 0.6);
  },
  lemon(g, a, b) {
    g.beginPath(); g.moveTo(0, -a * 1.08);
    g.bezierCurveTo(b * 0.22, -a * 1.02, b * 0.18, -a * 0.9, b * 0.42, -a * 0.8);
    g.bezierCurveTo(b * 1.2, -a * 0.42, b * 1.2, a * 0.42, b * 0.42, a * 0.8);
    g.bezierCurveTo(b * 0.18, a * 0.92, b * 0.2, a * 1.04, 0, a * 1.08);
    g.bezierCurveTo(-b * 0.2, a * 1.04, -b * 0.18, a * 0.92, -b * 0.42, a * 0.8);
    g.bezierCurveTo(-b * 1.2, a * 0.42, -b * 1.2, -a * 0.42, -b * 0.42, -a * 0.8);
    g.bezierCurveTo(-b * 0.18, -a * 0.9, -b * 0.22, -a * 1.02, 0, -a * 1.08); g.closePath();
    g.fillStyle = '#f4dc3a'; g.fill(); g.save(); g.clip();
    const rng = makeRng(37);
    for (let i = 0; i < 200; i++) { g.fillStyle = rng() < 0.5 ? '#d3b41e88' : '#fff39a99'; g.beginPath(); g.arc((rng() - 0.5) * 2, (rng() - 0.5) * 2.3, 0.017, 0, TAU); g.fill(); }
    roundShade(g, a * 1.08, b * 1.02, '#85700c', 0.6); g.restore();
  },
  peach(g, a, b) {
    g.beginPath(); g.moveTo(0, -a * 0.88);
    g.bezierCurveTo(b * 0.5, -a * 1.12, b * 1.08, -a * 0.7, b, a * 0.02);
    g.bezierCurveTo(b * 0.94, a * 0.62, b * 0.4, a * 0.88, 0, a * 1.04);
    g.bezierCurveTo(-b * 0.4, a * 0.88, -b * 0.94, a * 0.62, -b, a * 0.02);
    g.bezierCurveTo(-b * 1.08, -a * 0.7, -b * 0.5, -a * 1.12, 0, -a * 0.88); g.closePath();
    const f = g.createRadialGradient(-0.35, -0.2, 0.1, 0, 0, 1.15);
    f.addColorStop(0, '#fbd3a0'); f.addColorStop(0.45, '#f6a98f'); f.addColorStop(1, '#dc5a6c');
    g.fillStyle = f; g.fill(); g.save(); g.clip(); roundShade(g, a, b, '#8f2440', 0.45);
    g.strokeStyle = '#b63f5599'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(0, -a * 0.88); g.bezierCurveTo(0.34, -0.4, 0.3, 0.45, 0, a * 1.02); g.stroke(); g.restore();
    stem(g, a * 0.86); leafAt(g, 0.04, -a * 0.9, 0.62);
  },

  dragonfruit(g, a, b) {
    const flap = (x, y, ang, len, w) => {                 // 帶綠尖的鱗片
      g.save(); g.translate(x, y); g.rotate(ang);
      g.beginPath(); g.moveTo(-w, 0); g.quadraticCurveTo(-w * 0.9, -len * 0.55, w * 0.25, -len);
      g.quadraticCurveTo(w * 1.1, -len * 0.45, w, 0); g.closePath();
      const f = g.createLinearGradient(0, 0, 0, -len);
      f.addColorStop(0, '#d42f77'); f.addColorStop(0.45, '#e8649a'); f.addColorStop(1, '#8dbb45');
      g.fillStyle = f; g.fill(); g.strokeStyle = '#8f1c50'; g.lineWidth = 0.018; g.stroke();
      g.restore();
    };
    for (let i = -2; i <= 2; i++) flap(i * 0.13, -a + 0.12, i * 0.34, 0.5 - Math.abs(i) * 0.05, 0.1);
    for (const y of [-0.5, 0, 0.45]) for (const d of [-1, 1]) flap(d * b * Math.sqrt(1 - y * y / a / a) * 0.92, y, d * 0.75, 0.38, 0.13);
    ellipse(g, b, a);
    const f = g.createLinearGradient(0, -a, 0, a);
    f.addColorStop(0, '#ea4f90'); f.addColorStop(1, '#cf2670');
    g.fillStyle = f; g.fill();
    for (const [y, xs] of [[0.7, [-0.3, 0.3]], [0.35, [-0.55, 0, 0.55]], [-0.05, [-0.3, 0.3]], [-0.42, [-0.5, 0, 0.5]]]) for (const x of xs) flap(x * b, y + 0.2, x * 0.7, 0.5, 0.17);
    g.save(); ellipse(g, b, a); g.clip(); roundShade(g, a, b, '#6d0f3c', 0.6); g.restore();
  },

  hive(g, a, b) {
    const spikes = 22;                                    // 鋸齒外框：不看顏色也分得出來
    g.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const t = i / spikes * Math.PI, k = i % 2 ? 0.95 : 1.13;
      g.lineTo(Math.cos(t) * b * k, Math.sin(t) * a * k);
    }
    g.closePath(); g.fillStyle = '#231a12'; g.fill();
    g.save(); ellipse(g, b * 0.94, a * 0.94); g.clip();
    for (let i = 0; i < 7; i++) {
      g.fillStyle = i % 2 ? '#2b2016' : '#f3b61f';
      g.beginPath(); g.ellipse(0, -a * 1.1 + i * a * 0.345, b * 1.3, a * 0.32, 0, 0, TAU); g.fill();
      g.fillRect(-2, -a * 1.1 + i * a * 0.345, 4, 3);
    }
    roundShade(g, a, b, '#3a1d05', 0.6);
    g.restore();
    g.beginPath(); g.ellipse(0, a * 0.3, b * 0.27, a * 0.24, 0, 0, TAU); g.fillStyle = '#120b06'; g.fill();
    g.strokeStyle = '#fbe29a'; g.lineWidth = 0.05; g.stroke();
  },

  watermelon(g, a, b) {
    const rng = makeRng(7);
    g.save();
    ellipse(g, b, a); g.clip();
    g.fillStyle = '#7db64a'; g.fillRect(-2, -2, 4, 4);
    for (let i = -3; i <= 3; i++) {                       // 鋸齒狀深色條紋，沿經線彎曲
      const lon = i * 0.46;
      const left = [], right = [];
      for (let k = 0; k <= 26; k++) {
        const v = -1 + k / 13, w = Math.sqrt(Math.max(0, 1 - v * v));
        const wide = (0.105 + rng() * 0.075) * (0.35 + w);
        left.push([Math.sin(lon - wide) * w * b, v * a]);
        right.push([Math.sin(lon + wide) * w * b, v * a]);
      }
      g.beginPath();
      left.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
      right.reverse().forEach(([x, y]) => g.lineTo(x, y));
      g.closePath();
      g.fillStyle = '#1f5b2c'; g.fill();
    }
    roundShade(g, a, b, '#0c3318', 0.8);
    g.restore();
    g.strokeStyle = '#6d7a35'; g.lineWidth = 0.09;
    g.beginPath(); g.moveTo(0, -a + 0.03); g.quadraticCurveTo(0.02, -a - 0.13, 0.13, -a - 0.18); g.stroke();
  },

  pineapple(g, a, b) {
    const leaf = (ang, len, w, color) => {
      g.save(); g.translate(0, -a + 0.12); g.rotate(ang);
      g.beginPath(); g.moveTo(-w, 0);
      g.quadraticCurveTo(-w * 1.1, -len * 0.55, 0.05 * Math.sign(ang), -len);
      g.quadraticCurveTo(w * 1.1, -len * 0.5, w, 0);
      g.closePath(); g.fillStyle = color; g.fill();
      g.strokeStyle = '#1e4d2b'; g.lineWidth = 0.018; g.stroke();
      g.restore();
    };
    [[-0.95, 0.5], [0.95, 0.5], [-0.62, 0.66], [0.62, 0.66], [-0.3, 0.78], [0.3, 0.78]].forEach(([r, l]) => leaf(r, l, 0.12, '#3f8443'));
    [[-0.72, 0.36], [0.72, 0.36], [-0.4, 0.5], [0.4, 0.5], [-0.12, 0.62], [0.14, 0.6]].forEach(([r, l]) => leaf(r, l, 0.11, '#69a84c'));
    g.save();
    ellipse(g, b, a); g.clip();
    g.fillStyle = '#8a4f14'; g.fillRect(-2, -2, 4, 4);
    const rows = 13;
    for (let r = 0; r <= rows; r++) {
      const v = -1 + (r / rows) * 2, w = Math.sqrt(Math.max(0.04, 1 - v * v));
      const hh = (a * 2 / rows) * 0.98;
      for (let c = -4; c <= 4; c++) {
        const lon = (c + (r % 2 ? 0.5 : 0)) * 0.44;
        if (Math.abs(lon) > 1.6) continue;
        const x = Math.sin(lon) * w * b, y = v * a, ww = 0.22 * Math.max(0.18, Math.cos(lon)) * (0.45 + w * 0.55);
        g.beginPath(); g.moveTo(x, y - hh); g.lineTo(x + ww, y); g.lineTo(x, y + hh); g.lineTo(x - ww, y); g.closePath();
        const f = g.createLinearGradient(x, y - hh, x, y + hh);
        f.addColorStop(0, '#f7c64a'); f.addColorStop(0.55, '#e29a25'); f.addColorStop(1, '#b96a17');
        g.fillStyle = f; g.fill();
        g.strokeStyle = '#8a4f14'; g.lineWidth = 0.022; g.stroke();
        g.beginPath(); g.moveTo(x - ww * 0.3, y + 0.01); g.lineTo(x, y - hh * 0.42); g.lineTo(x + ww * 0.3, y + 0.01); g.closePath();
        g.fillStyle = '#7a4a1b'; g.fill();
      }
    }
    roundShade(g, a, b, '#6b3208', 0.75);
    g.restore();
  },

  starfruit(g, a, b) {
    const body = () => {
      g.beginPath(); g.moveTo(0, -a);
      g.bezierCurveTo(b * 0.75, -a * 0.95, b * 1.08, -a * 0.4, b, 0.05);
      g.bezierCurveTo(b * 0.95, a * 0.55, b * 0.5, a * 0.86, 0, a);
      g.bezierCurveTo(-b * 0.5, a * 0.86, -b * 0.95, a * 0.55, -b, 0.05);
      g.bezierCurveTo(-b * 1.08, -a * 0.4, -b * 0.75, -a * 0.95, 0, -a);
      g.closePath();
    };
    g.save();
    body(); g.clip();
    const base = g.createLinearGradient(-b, 0, b, 0);        // 稜面一亮一暗，看得出五角柱
    [[0, '#a9a92a'], [0.13, '#dccd3e'], [0.28, '#f3e768'], [0.31, '#a79f28'], [0.44, '#d8c93a'],
      [0.52, '#fbf4a0'], [0.55, '#e9da4d'], [0.7, '#b9ae2d'], [0.73, '#f0e460'], [0.88, '#d2c338'], [1, '#93992a']]
      .forEach(([p, c]) => base.addColorStop(p, c));
    g.fillStyle = base; g.fillRect(-2, -2, 4, 4);
    g.lineWidth = 0.035;
    for (const [x, col] of [[-0.42, '#8c8a20'], [0.44, '#8c8a20'], [0.03, '#fffbd0']]) {
      g.strokeStyle = col; g.beginPath(); g.moveTo(0, -a);
      g.bezierCurveTo(x * b * 1.7, -a * 0.6, x * b * 1.5, a * 0.6, 0, a); g.stroke();
    }
    const ends = g.createLinearGradient(0, -a, 0, a);
    ends.addColorStop(0, '#5f8a2acc'); ends.addColorStop(0.25, '#5f8a2a00');
    ends.addColorStop(0.8, '#5f8a2a00'); ends.addColorStop(1, '#5f8a2aaa');
    g.fillStyle = ends; g.fillRect(-2, -2, 4, 4);
    g.restore();
    body(); g.strokeStyle = '#7f8424'; g.lineWidth = 0.03; g.stroke();
    g.strokeStyle = '#6a5a2c'; g.lineWidth = 0.08;
    g.beginPath(); g.moveTo(0, -a + 0.02); g.lineTo(0.05, -a - 0.16); g.stroke();
  }
};

function drop(g, r, ang, len, w, color) {      // 沿半徑方向的水滴形籽
  g.save(); g.rotate(ang); g.translate(r, 0);
  g.beginPath(); g.moveTo(-len, 0);
  g.quadraticCurveTo(0, -w * 1.4, len * 0.8, -w * 0.35);
  g.quadraticCurveTo(len * 1.15, 0, len * 0.8, w * 0.35);
  g.quadraticCurveTo(0, w * 1.4, -len, 0);
  g.fillStyle = color; g.fill();
  g.fillStyle = '#ffffff88'; g.beginPath(); g.ellipse(len * 0.25, -w * 0.3, len * 0.3, w * 0.18, 0, 0, TAU); g.fill();
  g.restore();
}

const disc = (g, r, c) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = c; g.fill(); };
function radial(g, r, stops) { const f = g.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([p, c]) => f.addColorStop(p, c)); return f; }
function citrus(g, peel, pith, dark, light, n) {      // 柑橘類：一瓣一瓣
  disc(g, 1, peel); disc(g, 0.94, pith);
  const rng = makeRng(n);
  for (let i = 0; i < n; i++) {
    g.save(); g.rotate(i / n * TAU);
    const h = Math.PI / n - 0.035;
    g.beginPath(); g.moveTo(0.09, 0); g.lineTo(Math.cos(h) * 0.8, Math.sin(h) * 0.8);
    g.quadraticCurveTo(0.93, 0, Math.cos(h) * 0.8, -Math.sin(h) * 0.8); g.closePath();
    g.fillStyle = radial(g, 0.88, [[0, light], [1, dark]]); g.fill(); g.clip();
    for (let k = 0; k < 16; k++) { const y = (rng() - 0.5) * 0.4, x = 0.25 + rng() * 0.45; g.strokeStyle = rng() < 0.6 ? '#ffffff55' : dark + '99'; g.lineWidth = 0.018; g.beginPath(); g.moveTo(x, y * x); g.lineTo(x + 0.16, y * (x + 0.16)); g.stroke(); }
    g.restore();
  }
  disc(g, 0.07, pith);
}

const INSIDE = {
  banana(g) {
    const ring=(radius,color)=>{g.beginPath();for(let i=0;i<=120;i++){const a=i/120*TAU,r=radius*(.96+.04*Math.cos(5*a));g.lineTo(Math.cos(a)*r,Math.sin(a)*r);}g.closePath();g.fillStyle=color;g.fill();};
    ring(1,'#e0b235');ring(.94,'#fff1bc');ring(.85,radial(g,.85,[[0,'#fffce8'],[1,'#f2dba3']]));
    for(let i=0;i<3;i++){const a=i*TAU/3;drop(g,.13,a,.045,.025,'#765f40');g.strokeStyle='#d1bd8f88';g.lineWidth=.018;g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(a)*.58,Math.sin(a)*.58);g.stroke();}
  },
  grape(g) {
    disc(g,1,'#6c3d88');disc(g,.93,radial(g,.93,[[0,'#f0f5d5'],[.75,'#ceeda3'],[1,'#a1b67a']]));
    for(let i=0;i<12;i++){const a=i*TAU/12;g.strokeStyle='#d4e9ae';g.lineWidth=.018;g.beginPath();g.moveTo(0,0);g.lineTo(Math.cos(a)*.9,Math.sin(a)*.9);g.stroke();}
    for(let i=0;i<3;i++)drop(g,.15,i*TAU/3,.12,.045,'#9a7f45');
  },
  pear(g) {
    disc(g,1,'#8ca748');disc(g,.94,radial(g,.94,[[0,'#fffdf0'],[1,'#eee8c6']]));
    disc(g,.29,'#e2d5aa');for(let i=0;i<5;i++)drop(g,.18,i*TAU/5,.1,.048,'#59432c');
  },
  cherry(g) {
    disc(g,1,'#9a1936');disc(g,.94,radial(g,.94,[[0,'#f08b88'],[1,'#c83950']]));
    disc(g,.34,'#e6bd99');disc(g,.29,radial(g,.29,[[0,'#b47b44'],[1,'#674121']]));
  },
  lychee(g) {
    disc(g,1,'#ad3949');disc(g,.91,'#e69d9b');disc(g,.85,radial(g,.85,[[0,'#e9ded1'],[.65,'#f7f1e9'],[1,'#ffffff']]));
    g.beginPath();g.ellipse(.05,0,.36,.48,.15,0,TAU);g.fillStyle=radial(g,.64,[[0,'#88503a'],[1,'#3a1c19']]);g.fill();
  },
  longan(g) {
    disc(g,1,'#9c713c');disc(g,.93,'#dcc391');disc(g,.88,radial(g,.88,[[0,'#eee2cd'],[1,'#f9f4e9']]));
    disc(g,.43,radial(g,.43,[[0,'#674b3c'],[.42,'#382a27'],[1,'#1c1819']]));g.beginPath();g.ellipse(-.13,-.17,.11,.045,-.6,0,TAU);g.fillStyle='#cdbdb577';g.fill();
  },
  blueberry(g) {
    disc(g,1,'#404978');disc(g,.94,'#797fa4');disc(g,.86,radial(g,.86,[[0,'#f3efd1'],[.6,'#e1e5c6'],[1,'#acb49b']]));
    for(let i=0;i<15;i++)drop(g,.19+(i%3)*.10,i*TAU/15,.034,.018,'#92835d');
  },
  persimmon(g) {
    disc(g,1,'#df791a');disc(g,.94,radial(g,.94,[[0,'#ffe1a1'],[1,'#f5a543']]));
    for(let i=0;i<8;i++){const a=i*TAU/8;g.strokeStyle='#d27b2d77';g.lineWidth=.025;g.beginPath();g.moveTo(Math.cos(a)*.11,Math.sin(a)*.11);g.lineTo(Math.cos(a)*.82,Math.sin(a)*.82);g.stroke();}
    for(let i=0;i<4;i++)drop(g,.3,i*TAU/4+.4,.15,.065,'#85502a');
  },
  strawberry(g) {
    disc(g, 1, '#c4182b'); disc(g, 0.95, radial(g, 0.95, [[0, '#fff1ea'], [0.3, '#fbc0b8'], [0.62, '#f0606a'], [1, '#e02f42']]));
    for (let i = 0; i < 40; i++) { const t = i / 40 * TAU; g.strokeStyle = i % 2 ? '#ffe3dd99' : '#d8344855'; g.lineWidth = 0.018; g.beginPath(); g.moveTo(Math.cos(t) * 0.33, Math.sin(t) * 0.33); g.lineTo(Math.cos(t) * 0.84, Math.sin(t) * 0.84); g.stroke(); }
    for (let i = 0; i < 26; i++) { const t = i / 26 * TAU; g.fillStyle = '#f6d878'; g.beginPath(); g.ellipse(Math.cos(t) * 0.955, Math.sin(t) * 0.955, 0.034, 0.02, t, 0, TAU); g.fill(); }
    g.beginPath(); g.ellipse(0, 0, 0.17, 0.25, 0, 0, TAU); g.fillStyle = '#fff8f3'; g.fill();
  },
  avocado(g) {
    disc(g, 1, '#33571f'); disc(g, 0.94, radial(g, 0.94, [[0, '#fbf4b8'], [0.72, '#f1ec9c'], [0.9, '#c9d765'], [1, '#8eb03e']]));
    disc(g, 0.5, '#d9cf82'); const f = g.createRadialGradient(-0.14, -0.16, 0.03, 0, 0, 0.47); f.addColorStop(0, '#c88a52'); f.addColorStop(0.5, '#94572b'); f.addColorStop(1, '#633414'); disc(g, 0.46, f);
    g.strokeStyle = '#7a441f88'; g.lineWidth = 0.018; for (const x of [-0.18, 0.05, 0.22]) { g.beginPath(); g.moveTo(x, -0.34); g.quadraticCurveTo(x + 0.1, 0, x, 0.34); g.stroke(); }
  },
  coconut(g) {
    disc(g, 1, '#5f3c1f'); disc(g, 0.92, '#8d623a'); disc(g, 0.88, '#ffffff'); disc(g, 0.62, '#cfdcdc');
    disc(g, 0.6, radial(g, 0.6, [[0, '#cfe3e4'], [0.7, '#e2eeee'], [1, '#bdd0d1']]));
    g.fillStyle = '#ffffffaa'; g.beginPath(); g.ellipse(-0.2, -0.22, 0.2, 0.08, -0.7, 0, TAU); g.fill();
    g.strokeStyle = '#dfe6e4'; g.lineWidth = 0.014; for (let i = 0; i < 36; i++) { const t = i / 36 * TAU; g.beginPath(); g.moveTo(Math.cos(t) * 0.66, Math.sin(t) * 0.66); g.lineTo(Math.cos(t) * 0.84, Math.sin(t) * 0.84); g.stroke(); }
  },
  melon(g) {
    disc(g, 1, '#b6b073'); disc(g, 0.95, '#a5bd62'); disc(g, 0.9, radial(g, 0.9, [[0, '#f28b31'], [0.75, '#faa44c'], [1, '#e2c36a']]));
    g.beginPath(); for (let i = 0; i <= 90; i++) { const t = i / 90 * TAU, r = 0.42 + 0.06 * Math.cos(t * 3); g.lineTo(Math.cos(t) * r, Math.sin(t) * r); } g.fillStyle = '#e07a26'; g.fill();
    for (let i = 0; i < 3; i++) for (let k = 0; k < 12; k++) { g.save(); g.rotate(i / 3 * TAU + (k - 5.5) * 0.12); g.beginPath(); g.ellipse(0.2 + (k % 3) * 0.09, 0, 0.065, 0.027, 0, 0, TAU); g.fillStyle = '#fbeec2'; g.fill(); g.strokeStyle = '#d5b068'; g.lineWidth = 0.01; g.stroke(); g.restore(); }
  },
  passionfruit(g) {
    disc(g, 1, '#5b1b43'); disc(g, 0.93, '#f3dfe0'); disc(g, 0.83, '#e8b0b8'); disc(g, 0.79, radial(g, 0.79, [[0, '#ffd74a'], [1, '#eda81b']]));
    const rng = makeRng(89);
    for (let i = 0; i < 34; i++) { const ring = i < 20 ? 0.6 : i < 31 ? 0.35 : 0.1, n = i < 20 ? 20 : i < 31 ? 11 : 3, t = i / n * TAU + rng() * 0.12, x = Math.cos(t) * ring, y = Math.sin(t) * ring;
      g.fillStyle = '#ffe98499'; g.beginPath(); g.ellipse(x, y, 0.115, 0.075, t, 0, TAU); g.fill(); g.fillStyle = '#241815'; g.beginPath(); g.ellipse(x, y, 0.068, 0.04, t, 0, TAU); g.fill(); }
  },
  pomegranate(g) {
    disc(g, 1, '#b52b2a'); disc(g, 0.94, '#f7e6bd');
    const rng = makeRng(97);
    for (let i = 0; i < 6; i++) { g.save(); g.rotate(i / 6 * TAU); g.beginPath(); g.moveTo(0.13, 0); g.lineTo(Math.cos(0.45) * 0.84, Math.sin(0.45) * 0.84); g.arc(0, 0, 0.84, 0.45, -0.45, true); g.closePath(); g.fillStyle = '#8f0f24'; g.fill(); g.clip();
      for (let k = 0; k < 20; k++) { const r = 0.24 + (k % 5) * 0.14, t = ((k % 4) - 1.5) * 0.24 + (rng() - 0.5) * 0.07, x = Math.cos(t) * r, y = Math.sin(t) * r; g.fillStyle = '#d5203c'; g.beginPath(); g.ellipse(x, y, 0.082, 0.062, t, 0, TAU); g.fill(); g.fillStyle = '#ff9aa2aa'; g.beginPath(); g.arc(x - 0.02, y - 0.02, 0.019, 0, TAU); g.fill(); }
      g.restore(); }
  },
  waxapple(g) {
    disc(g, 1, '#c8344a'); disc(g, 0.95, radial(g, 0.95, [[0, '#ffffff'], [0.7, '#fff6f3'], [1, '#f9cdd0']]));
    const rng = makeRng(101);
    for (let i = 0; i < 80; i++) { const t = rng() * TAU, r = 0.36 + rng() * 0.5; g.strokeStyle = '#efc3c266'; g.lineWidth = 0.014; g.beginPath(); g.moveTo(Math.cos(t) * r, Math.sin(t) * r); g.lineTo(Math.cos(t) * (r + 0.09), Math.sin(t) * (r + 0.09)); g.stroke(); }
    disc(g, 0.3, '#f3e3cf'); for (let i = 0; i < 46; i++) { const t = rng() * TAU, r = Math.sqrt(rng()) * 0.27; g.fillStyle = '#d9b99a99'; g.beginPath(); g.arc(Math.cos(t) * r, Math.sin(t) * r, 0.02, 0, TAU); g.fill(); }
  },
  mangosteen(g) {
    disc(g, 1, '#3f142b'); disc(g, 0.95, radial(g, 0.95, [[0, '#a03a63'], [0.66, '#a03a63'], [1, '#6a1d42']]));
    const n = 6; for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * TAU); const w = i === 1 ? 0.27 : 0.235; g.beginPath(); g.moveTo(0.05, 0); g.bezierCurveTo(0.2, -w, 0.6, -w * 1.25, 0.67, 0); g.bezierCurveTo(0.6, w * 1.25, 0.2, w, 0.05, 0); g.fillStyle = '#fbf8f2'; g.fill(); g.strokeStyle = '#d8c6c9'; g.lineWidth = 0.022; g.stroke(); g.strokeStyle = '#e9dfdc'; g.beginPath(); g.moveTo(0.16, 0); g.lineTo(0.55, 0); g.stroke(); g.restore(); }
  },

  mango(g) {
    disc(g, 1, '#cf6d1d'); disc(g, 0.95, radial(g, 0.95, [[0, '#ffc64a'], [0.7, '#fdab25'], [1, '#f7951c']]));
    const rng = makeRng(41);
    for (let i = 0; i < 120; i++) { const t = rng() * TAU, r = 0.45 + rng() * 0.42; g.strokeStyle = rng() < 0.5 ? '#ffe08a66' : '#e4801455'; g.lineWidth = 0.014; g.beginPath(); g.moveTo(Math.cos(t) * r, Math.sin(t) * r); g.lineTo(Math.cos(t) * (r + 0.08), Math.sin(t) * (r + 0.08)); g.stroke(); }
    g.beginPath(); g.ellipse(0, 0, 0.62, 0.27, 0, 0, TAU); g.fillStyle = '#c98a35'; g.fill();
    g.beginPath(); g.ellipse(0, 0, 0.57, 0.225, 0, 0, TAU); g.fillStyle = '#f2dfa8'; g.fill();
    g.strokeStyle = '#cda862'; g.lineWidth = 0.02; for (const y of [-0.1, 0, 0.1]) { g.beginPath(); g.moveTo(-0.44, y); g.quadraticCurveTo(0, y * 1.8, 0.44, y); g.stroke(); }
  },
  guava(g) {
    disc(g, 1, '#86ac3c'); disc(g, 0.95, '#dfeab0'); disc(g, 0.9, radial(g, 0.9, [[0, '#fdf9e4'], [0.6, '#f8f6da'], [1, '#eef2c4']]));
    disc(g, 0.6, '#f3e7bf'); disc(g, 0.55, '#faf1d4');
    const rng = makeRng(43);
    for (let i = 0; i < 46; i++) { const t = rng() * TAU, r = 0.24 + Math.sqrt(rng()) * 0.28; g.fillStyle = '#c79d55'; g.beginPath(); g.ellipse(Math.cos(t) * r, Math.sin(t) * r, 0.035, 0.026, t, 0, TAU); g.fill(); g.fillStyle = '#f0d596'; g.beginPath(); g.arc(Math.cos(t) * r - 0.008, Math.sin(t) * r - 0.008, 0.012, 0, TAU); g.fill(); }
  },
  papaya(g) {
    disc(g, 1, '#d99a2b'); disc(g, 0.95, radial(g, 0.95, [[0, '#f05f25'], [0.7, '#f8803a'], [1, '#fba458']]));
    g.beginPath(); for (let i = 0; i <= 100; i++) { const t = i / 100 * TAU, r = 0.43 + 0.075 * Math.cos(t * 5); g.lineTo(Math.cos(t) * r, Math.sin(t) * r); } g.fillStyle = '#c9481c'; g.fill();
    const rng = makeRng(47);
    for (let i = 0; i < 60; i++) { const t = rng() * TAU, r = Math.sqrt(rng()) * 0.38; g.fillStyle = '#231b1a'; g.beginPath(); g.arc(Math.cos(t) * r, Math.sin(t) * r, 0.048, 0, TAU); g.fill(); g.fillStyle = '#8b8684'; g.beginPath(); g.arc(Math.cos(t) * r - 0.014, Math.sin(t) * r - 0.016, 0.013, 0, TAU); g.fill(); }
  },
  kiwi(g) {
    disc(g, 1, '#7a5a2c'); disc(g, 0.955, radial(g, 0.955, [[0, '#b9d957'], [0.45, '#8fbf34'], [1, '#6c9f22']]));
    const rng = makeRng(53);
    for (let i = 0; i < 64; i++) { const t = i / 64 * TAU; g.strokeStyle = i % 2 ? '#d5ea8caa' : '#55851a77'; g.lineWidth = 0.02; g.beginPath(); g.moveTo(Math.cos(t) * 0.25, Math.sin(t) * 0.25); g.lineTo(Math.cos(t) * (0.7 + rng() * 0.2), Math.sin(t) * (0.7 + rng() * 0.2)); g.stroke(); }
    for (let i = 0; i < 44; i++) { const t = i / 44 * TAU + rng() * 0.06, r = 0.38 + rng() * 0.16; g.fillStyle = '#1d1a14'; g.beginPath(); g.ellipse(Math.cos(t) * r, Math.sin(t) * r, 0.045, 0.021, t, 0, TAU); g.fill(); }
    g.beginPath(); g.ellipse(0, 0, 0.29, 0.24, 0, 0, TAU); g.fillStyle = '#f4f6d6'; g.fill();
  },
  apple(g) {
    disc(g, 1, '#c3252a'); disc(g, 0.95, radial(g, 0.95, [[0, '#fff8dc'], [0.8, '#fdf1c8'], [1, '#f4e2a2']]));
    g.strokeStyle = '#dcc98755'; g.lineWidth = 0.025; g.beginPath(); g.arc(0, 0, 0.6, 0, TAU); g.stroke();
    for (let i = 0; i < 5; i++) {
      g.save(); g.rotate(i / 5 * TAU - Math.PI / 2);
      g.beginPath(); g.moveTo(0.06, 0); g.quadraticCurveTo(0.24, -0.17, 0.46, 0); g.quadraticCurveTo(0.24, 0.17, 0.06, 0); g.fillStyle = '#e4cf8e'; g.fill();
      g.restore(); drop(g, 0.25, i / 5 * TAU - Math.PI / 2, 0.1, 0.05, '#4c2a14');
    }
  },
  orange(g) { citrus(g, '#ee8312', '#fdebc4', '#f58c18', '#ffb84f', 10); },
  lemon(g) { citrus(g, '#e2c41f', '#fdf8d8', '#ead84a', '#f9f0a0', 9); },
  peach(g) {
    disc(g, 1, '#d8586a'); disc(g, 0.955, radial(g, 0.955, [[0, '#d94b52'], [0.38, '#f08a78'], [0.52, '#fbd9b4'], [0.85, '#fde6c4'], [1, '#f9c2a4']]));
    g.beginPath(); g.ellipse(0, 0, 0.4, 0.32, 0, 0, TAU); g.fillStyle = '#7a3d22'; g.fill();
    g.beginPath(); g.ellipse(0, 0, 0.36, 0.28, 0, 0, TAU); g.fillStyle = '#a4623a'; g.fill();
    const rng = makeRng(59); g.strokeStyle = '#6a3319'; g.lineWidth = 0.028;
    for (let i = 0; i < 17; i++) { const x = (rng() - 0.5) * 0.5, y = (rng() - 0.5) * 0.36; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 0.06, y - 0.05, x + 0.11, y + 0.02); g.stroke(); }
  },

  dragonfruit(g) {
    const rng = makeRng(9);
    const ring = (r, c) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = c; g.fill(); };
    ring(1, '#b81f62'); ring(0.94, '#ee6ba3'); ring(0.88, '#fbdde9'); ring(0.85, '#fdfbf7');
    for (let i = 0; i < 230; i++) {
      const t = rng() * TAU, r = Math.sqrt(rng()) * 0.8;
      g.fillStyle = '#1f1a1c'; g.beginPath(); g.ellipse(Math.cos(t) * r, Math.sin(t) * r, 0.021, 0.013, t, 0, TAU); g.fill();
    }
  },

  watermelon(g) {
    const rng = makeRng(3);
    const ring = (r, c) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = c; g.fill(); };
    ring(1, '#24602f'); ring(0.955, '#8fc05a'); ring(0.925, '#e6f0c4'); ring(0.875, '#f8dcc4');
    const f = g.createRadialGradient(0, 0, 0, 0, 0, 0.85);
    f.addColorStop(0, '#f8545c'); f.addColorStop(0.55, '#ec3348'); f.addColorStop(0.93, '#f0525c'); f.addColorStop(1, '#f79a92');
    ring(0.85, f);
    for (let i = 0; i < 90; i++) {                       // 果肉的沙質紋路
      const t = rng() * TAU, r = 0.08 + rng() * 0.66, l = 0.03 + rng() * 0.07;
      g.strokeStyle = rng() < 0.5 ? '#ff8f8e66' : '#c81d3844'; g.lineWidth = 0.014;
      g.beginPath(); g.moveTo(Math.cos(t) * r, Math.sin(t) * r); g.lineTo(Math.cos(t) * (r + l), Math.sin(t) * (r + l)); g.stroke();
    }
    for (let i = 0; i < 13; i++) drop(g, 0.6 + (i % 2) * 0.07, i / 13 * TAU + rng() * 0.12, 0.068, 0.036, '#2a1512');
    for (let i = 0; i < 6; i++) drop(g, 0.32 + rng() * 0.05, i / 6 * TAU + 0.3, 0.06, 0.032, '#3a1c16');
  },

  pineapple(g) {
    const rng = makeRng(5);
    g.beginPath();
    for (let i = 0; i <= 120; i++) {
      const t = i / 120 * TAU, r = 0.955 + 0.045 * Math.cos(t * 17);
      g.lineTo(Math.cos(t) * r, Math.sin(t) * r);
    }
    g.fillStyle = '#8c5317'; g.fill();
    g.beginPath();
    for (let i = 0; i <= 120; i++) {
      const t = i / 120 * TAU, r = 0.885 + 0.03 * Math.cos(t * 17);
      g.lineTo(Math.cos(t) * r, Math.sin(t) * r);
    }
    const f = g.createRadialGradient(0, 0, 0.2, 0, 0, 0.9);
    f.addColorStop(0, '#ffe57a'); f.addColorStop(0.6, '#ffd23f'); f.addColorStop(1, '#f0a91f');
    g.fillStyle = f; g.fill();
    for (let i = 0; i < 88; i++) {
      const t = i / 88 * TAU + rng() * 0.03, r0 = 0.3 + rng() * 0.1, r1 = 0.62 + rng() * 0.24;
      g.strokeStyle = i % 2 ? '#fff2a8aa' : '#dc931f77'; g.lineWidth = 0.013 + rng() * 0.012;
      g.beginPath(); g.moveTo(Math.cos(t) * r0, Math.sin(t) * r0); g.lineTo(Math.cos(t) * r1, Math.sin(t) * r1); g.stroke();
    }
    for (let i = 0; i < 17; i++) {
      const t = (i + 0.5) / 17 * TAU;
      g.fillStyle = '#b8741f'; g.beginPath(); g.ellipse(Math.cos(t) * 0.8, Math.sin(t) * 0.8, 0.045, 0.02, t, 0, TAU); g.fill();
    }
    g.beginPath(); g.arc(0, 0, 0.25, 0, TAU); g.fillStyle = '#fff0b0'; g.fill();
    g.strokeStyle = '#e8bd4c'; g.lineWidth = 0.025; g.stroke();
    for (let i = 0; i < 16; i++) {
      const t = i / 16 * TAU;
      g.strokeStyle = '#ecc96a'; g.lineWidth = 0.012; g.beginPath(); g.moveTo(Math.cos(t) * 0.05, Math.sin(t) * 0.05); g.lineTo(Math.cos(t) * 0.2, Math.sin(t) * 0.2); g.stroke();
    }
  },

  starfruit(g) {
    const star = (k) => {
      const at = (r, t) => [Math.cos(t) * r * k, Math.sin(t) * r * k];
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const t = i / 5 * TAU - Math.PI / 2, h = TAU / 10;
        const p = at(0.99, t - 0.09), q = at(0.99, t + 0.09), v = at(0.44, t + h), n = at(0.99, t + h * 2 - 0.09);
        if (!i) g.moveTo(...p);
        g.quadraticCurveTo(...at(1.05, t), ...q);
        g.quadraticCurveTo(...at(0.66, t + h * 0.62), ...v);
        g.quadraticCurveTo(...at(0.66, t + h * 1.38), ...n);
      }
      g.closePath();
    };
    star(1); g.fillStyle = '#a3a32c'; g.fill();
    star(0.94); g.fillStyle = '#fbf6b4'; g.fill();
    star(0.88);
    const f = g.createRadialGradient(0, 0, 0.05, 0, 0, 0.95);
    f.addColorStop(0, '#fffad0'); f.addColorStop(0.4, '#f5ea86'); f.addColorStop(1, '#e6d44c');
    g.fillStyle = f; g.fill();
    for (let i = 0; i < 5; i++) {
      const t = i / 5 * TAU - Math.PI / 2;
      g.strokeStyle = '#fffde0cc'; g.lineWidth = 0.03;
      g.beginPath(); g.moveTo(Math.cos(t) * 0.34, Math.sin(t) * 0.34); g.lineTo(Math.cos(t) * 0.82, Math.sin(t) * 0.82); g.stroke();
      g.strokeStyle = '#d6c23f88'; g.lineWidth = 0.016;
      for (const o of [-0.13, 0.13]) { g.beginPath(); g.moveTo(Math.cos(t + o * 2) * 0.32, Math.sin(t + o * 2) * 0.32); g.lineTo(Math.cos(t + o) * 0.74, Math.sin(t + o) * 0.74); g.stroke(); }
      g.save(); g.rotate(t); g.beginPath(); g.ellipse(0.2, 0, 0.12, 0.062, 0, 0, TAU); g.fillStyle = '#e3d15a'; g.fill(); g.restore();
      drop(g, 0.21, t, 0.075, 0.035, '#7a4a20');
    }
  }
};

// 首頁說明用的小圖
export function icon(kind, px) {
  const [c, g] = canvasOf(px / 3.1, 1.55);
  if (kind === 'dragonfruit') halo(g, 1);
  OUTSIDE[kind](g, SHAPES[kind].a, SHAPES[kind].b);
  return c;
}
export function halo(g, r) {
  ['#e34b4b', '#f2a12e', '#f3e04a', '#58b368', '#4b8fd6', '#8b5fc7'].forEach((c, i) => {
    g.beginPath(); g.arc(0, 0, r * (1.48 - i * 0.055), 0, TAU); g.strokeStyle = c; g.lineWidth = r * 0.06; g.stroke();
  });
}

export function face(kind, px) {                           // 剖面圖
  const [c, g] = canvasOf(px / 2.2, 1.1);
  INSIDE[kind](g);
  return c;
}
export const OUTSIDE_ART = (g, kind) => OUTSIDE[kind](g, SHAPES[kind].a, SHAPES[kind].b);
export function buildSprites(px) {
  const out = {};
  for (const kind of Object.keys(SHAPES)) {
    const [body, g1] = canvasOf(px, SPRITE_SPAN);
    OUTSIDE[kind](g1, SHAPES[kind].a, SHAPES[kind].b);
    const [face, g2] = canvasOf(px, FACE_SPAN);
    if (INSIDE[kind]) INSIDE[kind](g2);
    out[kind] = { body, face };
  }
  return out;
}

// ---- 場景：老冰果室的磁磚牆、價目條與磨石子檯面 ----

export function counterHeight(h) { return Math.max(44, h * 0.1); }

export function drawCounter(g, w, h) {
  const top = h - counterHeight(h), rng = makeRng(23);
  g.fillStyle = 'rgba(15,45,42,.25)'; g.fillRect(0, top - 6, w, 6);
  g.fillStyle = '#d9d2c3'; g.fillRect(0, top, w, h - top);
  const chips = ['#8d3f34', '#3f6b60', '#f7f2e6', '#4b4a48', '#b98a4a', '#a7a295'];
  for (let i = 0; i < w * (h - top) / 90; i++) {
    const s = 1.5 + rng() * 5, x = rng() * w, y = top + 12 + rng() * (h - top);
    g.fillStyle = chips[Math.floor(rng() * chips.length)];
    g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * 0.2, y - s * (0.4 + rng() * 0.5)); g.lineTo(x + s * 0.9, y - s * 0.1); g.lineTo(x + s * 0.3, y + s * 0.7); g.fill();
  }
  g.fillStyle = '#f1ecdf'; g.fillRect(0, top, w, 8);
  g.fillStyle = 'rgba(60,45,30,.3)'; g.fillRect(0, top + 8, w, 3);
}
