// 流程與輸入：選單 → 倒數 → 遊戲 → 結算，以及暫停、設定與語言。
import { MIN_SPEED, fruitAt } from './rules.js';
import { createRound, advance, strike, strikeLane, liftBlade, recount, timeLeft, isPlaying, accuracy, precision, starsOf } from './round.js';
import { TIMED, LEVELS, SHOPS, RULES, SCENE, TUTORIAL } from './modes.js';
import { createTutorial, runTutorial, STEPS } from './tutorial.js';
import { createRenderer } from './render.js';
import { icon, face } from './art.js';
import { store, DEFAULTS, addRound, clearRecords } from './storage.js';
import { t, num, LANGS, getLang, setLang, onLang, initLang } from './i18n.js';
import { el, stars, paintModes, paintLevels, paintBrief, paintDex, paintRecords } from './menus.js';
import { lobbyUrl } from './lobby.js';
import * as audio from './audio.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const stage = $('#stage');
const view = createRenderer({ wall: $('#wall'), stage, counter: $('#counter') });
store.load();

// ---- 畫面層：同時只開一層，返回時回到上一層 ----
let screen = 'home';            // home｜game｜pause｜over
let round = null, rule = TIMED, tut = null, afterTut = null, looping = false, last = 0, slow = 0, ending = 0, keysShown = false, startedAt = 0;
const layers = Object.fromEntries($$('[data-layer]').map((n) => [n.dataset.layer, n]));
const PAINT = { home: paintModes, levels: paintLevels, brief: () => paintBrief(rule), dex: () => paintDex(), records: paintRecords, result: () => paintResult() };
const FOCUS = { home: '#modes button', levels: '.now, #shops button:not(:disabled)', brief: '#briefGo', help: '#practice', dex: '#dexGrid [aria-pressed="true"]', records: '[data-back]', confirm: '[data-back]', settings: '[data-back]', pause: '#resume', result: '#next:not([hidden]), #again' };
let path = [];                  // 開著的層，最後一個看得到
const top = () => path[path.length - 1];
function render(focus = true) {
  for (const [k, n] of Object.entries(layers)) n.hidden = k !== top();
  $('#top').inert = !!top();
  $('#keys').hidden = !(keysShown && !top());
  $('#coach').hidden = !tut || !!top();
  if (!top()) return;
  PAINT[top()]?.();
  if (focus) layers[top()].querySelector(FOCUS[top()])?.focus({ preventScroll: true });
  layers[top()].querySelector('.card').scrollTop = 0;
  window.GameAnalytics?.pageView(top());
}
function open(name) { path.push(name); render(); }
function back() {
  audio.unlock();
  if (path.length < 2) { if (screen === 'pause') resume(); return; }
  const from = path.pop(); render();
  const link = { help: '[data-go="help"]', dex: '[data-go="dex"]', records: '[data-go="records"]', levels: '[data-mode="level"]', confirm: '#clear' }[from];
  if (link) layers[top()].querySelector(link)?.focus({ preventScroll: true });
}
function goHome() {
  screen = 'home'; round = null; tut = null; path = ['home']; stopLoop(); setMode('home');
  view.setScene('parlor'); view.clear(); view.draw(null, [], 0);
  $('#play').hidden = true; $('#count').hidden = true; $('#order').hidden = true; $('#double').hidden = true; $('#stung').hidden = true;
  audio.playMusic('parlor'); render();
}
const setMode = (id) => { document.body.className = id + (getLang() === 'en' ? ' en' : ''); };

