// 畫面：水果、切開的兩半、果汁、刀光與浮出的分數。只讀取一局的狀態，不改規則。
import { SHAPES, makeView, fruitAt, cutFace } from './rules.js';
import { SPRITE_SPAN, FACE_SPAN, JUICE, buildSprites, drawCounter, counterHeight, halo } from './art.js';
import { drawScene } from './scene.js';
import { t as say } from './i18n.js';

const FONT = '"Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif';
const taper = (k) => (k < 0.8 ? (k / 0.8) ** 0.8 : Math.sqrt(Math.max(0, 1 - (k - 0.8) / 0.2)));   // 前後都收尖

export function createRenderer({ wall, stage, counter }) {
  const g = stage.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let view = null, sprites = {}, dpr = 1, juice = 1, shake = 0, clock = 0, scene = 'parlor', noteTop = 112;
  let halves = [], drops = [], stains = [], notes = [], fallen = [], bees = [];

  const api = {
    get view() { return view; },
    get calm() { return calm.matches; },
    get floor() { return view.h - counterHeight(view.h); },
    setJuice(v) { juice = v; },
    get sprites() { return sprites; },
    setNoteTop(v) { noteTop = v; },
    setScene(v) { if (v !== scene) { scene = v; paintWall(); } },
    // 把目前畫面以 (x, y) 為中心剪下一塊，畫進 to
    capture(to, x, y) {
      const k = to.getContext('2d'), w = Math.min(view.w, view.r * 7.2), h = w * to.height / to.width;
      const sx = Math.max(0, Math.min(view.w - w, x - w / 2)), sy = Math.max(0, Math.min(view.h - h, y - h / 2));
      for (const c of [wall, stage, counter]) k.drawImage(c, sx * dpr, sy * dpr, w * dpr, h * dpr, 0, 0, to.width, to.height);
    },
    clear() { halves = []; drops = []; stains = []; notes = []; fallen = []; bees = []; shake = 0; },
    shake() { if (!calm.matches) shake = 1; },
    counts: () => ({ halves: halves.length, drops: drops.length }),

    resize() {
      const w = innerWidth, h = innerHeight;
      dpr = Math.min(2, devicePixelRatio || 1);
      view = makeView(w, h);
      for (const c of [wall, stage, counter]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const k = counter.getContext('2d'); k.setTransform(dpr, 0, 0, dpr, 0, 0); drawCounter(k, w, h);
      paintWall();
      api.clear();
      sprites = buildSprites(view.r * dpr * 1.15);
    },

    // 水果切成兩半。p 是刀尖、dir 是刀的方向、t 是切開時的遊戲時間
    split(f, p, dir, speed, t) {
      const r = view.r * f.size, c = fruitAt(f, t - f.born, view), s = SHAPES[f.kind];
      const nx = -Math.sin(dir), ny = Math.cos(dir);
      const face = cutFace(c.rot, s.a * r, s.b * r, dir, (p.x - c.x) * nx + (p.y - c.y) * ny);
      const before = fruitAt(f, Math.max(0, t - f.born - 0.01), view);
      const vx = (c.x - before.x) * 100, vy = (c.y - before.y) * 100, push = Math.min(3, speed) * view.r * 0.35;
      for (const side of [-1, 1]) {
        halves.push({
          kind: f.kind, r, x: c.x, y: c.y, side, dir, rot: 0, bodyRot: c.rot - dir, face, age: 0, g: c.gravity * 0.85,
          vx: vx * 0.6 + nx * side * view.r * 3.3 + Math.cos(dir) * push,
          vy: vy * 0.45 - view.r * 1.5 + ny * side * view.r * 3.3 + Math.sin(dir) * push,
          spin: side * (0.5 + Math.random() * 0.9) * (Math.cos(dir) >= 0 ? 1 : -1),
          tilt: 1.02 + Math.random() * 0.22
        });
      }
      api.splash(f, dir, speed, t);
      return c;
    },
    crack(f, p, dir, speed, t) {                          // 大西瓜還沒切開：留下刀痕
      const c = fruitAt(f, t - f.born, view), nx = -Math.sin(dir), ny = Math.cos(dir), lim = view.r * f.size * 0.6;
      (f.marks ||= []).push({ dir: dir - c.rot, off: Math.max(-lim, Math.min(lim, (p.x - c.x) * nx + (p.y - c.y) * ny)) / view.r });
      api.splash(f, dir, speed, t, 0.5);
      return c;
    },
    splash(f, dir, speed, t, part = 1) {
      const colors = JUICE[f.kind], c = fruitAt(f, t - f.born, view), amount = juice * part * (calm.matches ? 0.25 : 1);
      for (let i = 0; i < 22 * amount * f.size && drops.length < 260; i++) {
        const along = Math.random() < 0.72, a = along ? dir + (Math.random() - 0.5) * 0.7 : Math.random() * 7;
        const v = view.r * (2 + Math.random() * 7) * (along ? Math.min(1.5, 0.7 + speed * 0.12) : 0.55);
        const spread = (Math.random() - 0.5) * view.r * 1.8;
        drops.push({
          x: c.x + Math.cos(dir) * spread, y: c.y + Math.sin(dir) * spread, vx: Math.cos(a) * v, vy: Math.sin(a) * v - view.r * 1.2,
          r: view.r * (0.02 + Math.random() ** 2.5 * 0.075), color: colors[i % colors.length], age: 0, life: 0.45 + Math.random() * 0.45
        });
      }
      if (amount < 0.3) return;
      const blobs = [];
      for (let i = 0; i < 9; i++) {
        const a = dir + (Math.random() - 0.5) * 1.1 + (i % 4 === 0 ? Math.PI : 0), d = Math.random() ** 0.7 * view.r * 1.5;
        blobs.push([Math.cos(a) * d, Math.sin(a) * d, view.r * (0.06 + Math.random() * 0.2) * (1.2 - d / view.r / 2)]);
      }
      stains.push({ x: c.x, y: c.y, color: colors[0], blobs, age: 0 });
      if (stains.length > 14) stains.shift();
    },
    knock(f, dir, t) {                                    // 蜂窩被打飛，蜜蜂散開
      const c = fruitAt(f, t - f.born, view);
      fallen.push({ x: c.x, y: c.y, vx: Math.cos(dir) * view.r * 4, vy: -view.r * 3, rot: 0, g: c.gravity });
      for (let i = 0; i < (calm.matches ? 5 : 14); i++) bees.push({ x: c.x, y: c.y, a: Math.random() * 7, v: view.r * (2 + Math.random() * 3), age: 0, turn: (Math.random() - 0.5) * 8 });
      return c;
    },
    note(text, x, y, size = 0.8, bad = false) {
      const m = view.r * 1.7;
      notes.push({ text, x: Math.max(m, Math.min(view.w - m, x)), y: Math.max(noteTop, y), size, bad, age: 0 });
    },

    update(dt, real) {                                    // dt：遊戲時間；real：實際時間
      clock += real; shake *= Math.exp(-real * 14);
      for (const h of halves) { h.age += dt; h.vy += h.g * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.spin * dt; }
      halves = halves.filter((h) => h.y < view.h + h.r * 2.5);
      for (const f of fallen) { f.vy += f.g * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += 5 * dt; }
      fallen = fallen.filter((f) => f.y < view.h + view.r * 2);
      for (const b of bees) { b.age += dt; b.a += b.turn * dt; b.x += Math.cos(b.a) * b.v * dt; b.y += Math.sin(b.a) * b.v * dt; }
      bees = bees.filter((b) => b.age < 1);
      for (const d of drops) { d.age += dt; d.vy += view.h * 1.7 * dt; d.vx *= 1 - 1.6 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
      drops = drops.filter((d) => d.age < d.life);
      for (const s of stains) s.age += dt;
      stains = stains.filter((s) => s.age < 2.6);
      for (const n of notes) n.age += real;
      notes = notes.filter((n) => n.age < 0.9);
    },

    draw(round, trails, ts) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, view.w, view.h);
      if (shake > 0.02) g.translate((Math.random() - 0.5) * 7 * shake, (Math.random() - 0.5) * 7 * shake);
      for (const s of stains) {
        g.globalAlpha = 0.3 * Math.min(1, (2.6 - s.age) / 1.6); g.fillStyle = s.color; g.beginPath();
        for (const [x, y, r] of s.blobs) { g.moveTo(s.x + x + r, s.y + y + s.age * 5); g.arc(s.x + x, s.y + y + s.age * 5, r, 0, 7); }
        g.fill();
      }
      g.globalAlpha = 1;
      if (round) for (const f of round.live) drawFruit(f, round.t);
      for (const f of fallen) { g.save(); g.translate(f.x, f.y); body('hive', f.rot, view.r); g.restore(); }
      for (const h of halves) drawHalf(h);
      for (const b of bees) bee(b.x, b.y, Math.min(1, (1 - b.age) / 0.3), Math.cos(b.a) < 0);
      for (const d of drops) {
        g.globalAlpha = Math.min(1, (d.life - d.age) / 0.2); g.fillStyle = d.color;
        const v = Math.hypot(d.vx, d.vy);
        g.beginPath(); g.ellipse(d.x, d.y, d.r * (1 + Math.min(0.9, v / view.r / 9)), d.r, Math.atan2(d.vy, d.vx), 0, 7); g.fill();
      }
      g.globalAlpha = 1;
      for (const trail of trails) drawTrail(trail, ts);
      drawNotes();
    }
  };

  function paintWall() {
    const k = wall.getContext('2d'); k.setTransform(dpr, 0, 0, dpr, 0, 0); drawScene(k, view.w, view.h, scene);
  }
  function body(kind, rot, r) {
    const size = SPRITE_SPAN * r;
    g.rotate(rot); g.drawImage(sprites[kind].body, -size, -size, size * 2, size * 2);
  }
  function bee(x, y, alpha, left) {
    const r = Math.max(4, view.r * 0.1);
    g.save(); g.translate(x, y); if (left) g.scale(-1, 1); g.globalAlpha = alpha;
    g.fillStyle = 'rgba(255,255,255,.85)';
    const flap = calm.matches ? 0.6 : 0.35 + Math.abs(Math.sin(clock * 45)) * 0.6;
    g.beginPath(); g.ellipse(-r * 0.2, -r * 0.9, r * 0.5, r * flap, -0.3, 0, 7); g.fill();
    g.fillStyle = '#f3b61f'; g.beginPath(); g.ellipse(0, 0, r * 1.15, r * 0.75, 0, 0, 7); g.fill();
    g.fillStyle = '#2b2016'; g.fillRect(-r * 0.55, -r * 0.68, r * 0.32, r * 1.36); g.fillRect(r * 0.05, -r * 0.72, r * 0.32, r * 1.44);
    g.beginPath(); g.arc(r * 0.95, 0, r * 0.45, 0, 7); g.fill();
    g.restore();
  }
  function drawFruit(f, t) {
    const p = fruitAt(f, t - f.born, view), r = view.r * f.size, s = SHAPES[f.kind];
    g.save(); g.translate(p.x, p.y);
    if (f.type === 'rainbow') { g.save(); if (!calm.matches) g.scale(1 + Math.sin(clock * 7) * 0.03, 1 + Math.sin(clock * 7) * 0.03); halo(g, r); g.restore(); }
    g.save(); body(f.kind, p.rot, r);
    if (f.marks) {
      g.beginPath(); g.ellipse(0, 0, s.b * r, s.a * r, 0, 0, 7); g.clip();
      for (const m of f.marks) {
        g.save(); g.rotate(m.dir); g.translate(0, m.off * view.r);
        g.fillStyle = '#e6f0c4'; g.beginPath(); g.ellipse(0, 0, r * 1.3, r * 0.085, 0, 0, 7); g.fill();
        g.fillStyle = '#e8384a'; g.beginPath(); g.ellipse(0, 0, r * 1.2, r * 0.05, 0, 0, 7); g.fill();
        g.restore();
      }
    }
    g.restore();
    g.globalAlpha = 0.5; g.fillStyle = '#fff';            // 亮點固定在左上，不跟著水果轉
    g.beginPath(); g.ellipse(-r * 0.36, -r * 0.42, r * 0.2, r * 0.1, -0.75, 0, 7); g.fill();
    g.globalAlpha = 1;
    if (f.type === 'big') label(say('n.more', { n: f.cutsLeft }), 0, 0, r * 0.3);
    if (f.type === 'hive') for (let i = 0; i < 3; i++) {
      const a = clock * (2.2 + i * 0.5) + i * 2.1;
      bee(Math.cos(a) * r * 1.4, Math.sin(a) * r * 0.75, 1, Math.sin(a) > 0);
    }
    g.restore();
  }
  // 半顆水果＝外皮的一側＋正在轉向玩家的切面。切面的短邊隨傾斜角度張開。
  function drawHalf(h) {
    const f = h.face, far = h.r * 4, open = 1 - (1 - Math.min(1, h.age / 0.32)) ** 3, pivot = f.offset + h.side * f.support * 0.35;
    g.save(); g.translate(h.x, h.y); g.rotate(h.dir);
    g.translate(0, pivot); g.rotate(h.rot); g.translate(0, -pivot);
    g.save();
    g.beginPath(); g.rect(-far, h.side > 0 ? f.offset - 0.5 : -far, far * 2, h.side > 0 ? far : far + f.offset + 0.5); g.clip();
    body(h.kind, h.bodyRot, h.r);
    g.restore();
    g.translate(f.mid, f.offset);
    g.scale(f.half * FACE_SPAN, f.depth * Math.sin(0.1 + (h.tilt - 0.1) * open) * FACE_SPAN);
    g.drawImage(sprites[h.kind].face, -1, -1, 2, 2);
    g.restore();
  }
  function drawTrail(trail, ts) {
    const pts = trail.filter((p) => ts - p.t < 150);
    if (pts.length < 2) return;
    for (const [k, color] of [[1.9, 'rgba(18,70,74,.38)'], [1, '#ffffff']]) {
      const up = [], down = [];
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = view.r * 0.085 * k * taper(i / (pts.length - 1)) * (1 - (ts - p.t) / 150);
        const nx = -(b.y - a.y) / d * w, ny = (b.x - a.x) / d * w;
        up.push([p.x + nx, p.y + ny]); down.unshift([p.x - nx, p.y - ny]);
      });
      g.fillStyle = color; g.beginPath();
      [...up, ...down].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath(); g.fill();
    }
  }
  function label(text, x, y, size, color = '#a5281f') {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = `900 ${size}px ${FONT}`; g.lineWidth = size * 0.24; g.strokeStyle = '#fffaf0';
    g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y);
  }
  function drawNotes() {
    for (const n of notes) {
      const pop = calm.matches ? 1 : 0.7 + 0.3 * Math.min(1, n.age / 0.1);
      g.globalAlpha = Math.min(1, (0.9 - n.age) / 0.25);
      label(n.text, n.x, n.y - n.age * 34, Math.max(19, view.r * 0.36) * n.size * pop, n.bad ? '#2b2016' : '#a5281f');
    }
    g.globalAlpha = 1;
  }
  return api;
}
