// M0 手感原型：主迴圈、輸入、切開效果與調整面板。
import { SHAPES, COMBO_GAP, MIN_SPEED, makeView, fruitAt, hitFruit, cutFace, nextCombo, makeRng, makeWave } from './rules.js';
import { SPRITE_SPAN, FACE_SPAN, JUICE, buildSprites, drawWall, drawCounter } from './art.js';
import * as audio from './audio.js';

const $ = (s) => document.querySelector(s);
const wall = $('#wall'), stage = $('#stage'), counter = $('#counter');
const g = stage.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---- 手感選項 ----
const OPTIONS = [
  { key: 'speed', label: '水果速度', values: [['slow', '慢', 1.3], ['mid', '標準', 1], ['fast', '快', 0.8]] },
  { key: 'size', label: '水果大小', values: [['small', '小', 0.82], ['mid', '標準', 1], ['big', '大', 1.25]] },
  { key: 'amount', label: '水果數量', values: [['few', '少', 0.6], ['mid', '標準', 1], ['many', '多', 1.6]] },
  { key: 'tol', label: '刀痕判定', values: [['tight', '剛好', 0], ['mid', '標準', 0.1], ['loose', '寬鬆', 0.25]] },
  { key: 'juice', label: '果汁量', values: [['low', '少', 0.4], ['mid', '標準', 1], ['high', '多', 1.8]] },
  { key: 'sound', label: '聲音', values: [['on', '開', 1], ['off', '關', 0]] }
];
const DEFAULTS = { speed: 'mid', size: 'mid', amount: 'mid', tol: 'mid', juice: 'mid', sound: 'on' };
const STORE = 'fruitslice:m0';
let tune = { ...DEFAULTS };
try {
  const saved = JSON.parse(localStorage.getItem(STORE)) || {};
  for (const o of OPTIONS) if (o.values.some((v) => v[0] === saved[o.key])) tune[o.key] = saved[o.key];
} catch (e) { /* 儲存被擋住就用預設值 */ }
const val = (key) => OPTIONS.find((o) => o.key === key).values.find((v) => v[0] === tune[key])[2];

// ---- 狀態 ----
let view = makeView(innerWidth, innerHeight), sprites = {}, dpr = 1;
let running = false, now = 0, last = 0, slow = 0, shake = 0;
let rng = makeRng(Date.now()), wave = 0, nextWave = 0.4;
let fruits = [], halves = [], drops = [], stains = [], notes = [];
let cuts = 0, best = 0, combo = 0, lastCut = null, lastPos = null;

function resize() {
  const w = innerWidth, h = innerHeight;
  dpr = Math.min(2, devicePixelRatio || 1);
  const old = view;
  view = makeView(w, h, val('size'));
  for (const c of [wall, stage, counter]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  for (const [c, draw] of [[wall, drawWall], [counter, drawCounter]]) {
    const k = c.getContext('2d'); k.setTransform(dpr, 0, 0, dpr, 0, 0); draw(k, w, h);
  }
  if (old.w !== w || old.h !== h) { halves = []; drops = []; stains = []; blade = null; }
  sprites = buildSprites(view.r * dpr);
}

function reset() {
  fruits = []; halves = []; drops = []; stains = []; notes = [];
  cuts = best = combo = 0; lastCut = lastPos = null; wave = 0; nextWave = now + 0.4;
  showStats();
}
function showStats() { $('#cuts').textContent = cuts; $('#best').textContent = best; }

// ---- 刀：只認第一根手指 ----
let blade = null;      // { id, prev, recent, queue }
let trail = [];

stage.addEventListener('pointerdown', (e) => {
  if (blade || !running || (e.pointerType === 'mouse' && e.button !== 0)) return;
  e.preventDefault();
  audio.unlock();
  try { stage.setPointerCapture(e.pointerId); } catch (err) { /* 指標已離開 */ }
  const p = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  blade = { id: e.pointerId, prev: p, recent: [p], queue: [] };
  trail = [];
});
stage.addEventListener('pointermove', (e) => {
  if (!blade || e.pointerId !== blade.id) return;
  const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const c of list.length ? list : [e]) blade.queue.push({ x: c.clientX, y: c.clientY, t: c.timeStamp });
});
function release(e) {
  if (!blade || e.pointerId !== blade.id) return;
  useBlade(last, last, now, now);                // 放開前最後一小段也要算
  blade = null; endCombo();
}
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('contextmenu', (e) => e.preventDefault());