// ---- 開始一局 ----
function choose(mode) {
  if (mode === 'level') { open('levels'); return; }
  rule = RULES[mode];
  if (mode !== 'kids' && !store.data.tutorial) startTutorial(newRound); else newRound();
}
function pickLevel(n) { rule = LEVELS[n - 1]; open('brief'); }
function goBrief() { if (!store.data.tutorial) startTutorial(newRound); else newRound(); }
const sceneOf = (r) => (r.level ? SHOPS[Math.floor((r.level - 1) / 10)] : SCENE[r.id]);
function begin(r) {
  const fixed = new URLSearchParams(location.search).get('seed');
  audio.unlock(); view.setScene(sceneOf(r)); view.clear(); view.setNoteTop(r.orders ? 150 : 112);
  round = createRound(r.seed ?? (fixed ? Number(fixed) >>> 0 : (Math.random() * 2 ** 32) >>> 0), r);
  screen = 'game'; path = []; ending = 0; slow = 0; blades.clear(); trails = []; hud = {}; shot = { rank: 0, wait: 0 }; result = null; startedAt = Date.now();
  setMode(r.id); $('#count').hidden = true;
  $('#play').hidden = false; $('#order').hidden = !r.orders;
  audio.playMusic(sceneOf(r)); render(); paintHud(); startLoop();
  document.activeElement?.blur();
}
function newRound() {
  tut = null; begin(rule);
  window.GameAnalytics?.start({ mode: 'solo', variant: rule.id, ...(rule.level && { difficulty: SHOPS[Math.floor((rule.level - 1) / 10)] }) });
}
function startTutorial(next) { afterTut = next; tut = createTutorial(); begin(TUTORIAL); coach(); }
function coach(prefix = '') { $('#coachText').textContent = `${Math.min(tut.step + 1, STEPS.length)}／${STEPS.length}　${prefix}${t(STEPS[Math.min(tut.step, STEPS.length - 1)].key)}`; }
function endTutorial() {
  store.update((d) => { d.tutorial = true; });
  tut = null; const next = afterTut; afterTut = null; next();
}

function pause() {
  if (screen !== 'game' || round.over) return;
  dropBlades(); screen = 'pause'; stopLoop(); $('#count').hidden = true; path = ['pause']; render();
}
function resume() { audio.unlock(); screen = 'game'; if (!tut) recount(round); path = []; render(); startLoop(); }
function openSettings() {
  if (top() === 'settings') return;
  closeLang();
  if (screen === 'game') { if (round.over) return; pause(); }
  open('settings');
}

