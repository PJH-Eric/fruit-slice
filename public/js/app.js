// 流程與輸入：首頁 → 倒數 → 遊戲 → 結算，以及暫停、設定、本機紀錄。
import { MIN_SPEED, fruitAt } from './rules.js';
import { createRound, advance, strike, strikeLane, liftBlade, recount, timeLeft, isPlaying, accuracy } from './round.js';
import { createRenderer } from './render.js';
import { icon } from './art.js';
import * as audio from './audio.js';

const $ = (s) => document.querySelector(s);
const stage = $('#stage');
const view = createRenderer({ wall: $('#wall'), stage, counter: $('#counter') });

// ---- 本機紀錄與設定 ----
const STORE = 'fruitslice:v1';
const CHOICES = [
  { key: 'sound', label: '音效', values: [['on', '開', 1], ['off', '關', 0]] },
  { key: 'juice', label: '果汁量', values: [['low', '少', 0.4], ['mid', '標準', 1], ['high', '多', 1.8]] }
];
const DEFAULTS = { sound: 'on', juice: 'mid' };
const data = { settings: { ...DEFAULTS }, best: { timed: 0 } };
let canSave = true;
try {
  const saved = JSON.parse(localStorage.getItem(STORE)) || {};
  for (const c of CHOICES) if (c.values.some((v) => v[0] === saved.settings?.[c.key])) data.settings[c.key] = saved.settings[c.key];
  if (Number.isFinite(saved.best?.timed) && saved.best.timed > 0) data.best.timed = Math.floor(saved.best.timed);
} catch (e) { /* 壞資料或儲存被擋：用預設值繼續 */ }
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(data)); canSave = true; } catch (e) { canSave = false; }
}
const setting = (key) => CHOICES.find((c) => c.key === key).values.find((v) => v[0] === data.settings[key])[2];

// ---- 畫面狀態 ----
let screen = 'home';            // home｜game｜pause｜over
let round = null, looping = false, last = 0, slow = 0, ending = 0, keysShown = false;
let blade = null, trail = [];
const layers = { home: $('#home'), pause: $('#pause'), result: $('#result'), settings: $('#settings') };
let opener = null;

function show(name) {           // 同時只開一層；null 表示回到遊戲
  for (const [k, el] of Object.entries(layers)) el.hidden = k !== name;
  $('#top').inert = name === 'pause' || name === 'result' || name === 'settings';
  $('#keys').hidden = !(keysShown && name === null);
}
const openLayer = () => Object.values(layers).find((el) => !el.hidden);

function goHome() {
  screen = 'home'; round = null; stopLoop(); view.clear(); view.draw(null, [], 0);
  $('#play').hidden = true; $('#count').hidden = true; document.body.classList.remove('hurry', 'stung');
  $('#homeBest').textContent = data.best.timed ? `最高分 ${data.best.timed.toLocaleString('en-US')}` : '還沒有紀錄，來切第一局';
  show('home'); $('#start').focus({ preventScroll: true });
}
function newRound() {
  const fixed = new URLSearchParams(location.search).get('seed');
  audio.unlock(); view.clear();
  round = createRound(fixed ? Number(fixed) >>> 0 : (Math.random() * 2 ** 32) >>> 0);
  screen = 'game'; ending = 0; slow = 0; blade = null; trail = []; hud = {};
  document.body.classList.remove('hurry', 'stung');
  $('#play').hidden = false; show(null); paintHud(); startLoop();
  if (document.activeElement) document.activeElement.blur();
}
function pause() {
  if (screen !== 'game' || round.over) return;
  dropBlade(); screen = 'pause'; stopLoop(); $('#count').hidden = true;
  show('pause'); $('#resume').focus({ preventScroll: true });
}
function resume() { audio.unlock(); screen = 'game'; recount(round); show(null); startLoop(); }

function openSettings() {
  opener = document.activeElement;
  if (screen === 'game') { if (round.over) return; pause(); }
  show('settings'); $('#closeSettings').focus({ preventScroll: true });
}
function closeSettings() {
  audio.unlock();
  if (screen === 'pause') { show('pause'); $('#resume').focus({ preventScroll: true }); } else { show('home'); (opener || $('#start')).focus({ preventScroll: true }); }
}