// 把這一格收到的觸控點逐段檢查；每個點換算成當下的遊戲時間
function useBlade(t0, t1, sim0, sim1) {
  const short = Math.min(view.w, view.h);
  for (const p of blade.queue) {
    const k = t1 > t0 ? Math.max(0, Math.min(1, (p.t - t0) / (t1 - t0))) : 1;
    const sim = sim0 + (sim1 - sim0) * k, prev = blade.prev;
    const prevSim = blade.sim === undefined ? sim : blade.sim;
    blade.recent.push(p);
    while (blade.recent.length > 2 && p.t - blade.recent[0].t > 60) blade.recent.shift();
    const from = blade.recent[0];
    const speed = Math.hypot(p.x - from.x, p.y - from.y) / short / Math.max(0.004, (p.t - from.t) / 1000);
    if (speed >= MIN_SPEED) {
      trail.push({ x: p.x, y: p.y, t: p.t });
      if (speed > 1.6) audio.swish(speed);
      const dir = Math.atan2(p.y - from.y, p.x - from.x);
      for (const f of fruits.slice()) {
        if (sim < f.born) continue;
        const c0 = fruitAt(f, Math.max(0, prevSim - f.born), view), c1 = fruitAt(f, sim - f.born, view);
        const s = SHAPES[f.kind];
        const hit = hitFruit(prev, p, c0, c1, c1.rot, s.a * view.r, s.b * view.r, val('tol') * view.r);
        if (hit) cut(f, c1, p, dir, speed, sim, hit.center);
      }
    }
    blade.prev = p; blade.sim = sim;
  }
  blade.queue.length = 0;
}

function cut(f, c, p, dir, speed, sim, center) {
  fruits.splice(fruits.indexOf(f), 1);
  const s = SHAPES[f.kind], nx = -Math.sin(dir), ny = Math.cos(dir);
  const off = (p.x - c.x) * nx + (p.y - c.y) * ny;
  const face = cutFace(c.rot, s.a * view.r, s.b * view.r, dir, off);
  const before = fruitAt(f, Math.max(0, sim - f.born - 0.01), view);
  const vx = (c.x - before.x) * 100, vy = (c.y - before.y) * 100;
  const push = Math.min(3, speed) * view.r * 0.35;
  for (const side of [-1, 1]) {
    halves.push({
      kind: f.kind, x: c.x, y: c.y, side, dir, rot: 0, bodyRot: c.rot - dir, face, age: 0, g: c.gravity * 0.85,
      vx: vx * 0.6 + nx * side * view.r * 3.3 + Math.cos(dir) * push,
      vy: vy * 0.45 - view.r * 1.5 + ny * side * view.r * 3.3 + Math.sin(dir) * push,
      spin: side * (0.5 + Math.random() * 0.9) * (Math.cos(dir) >= 0 ? 1 : -1),
      tilt: 1.02 + Math.random() * 0.22
    });
  }
  splash(f.kind, c, dir, speed);
  if (lastCut === null || sim - lastCut > COMBO_GAP) endCombo();
  combo = nextCombo(combo, lastCut, sim); lastCut = sim; lastPos = { x: c.x, y: c.y };
  cuts++; best = Math.max(best, combo); showStats();
  if (center) note('正中', c.x, c.y - view.r * 1.15, 0.8);
  audio.slice(f.kind, combo);
  if (navigator.vibrate && e2touch) navigator.vibrate(8);
  if (!calm.matches) { slow = Math.max(slow, combo >= 3 ? 0.09 : 0.035); if (combo >= 3) shake = 1; }
}
let e2touch = false;
stage.addEventListener('pointerdown', (e) => { e2touch = e.pointerType === 'touch'; }, true);