// ---- 結算 ----
let result = null;
function finishRound() {
  screen = 'over'; stopLoop(); path = ['result'];
  const g = {
    id: `${startedAt}-${round.seed}`, mode: rule.id, at: Date.now(), score: round.score, time: Math.round(round.t * 100) / 100, cuts: round.cuts, kinds: round.kinds,
    level: rule.level || 0, stars: starsOf(round), bestCombo: round.bestCombo, centers: round.centers, hives: round.hives
  };
  result = { g, ...store.update((d) => addRound(d, g)) };
  if (result.isBest || g.stars === 3 || result.unlocked.length) audio.record();
  window.GameAnalytics?.end({ result: rule.orders ? (round.won ? 'win' : 'lose') : 'complete', score: round.score });
  render();
}
function paintResult() {
  if (!result) return;
  const { g, isBest, unlocked } = result, d = store.data, big = $('#resBig'), notes = [], facts = [];
  const note = (text, className = 'best') => notes.push(el('p', { className, textContent: text }));
  const row = (k, v) => facts.push(el('div', {}, el('dt', { textContent: t(k) }), el('dd', { textContent: v })));
  const secs = (v) => (Math.floor(v * 10) / 10).toFixed(1);
  let title = t('r.score');
  if (g.mode === 'timed') { big.textContent = num(g.score); if (!isBest) note(t('best.score', { n: num(d.best.timed) })); }
  if (g.mode === 'endless') { title = t('r.time'); big.replaceChildren(secs(g.time), el('small', { textContent: ' ' + t('sec', { n: '' }).trim() })); if (!isBest) note(t('best.time', { n: secs(d.best.endless) })); }
  if (g.mode === 'level') {
    title = `${t('lv', { n: g.level })}　${t(round.won ? 'r.win' : 'r.lose')}`; big.replaceChildren(...stars(g.stars));
    if (!round.won) note(t('r.left', { list: Object.entries(round.left).filter(([, n]) => n > 0).map(([k, n]) => `${t('f.' + k)} ${n}`).join(getLang() === 'en' ? ', ' : '、') }));
    row('r.prec', `${Math.round(precision(round) * 100)}%`); if (round.won) row('r.left2', t('sec', { n: Math.floor(timeLeft(round)) }));
  }
  if (g.mode === 'kids') {
    title = t('r.kids'); const fav = Object.entries(g.kinds).sort((a, b) => b[1] - a[1])[0]?.[0] || 'watermelon';
    big.replaceChildren(sticker(fav)); note(t('r.kidsN', { n: g.cuts }));
  } else {
    row('r.cuts', t('cutsN', { n: g.cuts })); if (g.mode === 'timed') row('r.acc', `${Math.round(accuracy(round) * 100)}%`);
    row('r.combo', t('cutsN', { n: g.bestCombo })); row('r.center', num(g.centers)); if (g.mode !== 'level' || g.level > 10) row('r.hive', num(g.hives));
  }
  if (isBest) note(t('r.new'), 'stamp');
  if (unlocked.length) note(t('r.ach', { list: unlocked.map((id) => t('a.' + id)).join(getLang() === 'en' ? ', ' : '、') }));
  if (!store.ok) note(t('r.nosave'));
  $('#resT').textContent = title; $('#resNotes').replaceChildren(...notes); $('#facts').replaceChildren(...facts);
  $('#shot').hidden = !shot.rank;
  const more = g.mode === 'level' && round.won && g.level < LEVELS.length;
  $('#next').hidden = !more; $('#pick').hidden = g.mode !== 'level'; $('#again').className = 'btn' + (more ? ' plain' : '');
}
function sticker(kind) {                                    // 幼幼班的貼紙：切得最多的水果
  const c = el('canvas', { width: 380, height: 380, className: 'sticker' }), k = c.getContext('2d');
  k.translate(190, 190); k.beginPath();
  for (let i = 0; i <= 200; i++) { const a = i / 200 * Math.PI * 2, r = 172 + 10 * Math.cos(a * 20); k.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  k.fillStyle = '#fffdf6'; k.fill(); k.lineWidth = 7; k.strokeStyle = '#a5281f'; k.stroke();
  k.beginPath(); k.arc(0, 0, 146, 0, 7); k.fillStyle = '#e8a91c'; k.fill();
  k.drawImage(face(kind, 260), -118, -118, 236, 236);
  return c;
}

// ---- 刀：平常只認第一根手指；幼幼班可以多指 ----
const blades = new Map();
let trails = [];
function dropBlades() { if (blades.size) { blades.clear(); handle(liftBlade(round)); } trails = []; }
stage.addEventListener('pointerdown', (e) => {
  if (screen !== 'game' || (blades.size && !rule.gentle) || (e.pointerType === 'mouse' && e.button !== 0)) return;
  e.preventDefault(); audio.unlock();
  try { stage.setPointerCapture(e.pointerId); } catch (err) { /* 指標已離開 */ }
  const p = { x: e.clientX, y: e.clientY, t: e.timeStamp }, trail = [];
  blades.set(e.pointerId, { touch: e.pointerType === 'touch', prev: p, sim: null, recent: [p], queue: round.rule.gentle ? [p] : [], trail });
  trails = [...trails.filter((x) => x.length), trail].slice(-6);
});
stage.addEventListener('pointermove', (e) => {
  const b = blades.get(e.pointerId);
  if (!b) return;
  const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const c of list.length ? list : [e]) b.queue.push({ x: c.clientX, y: c.clientY, t: c.timeStamp });
});
function release(e) {
  const b = blades.get(e.pointerId);
  if (!b) return;
  useBlade(b, last, last, round.t, round.t);               // 放開前最後一小段也要算
  blades.delete(e.pointerId); if (!blades.size) handle(liftBlade(round));
}
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('contextmenu', (e) => e.preventDefault());