function finishRound() {
  screen = 'over'; stopLoop();
  const isBest = round.score > data.best.timed;
  if (isBest) { data.best.timed = round.score; save(); audio.record(); }
  $('#score2').textContent = round.score.toLocaleString('en-US');
  $('#newBest').hidden = !isBest;
  $('#oldBest').hidden = isBest; $('#oldBest').textContent = `最高分 ${data.best.timed.toLocaleString('en-US')}`;
  $('#noSave').hidden = canSave;
  const facts = [['切開水果', `${round.cuts} 顆`], ['命中率', `${Math.round(accuracy(round) * 100)}%`], ['最多連切', `${round.bestCombo} 顆`], ['正中', `${round.centers} 次`], ['切到蜂窩', `${round.hives} 次`]];
  $('#facts').innerHTML = facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  show('result'); $('#again').focus({ preventScroll: true });
}

// ---- 刀：只認第一根手指 ----
function dropBlade() { if (blade) { blade = null; handle(liftBlade(round)); } trail = []; }
stage.addEventListener('pointerdown', (e) => {
  if (blade || screen !== 'game' || (e.pointerType === 'mouse' && e.button !== 0)) return;
  e.preventDefault(); audio.unlock();
  try { stage.setPointerCapture(e.pointerId); } catch (err) { /* 指標已離開 */ }
  const p = { x: e.clientX, y: e.clientY, t: e.timeStamp };
  blade = { id: e.pointerId, touch: e.pointerType === 'touch', prev: p, sim: null, recent: [p], queue: [] };
  trail = [];
});
stage.addEventListener('pointermove', (e) => {
  if (!blade || e.pointerId !== blade.id) return;
  const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const c of list.length ? list : [e]) blade.queue.push({ x: c.clientX, y: c.clientY, t: c.timeStamp });
});
function release(e) {
  if (!blade || e.pointerId !== blade.id) return;
  useBlade(last, last, round.t, round.t);                 // 放開前最後一小段也要算
  blade = null; handle(liftBlade(round));
}
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('contextmenu', (e) => e.preventDefault());

// 這一格收到的觸控點逐段檢查；每個點換算成當下的遊戲時間
function useBlade(t0, t1, sim0, sim1) {
  const short = Math.min(view.view.w, view.view.h);
  for (const p of blade.queue) {
    const k = t1 > t0 ? Math.max(0, Math.min(1, (p.t - t0) / (t1 - t0))) : 1, sim = sim0 + (sim1 - sim0) * k;
    blade.recent.push(p);
    while (blade.recent.length > 2 && p.t - blade.recent[0].t > 60) blade.recent.shift();
    const from = blade.recent[0];
    const speed = Math.hypot(p.x - from.x, p.y - from.y) / short / Math.max(0.004, (p.t - from.t) / 1000);
    if (speed >= MIN_SPEED && isPlaying(round) && sim >= round.lockUntil) {
      trail.push(p); if (trail.length > 80) trail.shift();
      if (speed > 1.6) audio.swish(speed);
      const dir = Math.atan2(p.y - from.y, p.x - from.x);
      handle(strike(round, view.view, blade.prev, p, blade.sim ?? sim, sim, dir), { p, dir, speed, t: sim });
    }
    blade.prev = p; blade.sim = sim;
  }
  blade.queue.length = 0;
}

// 鍵盤：1～5 切整個直排
function cutLane(lane) {
  const v = view.view, x = (lane + 0.5) / 5 * v.w, ev = strikeLane(round, v, lane, view.floor);
  if (!keysShown) { keysShown = true; $('#keys').hidden = false; }
  if (!ev) return;
  const t = performance.now();
  trail = Array.from({ length: 9 }, (_, i) => ({ x, y: view.floor * (1 - i / 9), t: t - (8 - i) * 6 }));
  audio.swish(3);
  handle(ev, { p: null, dir: -Math.PI / 2, speed: 3, t: round.t });
}