function endCombo() {
  if (combo >= 3 && lastPos) note(`${combo} 顆連切`, lastPos.x, lastPos.y - view.r * 0.2, 1.3);
  combo = 0; lastCut = null;
}
function note(text, x, y, size) {
  const m = view.r * 1.6;
  notes.push({ text, x: Math.max(m, Math.min(view.w - m, x)), y: Math.max(110, y), size, age: 0 });
}

function splash(kind, c, dir, speed) {
  const colors = JUICE[kind], amount = val('juice') * (calm.matches ? 0.25 : 1), n = Math.round(22 * amount);
  for (let i = 0; i < n && drops.length < 260; i++) {
    const along = Math.random() < 0.72, a = along ? dir + (Math.random() - 0.5) * 0.7 : Math.random() * 7;
    const v = view.r * (2 + Math.random() * 7) * (along ? Math.min(1.5, 0.7 + speed * 0.12) : 0.55);
    const spread = (Math.random() - 0.5) * view.r * 1.8;
    drops.push({
      x: c.x + Math.cos(dir) * spread, y: c.y + Math.sin(dir) * spread, vx: Math.cos(a) * v, vy: Math.sin(a) * v - view.r * 1.2,
      r: view.r * (0.02 + Math.random() ** 2.5 * 0.075), color: colors[i % colors.length], age: 0, life: 0.45 + Math.random() * 0.45
    });
  }
  const blobs = [];
  for (let i = 0; i < 9; i++) {
    const a = dir + (Math.random() - 0.5) * 1.1 + (i % 4 === 0 ? Math.PI : 0), d = Math.random() ** 0.7 * view.r * 1.5;
    blobs.push([Math.cos(a) * d, Math.sin(a) * d, view.r * (0.06 + Math.random() * 0.2) * (1.2 - d / view.r / 2)]);
  }
  if (amount > 0.3) stains.push({ x: c.x, y: c.y, color: colors[0], blobs, age: 0 });
  if (stains.length > 14) stains.shift();
}