// 這一格收到的觸控點逐段檢查；每個點換算成當下的遊戲時間
function useBlade(b, t0, t1, sim0, sim1) {
  const short = Math.min(view.view.w, view.view.h), gentle = round.rule.gentle;
  if (gentle && !b.queue.length) b.queue.push({ ...b.prev, t: t1 });   // 幼幼班：手指停著，水果碰上來也算
  for (const p of b.queue) {
    const k = t1 > t0 ? Math.max(0, Math.min(1, (p.t - t0) / (t1 - t0))) : 1, sim = sim0 + (sim1 - sim0) * k;
    b.recent.push(p);
    while (b.recent.length > 2 && p.t - b.recent[0].t > 60) b.recent.shift();
    const from = b.recent[0];
    const speed = Math.hypot(p.x - from.x, p.y - from.y) / short / Math.max(0.004, (p.t - from.t) / 1000);
    if ((gentle || speed >= MIN_SPEED) && isPlaying(round) && sim >= round.lockUntil) {
      if (speed >= MIN_SPEED) { b.trail.push(p); if (b.trail.length > 80) b.trail.shift(); }
      if (speed > 1.6) audio.swish(speed);
      const dir = speed > 0.05 ? Math.atan2(p.y - from.y, p.x - from.x) : 0.35;
      handle(strike(round, view.view, b.prev, p, b.sim ?? sim, sim, dir), { p, dir, speed, t: sim, touch: b.touch });
    }
    b.prev = p; b.sim = sim;
  }
  b.queue.length = 0;
}
// 鍵盤：1～5 切整個直排
function cutLane(lane) {
  const v = view.view, x = (lane + 0.5) / 5 * v.w, ev = strikeLane(round, v, lane, view.floor);
  if (!keysShown) { keysShown = true; $('#keys').hidden = false; }
  if (!ev) return;
  const now = performance.now();
  trails = [Array.from({ length: 9 }, (_, i) => ({ x, y: view.floor * (1 - i / 9), t: now - (8 - i) * 6 }))];
  audio.swish(3);
  handle(ev, { p: null, dir: -Math.PI / 2, speed: 3, t: round.t });
}