// ---- 規則事件 → 畫面與聲音 ----
const signed = (n) => (n > 0 ? `+${n}` : `−${-n}`);
let lastSpot = { x: 0, y: 0 };
function handle(events, at) {
  const r = view.view.r;
  for (const e of events) {
    if (e.type === 'cut') {
      const c = view.split(e.item, at.p || center(e.item, at.t), at.dir, at.speed, at.t);
      lastSpot = c;
      view.note(e.center ? `正中 ${signed(e.gain)}` : signed(e.gain), c.x, c.y - r * 1.1, e.center ? 0.95 : 0.75);
      audio.slice(e.item.kind, e.combo);
      if (e.item.type === 'rainbow') { audio.rainbow(); view.note('得分加倍！', c.x, c.y - r * 1.7, 1.2); }
      if (e.item.type === 'big') audio.thunk();
      hit(e.combo >= 3 || e.item.type === 'big');
    } else if (e.type === 'crack') {
      view.crack(e.item, at.p || center(e.item, at.t), at.dir, at.speed, at.t); audio.slice('watermelon', 1); audio.thunk(); hit(false);
    } else if (e.type === 'combo') {
      view.note(`${e.count} 顆連切 ${signed(e.gain)}`, lastSpot.x, lastSpot.y - r * 0.2, 1.3); view.shake();
    } else if (e.type === 'hive') {
      const c = view.knock(e.item, at.dir, at.t);
      view.note(e.gain ? `蜂窩 ${signed(e.gain)}` : '小心蜂窩', c.x, c.y - r, 1.2, true); audio.sting(); view.shake(); trail = [];
      if (blade?.touch) navigator.vibrate?.([30, 40, 30]);
    } else if (e.type === 'launch') { if (e.item.type === 'hive') audio.buzz(); }
    else if (e.type === 'count') { showCount(e.n); audio.countBeep(); }
    else if (e.type === 'go') { showCount('開始！'); audio.goBeep(); }
    else if (e.type === 'last') { document.body.classList.add('hurry'); audio.tick(); }
    else if (e.type === 'phase') view.note(e.n === 1 ? '加速' : '大豐收', view.view.w / 2, view.view.h * 0.3, 1.5);
    else if (e.type === 'over') { audio.finish(); showCount('時間到'); ending = 1.1; document.body.classList.remove('hurry'); }
  }
}
const center = (f, t) => { const c = fruitAt(f, t - f.born, view.view); return { x: c.x, y: c.y }; };
function hit(strong) {                                     // 切中瞬間稍微放慢，手感更紮實
  if (!view.calm) slow = Math.max(slow, strong ? 0.09 : 0.035);
  if (blade?.touch) navigator.vibrate?.(8);
}
let countTimer = 0;
function showCount(text) {
  const el = $('#count');
  clearTimeout(countTimer);
  el.hidden = false; el.textContent = text; el.classList.toggle('word', typeof text === 'string');
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  if (typeof text === 'string') countTimer = setTimeout(() => { el.hidden = true; }, 650);
}

// ---- HUD：數字只由這裡更新 ----
let hud = {};
function put(key, value, fn) { if (hud[key] !== value) { hud[key] = value; fn(value); } }
function paintHud() {
  const left = timeLeft(round);
  put('score', round.score, (v) => { $('#score').textContent = v.toLocaleString('en-US'); });
  put('time', Math.ceil(left), (v) => { $('#time').textContent = v; });
  put('bar', Math.round(left / round.rule.duration * 400), (v) => { $('#bar').style.transform = `scaleX(${v / 400})`; });
  const twice = Math.ceil(round.doubleUntil - round.t);
  put('double', !round.over && twice > 0 ? twice : 0, (v) => { $('#double').hidden = !v; $('#double').textContent = `得分 ×2　${v} 秒`; });
  put('lock', !round.over && round.t < round.lockUntil, (v) => { document.body.classList.toggle('stung', v); $('#stung').hidden = !v; });
}

function frame(ts) {
  if (!looping) return;
  frameId = requestAnimationFrame(frame);                         // 先排下一格，單一錯誤不會讓遊戲停住
  const real = Math.min(0.05, Math.max(0, (ts - last) / 1000));   // 卡頓時不補跑
  const dt = real * (slow > 0 ? 0.25 : 1), playing = isPlaying(round), sim0 = round.t;
  slow = Math.max(0, slow - real);
  if (blade) useBlade(last, ts, sim0, playing ? Math.min(round.rule.duration, sim0 + dt) : sim0);
  last = ts;
  handle(advance(round, dt));
  view.update(dt, real); view.draw(round, trail, ts); paintHud();
  if (round.over && (ending -= real) <= 0) finishRound();
}
let frameId = 0;
function startLoop() { if (looping) return; looping = true; last = performance.now(); frameId = requestAnimationFrame(frame); }
function stopLoop() { looping = false; cancelAnimationFrame(frameId); }

