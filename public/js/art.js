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
  dragonfruit: ['#e23c86', '#f7a9cb', '#ffffff']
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

const OUTSIDE = {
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

const INSIDE = {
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

export function drawWall(g, w, h) {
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