// ---- 規則事件 → 畫面與聲音 ----
const signed = (n) => (n > 0 ? `+${n}` : `−${-n}`);
let lastSpot = { x: 0, y: 0 }, shot = { rank: 0, wait: 0 }, missNote = 0;
function best(rank, c) { if (rank > shot.rank && !tut) shot = { rank, wait: 0.13, x: c.x, y: c.y - view.view.r * 0.6 }; }   // 等切面張開再拍
function handle(events, at) {
  const r = view.view.r, scored = round.rule.id === 'timed' || round.rule.id === 'endless';
  if (tut) tutEvents.push(...events);
  for (const e of events) {
    if (e.type === 'cut') {
      const c = view.split(e.item, at.p || center(e.item, at.t), at.dir, at.speed, at.t);
      lastSpot = c;
      if (round.rule.gentle) { view.note(t('f.' + e.item.kind), c.x, c.y - r * 1.7, 1.25); speak(e.item.kind); }
      else if (round.rule.orders) { if (!e.useful) view.note(t('n.wrong'), c.x, c.y - r * 1.1, 0.7, true); else bump(e.item.kind); }
      else if (scored) view.note(e.center ? `${t('n.center')} ${signed(e.gain)}` : signed(e.gain), c.x, c.y - r * 1.1, e.center ? 0.95 : 0.75);
      audio.slice(e.item.kind, e.combo);
      if (e.item.type === 'rainbow') { audio.rainbow(); view.note(t('n.double'), c.x, c.y - r * 1.7, 1.2); }
      if (e.item.type === 'big') audio.thunk();
      best(e.combo * 2 + (e.item.type === 'big' ? 3 : e.center ? 1 : 0), c);
      hit(e.combo >= 3 || e.item.type === 'big', at);
    } else if (e.type === 'crack') {
      view.crack(e.item, at.p || center(e.item, at.t), at.dir, at.speed, at.t); audio.slice('watermelon', 1); audio.thunk(); hit(false, at);
    } else if (e.type === 'combo') {
      if (!round.rule.gentle) { view.note(t('n.combo', { n: e.count }) + (scored ? ` ${signed(e.gain)}` : ''), lastSpot.x, lastSpot.y + r * 0.35, 1.3); view.shake(); }
    } else if (e.type === 'hive') {
      const c = view.knock(e.item, at.dir, at.t);
      view.note(scored && e.gain ? `${t('n.hive')} ${signed(e.gain)}` : t('n.hive0'), c.x, c.y - r, 1.2, true); audio.sting(); view.shake(); trails = [];
      if (at.touch) navigator.vibrate?.([30, 40, 30]);
    } else if (e.type === 'launch') { if (e.item.type === 'hive') audio.buzz(); }
    else if (e.type === 'life') { audio.thunk(); }
    else if (e.type === 'miss') { if (round.rule.lives && round.t - missNote > 0.05) { missNote = round.t; view.note(t('n.miss'), center(e.item, round.t).x, view.floor - r * 0.6, 1, true); } }
    else if (e.type === 'served') { audio.rainbow(); view.note(t('lv.new'), view.view.w / 2, view.view.h * 0.38, view.view.w < 600 ? 0.85 : 1.1); }
    else if (e.type === 'count') { showCount(e.n); audio.countBeep(); }
    else if (e.type === 'go') { showCount(t('go')); audio.goBeep(); }
    else if (e.type === 'last') { document.body.classList.add('hurry'); audio.tick(); }
    else if (e.type === 'phase') view.note(t(round.rule.id === 'timed' && e.n === 2 ? 'n.rush' : 'n.fast'), view.view.w / 2, view.view.h * 0.3, round.rule.lives ? 1.1 : 1.5);
    else if (e.type === 'over') { audio.finish(); showCount(t(e.won ? 'served' : round.rule.lives ? 'over' : 'timeup')); ending = 1.1; document.body.classList.remove('hurry'); }
  }
  return events;
}
const center = (f, at) => { const c = fruitAt(f, at - f.born, view.view); return { x: c.x, y: c.y }; };
function hit(strong, at) {                                   // 切中瞬間稍微放慢，手感更紮實
  if (!view.calm) slow = Math.max(slow, strong ? 0.09 : 0.035);
  if (at.touch) navigator.vibrate?.(8);
}
function speak(kind) {
  const s = window.speechSynthesis;
  if (!s || store.data.settings.voice !== 'on') return;
  const lang = { 'zh-Hant': 'zh-TW', 'zh-Hans': 'zh-CN', en: 'en' }[getLang()], voices = s.getVoices();
  const voice = voices.find((v) => v.lang.replace('_', '-').startsWith(lang)) || voices.find((v) => v.lang.startsWith(lang.slice(0, 2)));
  if (!voice) return;                                        // 沒有對應語音就只顯示文字
  s.cancel(); const u = new SpeechSynthesisUtterance(t('f.' + kind)); u.voice = voice; u.lang = voice.lang; u.rate = 0.95; s.speak(u);
}
let countTimer = 0;
function showCount(text) {
  const n = $('#count');
  clearTimeout(countTimer);
  n.hidden = false; n.textContent = text; n.classList.toggle('word', typeof text === 'string');
  n.style.animation = 'none'; void n.offsetWidth; n.style.animation = '';
  if (typeof text === 'string') countTimer = setTimeout(() => { n.hidden = true; }, 650);
}