// ---- 每一格更新 ----
function step(dt) {
  while (now >= nextWave) {
    for (const f of makeWave(rng, wave++, val('amount'), val('speed'))) fruits.push({ ...f, born: nextWave + f.delay });
    nextWave += 1.55 * val('speed');
  }
  fruits = fruits.filter((f) => now - f.born < f.air);
  for (const h of halves) { h.age += dt; h.vy += h.g * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.spin * dt; }
  halves = halves.filter((h) => h.y < view.h + view.r * 2.5);
  for (const d of drops) { d.age += dt; d.vy += view.h * 1.7 * dt; d.vx *= 1 - 1.6 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
  drops = drops.filter((d) => d.age < d.life);
  for (const s of stains) s.age += dt;
  stains = stains.filter((s) => s.age < 2.6);
  if (lastCut !== null && now - lastCut > COMBO_GAP) endCombo();
}

// ---- 繪製 ----
function drawBody(kind, rot) {
  const size = SPRITE_SPAN * view.r;
  g.rotate(rot); g.drawImage(sprites[kind].body, -size, -size, size * 2, size * 2);
}
function drawFruit(f) {
  const p = fruitAt(f, now - f.born, view), r = view.r;
  g.save(); g.translate(p.x, p.y); g.save(); drawBody(f.kind, p.rot); g.restore();
  g.globalAlpha = 0.5; g.fillStyle = '#fff';             // 亮點固定在左上，不跟著水果轉
  g.beginPath(); g.ellipse(-r * 0.36, -r * 0.42, r * 0.2, r * 0.1, -0.75, 0, 7); g.fill();
  g.restore();
}
// 半顆水果＝外皮的一側＋正在轉向玩家的切面。切面的短邊隨傾斜角度張開。
function drawHalf(h) {
  const f = h.face, far = view.r * 4, open = 1 - (1 - Math.min(1, h.age / 0.32)) ** 3;
  const pivot = f.offset + h.side * f.support * 0.35;
  g.save(); g.translate(h.x, h.y); g.rotate(h.dir);
  g.translate(0, pivot); g.rotate(h.rot); g.translate(0, -pivot);
  g.save();
  g.beginPath(); g.rect(-far, h.side > 0 ? f.offset - 0.5 : -far, far * 2, h.side > 0 ? far : far + f.offset + 0.5); g.clip();
  drawBody(h.kind, h.bodyRot);
  g.restore();
  const ry = f.depth * Math.sin(0.1 + (h.tilt - 0.1) * open);
  g.translate(f.mid, f.offset);
  g.scale(f.half * FACE_SPAN, ry * FACE_SPAN);
  g.drawImage(sprites[h.kind].face, -1, -1, 2, 2);
  g.restore();
}
const taper = (k) => (k < 0.8 ? (k / 0.8) ** 0.8 : Math.sqrt(Math.max(0, 1 - (k - 0.8) / 0.2)));   // 前後都收尖
function drawTrail(ts) {
  trail = trail.filter((p) => ts - p.t < 150);
  if (trail.length < 2) return;
  const wide = view.r * 0.17;
  for (const [k, color] of [[1.9, 'rgba(18,70,74,.38)'], [1, '#ffffff']]) {
    const up = [], down = [];
    trail.forEach((p, i) => {
      const a = trail[Math.max(0, i - 1)], b = trail[Math.min(trail.length - 1, i + 1)];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = wide * k * taper(i / (trail.length - 1)) * (1 - (ts - p.t) / 150) * 0.5;
      const nx = -(b.y - a.y) / d * w, ny = (b.x - a.x) / d * w;
      up.push([p.x + nx, p.y + ny]); down.unshift([p.x - nx, p.y - ny]);
    });
    g.fillStyle = color; g.beginPath();
    [...up, ...down].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath(); g.fill();
  }
}
function draw(ts) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, view.w, view.h);
  if (shake > 0.02) g.translate((Math.random() - 0.5) * 7 * shake, (Math.random() - 0.5) * 7 * shake);
  for (const s of stains) {
    g.globalAlpha = 0.3 * Math.min(1, (2.6 - s.age) / 1.6); g.fillStyle = s.color; g.beginPath();
    for (const [x, y, r] of s.blobs) { g.moveTo(s.x + x + r, s.y + y + s.age * 5); g.arc(s.x + x, s.y + y + s.age * 5, r, 0, 7); }
    g.fill();
  }
  g.globalAlpha = 1;
  for (const f of fruits) if (now >= f.born) drawFruit(f);
  for (const h of halves) drawHalf(h);
  for (const d of drops) {
    g.globalAlpha = Math.min(1, (d.life - d.age) / 0.2); g.fillStyle = d.color;
    const v = Math.hypot(d.vx, d.vy), long = d.r * (1 + Math.min(0.9, v / view.r / 9));
    g.beginPath(); g.ellipse(d.x, d.y, long, d.r, Math.atan2(d.vy, d.vx), 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  drawTrail(ts);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const n of notes) {
    const pop = calm.matches ? 1 : 0.7 + 0.3 * Math.min(1, n.age / 0.1), size = Math.max(20, view.r * 0.4) * n.size * pop;
    g.globalAlpha = Math.min(1, (0.9 - n.age) / 0.25);
    g.font = `900 ${size}px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif`;
    g.lineWidth = size * 0.24; g.strokeStyle = '#fffaf0'; g.strokeText(n.text, n.x, n.y - n.age * 34);
    g.fillStyle = '#a5281f'; g.fillText(n.text, n.x, n.y - n.age * 34);
  }
  g.globalAlpha = 1;
}