// ---- 按鈕、設定與鍵盤 ----
$('#start').addEventListener('click', newRound);
$('#again').addEventListener('click', newRound);
$('#restart').addEventListener('click', newRound);
$('#resume').addEventListener('click', resume);
$('#toHome').addEventListener('click', goHome);
$('#toHome2').addEventListener('click', goHome);
$('#pauseBtn').addEventListener('click', pause);
$('#settingsBtn').addEventListener('click', openSettings);
$('#closeSettings').addEventListener('click', closeSettings);
$('#defaults').addEventListener('click', () => { Object.assign(data.settings, DEFAULTS); applySettings(); save(); });
layers.settings.addEventListener('pointerdown', (e) => { if (e.target === layers.settings) { e.preventDefault(); closeSettings(); } });

for (const c of CHOICES) {
  const row = document.createElement('div');
  row.className = 'row'; row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', c.label);
  row.innerHTML = `<span class="name">${c.label}</span><span class="set">${c.values.map((v) =>
    `<button type="button" role="radio" data-key="${c.key}" data-v="${v[0]}">${v[1]}</button>`).join('')}</span>`;
  $('#rows').append(row);
}
function applySettings() {
  audio.setSound(!!setting('sound')); view.setJuice(setting('juice'));
  for (const b of $('#rows').querySelectorAll('button')) {
    const on = data.settings[b.dataset.key] === b.dataset.v;
    b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1;
  }
}
function choose(b) { data.settings[b.dataset.key] = b.dataset.v; applySettings(); save(); b.focus(); if (b.dataset.v === 'on') { audio.unlock(); audio.countBeep(); } }
$('#rows').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choose(b); });
$('#rows').addEventListener('keydown', (e) => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], b = e.target.closest('button');
  if (!step || !b) return;
  e.preventDefault();
  const all = [...b.parentElement.children]; choose(all[(all.indexOf(b) + step + all.length) % all.length]);
});

addEventListener('keydown', (e) => {
  const layer = openLayer();
  if (e.key === 'Escape') {
    if (!layers.settings.hidden) closeSettings(); else if (screen === 'game') pause(); else if (screen === 'pause') resume();
    return;
  }
  if (e.key === 'Tab' && layer && layer !== layers.home) {          // 焦點留在彈窗裡
    const f = [...layer.querySelectorAll('button')].filter((b) => b.tabIndex === 0 && b.offsetParent), i = f.indexOf(document.activeElement);
    e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    return;
  }
  const lane = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
  if (lane && screen === 'game' && !e.repeat) { e.preventDefault(); audio.unlock(); cutLane(lane[1] - 1); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

let wide = innerWidth > innerHeight;
addEventListener('resize', () => {
  view.resize(); trail = [];
  const now = innerWidth > innerHeight;
  if (now !== wide && screen === 'game') pause();                   // 旋轉螢幕時先暫停
  wide = now;
  if (!looping) view.draw(round, [], 0);
});

for (const el of document.querySelectorAll('[data-icon]')) el.replaceWith(Object.assign(icon(el.dataset.icon, 128), { className: 'icon' }));
view.resize(); applySettings(); goHome();

// 自動檢查用：讀取狀態與快轉
window.__game = {
  state: () => ({ screen, ...(round && { t: round.t, count: round.count, score: round.score, cuts: round.cuts, missed: round.missed, bestCombo: round.bestCombo, hives: round.hives, centers: round.centers, over: round.over, locked: round.t < round.lockUntil, double: round.t < round.doubleUntil }), best: data.best.timed }),
  live: () => (round ? round.live.map((f) => ({ type: f.type, kind: f.kind, age: round.t - f.born, ...fruitAt(f, round.t - f.born, view.view) })) : []),
  jump(t) { round.count = 0; round.t = t; round.live = []; round.next = round.plan.findIndex((f) => f.born >= t); if (round.next < 0) round.next = round.plan.length; $('#count').hidden = true; }
};