// ---- HUD：數字只由這裡更新 ----
let hud = {};
function put(key, value, fn) { if (hud[key] !== value) { hud[key] = value; fn(value); } }
function paintHud() {
  const r = round.rule, left = timeLeft(round), lang = getLang(), score = r.orders ? t('lv', { n: r.level }) : r.gentle ? num(round.cuts) : num(round.score);
  $('#play .clock').hidden = $('#play .score').hidden = !!r.scripted;
  put('name', lang + r.id, () => { $('#scoreName').textContent = r.orders ? '' : t(r.gentle ? 'cutN' : 'score'); });
  put('score', score, (v) => { $('#score').textContent = v; });
  put('time', r.lives ? Math.floor(round.t) : Math.ceil(left), (v) => { $('#time').textContent = v; });
  put('bar', Math.round((r.lives ? 1 : left / r.duration) * 400), (v) => { $('#bar').style.transform = `scaleX(${v / 400})`; });
  put('lives', r.lives ? `${round.lives}${lang}` : '', (v) => {
    const n = $('#lives'); n.hidden = !v; if (!v) return;
    n.innerHTML = [0, 1, 2].map((i) => `<svg viewBox="0 0 22 28" class="${i < round.lives ? '' : 'gone'}"><path d="M3 7h16l-2 19H5z" fill="#e8a91c" stroke="#26443f" stroke-width="2"/><path d="M12 7l3-6h4" fill="none" stroke="#a5281f" stroke-width="2.500"/></svg>`).join('');
    n.setAttribute('aria-label', t('lives', { n: round.lives }));
  });
  const twice = Math.ceil(round.doubleUntil - round.t);
  put('double', !round.over && twice > 0 ? twice + lang : '', (v) => { $('#double').hidden = !v; $('#double').textContent = t('tag.double', { n: twice }); });
  put('lock', !round.over && round.t < round.lockUntil, (v) => { document.body.classList.toggle('stung', v); $('#stung').hidden = !v; });
  if (r.orders) put('order', round.order + lang, paintOrder);
  if (r.orders) for (const [k, n] of Object.entries(round.left)) put('o' + round.order + k + lang, n, (v) => { const li = $(`#order [data-kind="${k}"]`); li.classList.toggle('ok', !v); li.querySelector('b').textContent = v || '✓'; });
}
function paintOrder() {
  const total = round.rule.orders.length;
  $('#order').replaceChildren(...(total > 1 ? [el('li', { className: 'turn', textContent: `${round.order + 1}／${total}` })] : []), ...Object.entries(round.left).map(([k, n]) => {
    const li = el('li', {}, icon(k, 80), t('f.' + k), el('b', { textContent: n || '✓' })); li.dataset.kind = k; return li;
  }));
}
function bump(kind) { const li = $(`#order [data-kind="${kind}"]`); if (!li) return; li.classList.remove('bump'); void li.offsetWidth; li.classList.add('bump'); }

function frame(ts) {
  if (!looping) return;
  frameId = requestAnimationFrame(frame);                         // 先排下一格，單一錯誤不會讓遊戲停住
  const real = Math.min(0.05, Math.max(0, (ts - last) / 1000));   // 卡頓時不補跑
  const dt = real * (slow > 0 ? 0.25 : 1), playing = isPlaying(round), sim0 = round.t;
  slow = Math.max(0, slow - real);
  for (const b of [...blades.values()]) useBlade(b, last, ts, sim0, playing ? Math.min(round.rule.duration, sim0 + dt) : sim0);
  last = ts;
  handle(advance(round, dt));
  view.update(dt, real); view.draw(round, trails, ts); paintHud();
  if (shot.wait > 0 && (shot.wait -= dt) <= 0) view.capture($('#shot canvas'), shot.x, shot.y);
  if (tut) stepTutorial();
  else if (round.over && (ending -= real) <= 0) finishRound();
}
let tutEvents = [], tutWait = 0;
function stepTutorial() {
  if (tut.done) { if (round.t > tutWait) endTutorial(); return; }
  const got = runTutorial(tut, round, tutEvents); tutEvents = [];
  if (got === 'done') { tutWait = round.t + 1; audio.rainbow(); $('#coachText').textContent = t('tut.done'); }
  else if (got) coach(got === 'next' ? t('tut.good') : t('tut.retry'));
}
let frameId = 0;
function startLoop() { if (looping) return; looping = true; last = performance.now(); frameId = requestAnimationFrame(frame); }
function stopLoop() { looping = false; cancelAnimationFrame(frameId); }