function frame(ts) {
  if (!running) return;
  const real = Math.min(0.05, Math.max(0, (ts - last) / 1000));      // 卡頓或切回分頁時不補跑
  const rate = slow > 0 ? 0.25 : 1;                                  // 切中瞬間稍微放慢，手感更紮實
  slow = Math.max(0, slow - real); shake *= Math.exp(-real * 14);
  const sim0 = now; now += real * rate;
  if (blade) useBlade(last, ts, sim0, now);
  step(real * rate);
  for (const n of notes) n.age += real;
  notes = notes.filter((n) => n.age < 0.9);
  draw(ts);
  last = ts;
  requestAnimationFrame(frame);
}
function play() { if (running) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
function pause() { running = false; blade = null; trail = []; }

// ---- 開始與調整面板 ----
const intro = $('#intro'), panel = $('#panel'), openBtn = $('#open');
let started = false, back = null;

function showLayer(el, on) {
  el.hidden = !on;
  $('#hud').inert = on;
}
function start() { audio.unlock(); started = true; showLayer(intro, false); play(); }
$('#start').addEventListener('click', start);

const rows = $('#rows');
for (const o of OPTIONS) {
  const row = document.createElement('div');
  row.className = 'row'; row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', o.label);
  row.innerHTML = `<span class="name">${o.label}</span><span class="set">${o.values.map((v) =>
    `<button type="button" role="radio" data-key="${o.key}" data-v="${v[0]}">${v[1]}</button>`).join('')}</span>`;
  rows.append(row);
}
function paintRows() {
  for (const b of rows.querySelectorAll('button')) {
    const on = tune[b.dataset.key] === b.dataset.v;
    b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1;
  }
}
function choose(b) {
  tune[b.dataset.key] = b.dataset.v;
  applyTune(); b.focus();
}
function applyTune() {
  try { localStorage.setItem(STORE, JSON.stringify(tune)); } catch (e) { /* 不能存就只在這次有效 */ }
  audio.setSound(!!val('sound')); resize(); paintRows();
}
rows.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choose(b); });
rows.addEventListener('keydown', (e) => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  const b = e.target.closest('button');
  if (!step || !b) return;
  e.preventDefault();
  const all = [...b.parentElement.children]; choose(all[(all.indexOf(b) + step + all.length) % all.length]);
});
function openPanel() { pause(); back = document.activeElement; showLayer(panel, true); $('#close').focus(); }
function closePanel() { showLayer(panel, false); audio.unlock(); play(); if (back) back.focus({ preventScroll: true }); }
openBtn.addEventListener('click', openPanel);
$('#close').addEventListener('click', closePanel);
$('#again').addEventListener('click', () => { reset(); closePanel(); });
$('#defaults').addEventListener('click', () => { tune = { ...DEFAULTS }; applyTune(); });
panel.addEventListener('pointerdown', (e) => { if (e.target === panel) { e.preventDefault(); closePanel(); } });
addEventListener('keydown', (e) => {
  if (!started) return;
  if (e.key === 'Escape') { panel.hidden ? openPanel() : closePanel(); }
  if (e.key === 'Tab' && !panel.hidden) {
    const f = [...panel.querySelectorAll('button')].filter((b) => b.tabIndex === 0), i = f.indexOf(document.activeElement);
    e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause(); else if (started && panel.hidden) play();
});
addEventListener('resize', resize);

audio.setSound(!!val('sound')); resize(); paintRows(); showLayer(intro, true); $('#start').focus({ preventScroll: true });
window.__m0 = { fruits: () => fruits.filter((f) => now >= f.born).map((f) => ({ kind: f.kind, ...fruitAt(f, now - f.born, view) })), stats: () => ({ cuts, best, halves: halves.length, drops: drops.length, r: view.r, running }) };