// ---- 設定 ----
const CHOICES = [
  { key: 'sound', values: ['on', 'off'] }, { key: 'music', values: ['on', 'off'] }, { key: 'voice', values: ['on', 'off'] }, { key: 'juice', values: ['low', 'mid', 'high'] }
];
for (const c of CHOICES) {
  const row = el('div', { className: 'row' }, el('span', { className: 'name' }), el('span', { className: 'set' }, ...c.values.map((v) => { const b = el('button', { type: 'button' }); b.setAttribute('role', 'radio'); b.dataset.key = c.key; b.dataset.v = v; return b; })));
  row.setAttribute('role', 'radiogroup'); row.dataset.name = 'set.' + c.key; $('#rows').append(row);
}
function applySettings() {
  const s = store.data.settings;
  audio.setSound(s.sound === 'on'); audio.setMusic(s.music === 'on'); view.setJuice({ low: 0.4, mid: 1, high: 1.8 }[s.juice]);
  for (const row of $$('#rows .row')) { row.setAttribute('aria-label', t(row.dataset.name)); row.firstChild.textContent = t(row.dataset.name); }
  for (const b of $$('#rows button')) { const on = s[b.dataset.key] === b.dataset.v; b.textContent = t(b.dataset.v); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }
}
function setOption(b) {
  store.update((d) => { d.settings[b.dataset.key] = b.dataset.v; }); applySettings(); b.focus();
  if (b.dataset.key === 'sound' && b.dataset.v === 'on') { audio.unlock(); audio.countBeep(); }
}
$('#rows').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setOption(b); });
$('#rows').addEventListener('keydown', (e) => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], b = e.target.closest('button');
  if (!step || !b) return;
  e.preventDefault(); const all = [...b.parentElement.children]; setOption(all[(all.indexOf(b) + step + all.length) % all.length]);
});
$('#defaults').addEventListener('click', () => { store.update((d) => { d.settings = { ...DEFAULTS }; }); applySettings(); });

// ---- 語言選單 ----
const menu = $('#langMenu');
for (const [id, name] of LANGS) { const li = el('li', { textContent: name, tabIndex: -1, lang: id }); li.setAttribute('role', 'option'); li.dataset.lang = id; menu.append(li); }
function closeLang(focus) { if (menu.hidden) return; menu.hidden = true; $('#langBtn').setAttribute('aria-expanded', 'false'); if (focus) $('#langBtn').focus(); }
$('#langBtn').addEventListener('click', () => {
  if (!menu.hidden) { closeLang(); return; }
  if (screen === 'game' && !round.over) pause();               // 選語言時遊戲先停
  menu.hidden = false; $('#langBtn').setAttribute('aria-expanded', 'true'); menu.querySelector('[aria-selected="true"]').focus();
});
menu.addEventListener('click', (e) => { const li = e.target.closest('li'); if (li) { setLang(li.dataset.lang); closeLang(true); } });
menu.addEventListener('keydown', (e) => {
  const all = [...menu.children], i = all.indexOf(document.activeElement), step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (step) { e.preventDefault(); all[(i + step + all.length) % all.length].focus(); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); document.activeElement.click(); }
  else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); closeLang(true); }
});
addEventListener('pointerdown', (e) => { if (!e.target.closest('#tools')) closeLang(); });
onLang(() => {
  document.body.classList.toggle('en', getLang() === 'en');
  for (const li of menu.children) li.setAttribute('aria-selected', li.dataset.lang === getLang());
  applySettings(); if (top()) PAINT[top()]?.();
  if (round) paintHud(); if (tut && !tut.done) coach();
});

// ---- 按鈕 ----
const on = (sel, fn) => $(sel).addEventListener('click', fn);
on('#modes', (e) => { const b = e.target.closest('button'); if (b) { audio.unlock(); choose(b.dataset.mode); } });
on('#shops', (e) => { const b = e.target.closest('button'); if (b) pickLevel(Number(b.dataset.level)); });
on('#dexGrid', (e) => { const b = e.target.closest('button'); if (b) { const y = $('#dex .card').scrollTop; paintDex(b.dataset.kind); $('#dex .card').scrollTop = innerWidth <= 760 ? 0 : y; $('#dexGrid [aria-pressed="true"]').focus({ preventScroll: true }); } });
on('#recBody', (e) => { if (e.target.id === 'clear') open('confirm'); });
on('#clearYes', () => { store.update(clearRecords); back(); });
on('#briefGo', goBrief); on('#again', newRound); on('#resume', resume);
on('#restart', () => (tut ? startTutorial(afterTut) : newRound()));
on('#next', () => { rule = LEVELS[rule.level]; goHomeTo('brief'); });
on('#pick', () => goHomeTo());
on('#practice', () => { startTutorial(goHome); });
on('#skip', endTutorial); on('#pauseBtn', pause); on('#settingsBtn', openSettings);
for (const b of $$('[data-back]')) b.addEventListener('click', back);
for (const b of $$('[data-home]')) b.addEventListener('click', goHome);
for (const b of $$('[data-go]')) b.addEventListener('click', () => { audio.unlock(); open(b.dataset.go); });
function goHomeTo(extra) { const keep = rule; goHome(); rule = keep; view.setScene(sceneOf(keep)); path = ['home', 'levels', ...(extra ? [extra] : [])]; render(); }
for (const n of $$('.layer')) n.addEventListener('pointerdown', (e) => { if (e.target === n && ['settings', 'brief', 'confirm'].includes(top())) { e.preventDefault(); back(); } });

addEventListener('keydown', (e) => {
  if (document.querySelector('.result-share-dialog-layer:not([hidden])')) return;      // 分享視窗自己處理按鍵
  if (e.key === 'Escape') {
    if (screen === 'game') pause(); else if (path.length > 1) back(); else if (screen === 'pause') resume();
    return;
  }
  if (e.key === 'Tab' && top() && top() !== 'home') {            // 焦點留在這一層與右上角工具
    const f = [...layers[top()].querySelectorAll('button, a[href]'), ...$$('#tools button')].filter((b) => b.tabIndex === 0 && !b.disabled && b.offsetParent), i = f.indexOf(document.activeElement);
    e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    return;
  }
  const lane = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
  if (lane && screen === 'game' && !e.repeat) { e.preventDefault(); audio.unlock(); cutLane(lane[1] - 1); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); audio.rest(document.hidden); });
let wide = innerWidth > innerHeight;
addEventListener('resize', () => {
  view.resize(); trails = [];
  const now = innerWidth > innerHeight;
  if (now !== wide) pause();                                     // 旋轉螢幕時先暫停
  wide = now;
  if (!looping) view.draw(round, [], 0);
});

// ---- 啟動 ----
for (const n of $$('[data-icon]')) n.replaceWith(Object.assign(icon(n.dataset.icon, 128), { className: 'icon' }));
const lobby = lobbyUrl(); $('#lobby').hidden = !lobby; if (lobby) $('#lobby').href = lobby;
view.resize(); initLang(); goHome();

// 自動檢查用：讀取狀態與快轉
window.__game = {
  state: () => ({ screen, layer: top() || null, mode: rule.id, ...(round && { t: round.t, count: round.count, score: round.score, cuts: round.cuts, missed: round.missed, bestCombo: round.bestCombo, hives: round.hives, centers: round.centers, over: round.over, won: round.won, lives: round.lives, order: round.order, left: round.left, stars: starsOf(round) }), tut: tut && tut.step, best: store.data.best.timed }),
  live: () => (round ? round.live.map((f) => ({ type: f.type, kind: f.kind, age: round.t - f.born, wanted: !round.left || round.left[f.kind] > 0, ...fruitAt(f, round.t - f.born, view.view) })) : []),
  jump(to) { round.count = 0; round.t = to; round.live = []; round.next = round.plan.findIndex((f) => f.born >= to); if (round.next < 0) round.next = round.plan.length; $('#count').hidden = true; }
};
