// 一局的規則：出水果、計分、訂單、蜂窩、倒數與結束。各模式的差別由 modes.js 的設定決定。
// 只吃「經過多久」和「刀痕」，回傳發生了哪些事；畫面與聲音照事件反應。
import { KINDS, TIMED, PRECISE } from './modes.js';
import { SHAPES, COMBO_GAP, TOLERANCE, fruitAt, hitFruit, nextCombo, makeRng, makeView } from './rules.js';

export const SCORE = { fruit: 10, center: 5, combo: [0, 0, 0, 15, 25, 40], big: 50, rainbow: 20, hive: -50 };
export const LOCK = 1;            // 切到蜂窩後停刀幾秒
export const DOUBLE = 5;          // 彩虹火龍果加倍幾秒
const BIG = { size: 1.45, cuts: 3, air: 1.4 };
export const PORTION = 3;         // 訂單裡，一顆大西瓜算 3 份西瓜
const LANES = 5, LANE_COOL = 0.3;

export const comboBonus = (n) => SCORE.combo[Math.min(n, SCORE.combo.length - 1)];

// ---- 出場順序 ----
const CHECK_VIEWS = [makeView(375, 812), makeView(1024, 768)];
const reach = (f, view) => view.r * (f.size || 1) * SHAPES[f.kind].a;

// 蜂窩和同一波的每顆水果，都要有至少 0.4 秒是明顯分開的，玩家才有機會只切水果
export function hiveIsFair(hive, fruits) {
  return CHECK_VIEWS.every((view) => fruits.every((f) => {
    let clear = 0;
    for (let t = Math.max(hive.born, f.born) + 0.3; t < Math.min(hive.born + hive.air, f.born + f.air) - 0.3; t += 0.05) {
      const a = fruitAt(hive, t - hive.born, view), b = fruitAt(f, t - f.born, view);
      if (Math.hypot(a.x - b.x, a.y - b.y) > (reach(hive, view) + reach(f, view)) * 1.05) clear += 0.05;
    }
    return clear >= 0.4;
  }));
}

function throwItem(rng, lane, lanes, at, rule, air) {
  const x0 = Math.min(1, Math.max(0, (lane + 0.5) / lanes + (rng() - 0.5) * 0.5 / lanes));
  const [low, high] = rule.apex || [0.6, 0.82];
  return {
    type: 'fruit', kind: null, size: rule.size || 1, need: 1, born: at,
    x0, x1: Math.min(1, Math.max(0, x0 + (0.5 - x0) * 0.35 + (rng() - 0.5) * 0.25)),
    apex: low + rng() * (high - low), air: (1.75 + rng() * 0.25) * air,
    rot0: rng() * Math.PI * 2, spin: (rng() < 0.5 ? -1 : 1) * (0.7 + rng() * 1.3)
  };
}
const pick = (rng, list) => list[Math.floor(rng() * list.length)];

// 訂單水果的份量：每張訂單各占一段時間，那段時間內至少飛出需求的 1.5 倍，所以一定做得完
export const supplyOf = (need) => Math.ceil(need * 1.5);
function fillOrders(rng, fruits, rule) {
  const part = rule.duration / rule.orders.length;
  const wanted = [...new Set(rule.orders.flatMap((o) => Object.keys(o)))];
  rule.orders.forEach((order, i) => {
    const here = fruits.filter((f) => f.born >= part * i && f.born < part * (i + 1));
    const bag = [];
    for (const [kind, need] of Object.entries(order)) {
      const big = kind === 'watermelon' ? here.filter((f) => f.type === 'big').length * PORTION : 0;
      for (let n = supplyOf(need) - big; n > 0; n--) bag.push(kind);
    }
    const slots = here.filter((f) => f.type === 'fruit');
    if (bag.length > slots.length) throw new Error(`第 ${rule.level} 關水果不夠：${slots.length} < ${bag.length}`);
    while (bag.length < slots.length) bag.push(pick(rng, rng() < 0.3 ? wanted : rule.others));   // 多出來的位置：三成放訂單水果，其餘放別的
    for (const f of slots) f.kind = bag.splice(Math.floor(rng() * bag.length), 1)[0];
  });
}

export function planRound(seed, rule = TIMED) {
  if (rule.scripted) return [];
  const rng = makeRng(seed), out = [];
  const rainbow = (rule.rainbowAt || []).slice(), big = (rule.bigAt || []).slice();
  let phase = 0;
  for (let at = 0.3; at <= rule.duration - 1.2; at += rule.phases[phase].gap) {
    while (at >= rule.phases[phase].until) phase++;
    const p = rule.phases[phase], count = p.min + Math.floor(rng() * (p.max - p.min + 1)), air = (rule.air || 1) * (p.air || 1);
    const flip = rng() < 0.5, wave = [];
    for (let i = 0; i < count; i++) wave.push(throwItem(rng, flip ? count - 1 - i : i, count, at + i * (0.05 + rng() * 0.07), rule, air));
    if (rainbow.length && at >= rainbow[0]) {
      rainbow.shift();
      Object.assign(wave[0], { type: 'rainbow', kind: 'dragonfruit' });
    } else if (big.length && at >= big[0]) {
      big.shift();
      wave.length = Math.min(wave.length, 2);            // 大西瓜要切三刀，同一波少放一點
      Object.assign(wave[0], { type: 'big', kind: 'watermelon', size: BIG.size, need: BIG.cuts, air: wave[0].air * BIG.air, spin: wave[0].spin * 0.4 });
    } else if (rng() < p.hive) {
      for (let tries = 0; tries < 24; tries++) {          // 找不到公平的位置就不放
        const h = { ...throwItem(rng, tries % 2 ? 0 : 4, 5, at + rng() * 0.25, rule, air), type: 'hive', kind: 'hive', spin: 0, rot0: 0 };
        if (hiveIsFair(h, wave.map((f) => ({ ...f, kind: f.kind || 'papaya' })))) { wave.push(h); break; }   // 還沒決定種類的，用最長的水果估
      }
    }
    out.push(...wave);
  }
  if (rule.orders) fillOrders(rng, out, rule);
  else {                                                 // 每種輪流出場，全部出過一輪才重複，畫面上不會老是同幾種
    let bag = [];
    for (const f of out) {
      if (f.kind) continue;
      if (!bag.length) bag = KINDS.slice();
      f.kind = bag.splice(Math.floor(rng() * bag.length), 1)[0];
    }
  }
  out.sort((x, y) => x.born - y.born);
  out.forEach((f, i) => { f.id = i; });
  return out;
}

// ---- 一局的狀態 ----
export function createRound(seed, rule = TIMED) {
  return {
    seed, rule, plan: planRound(seed, rule), next: 0, live: [],
    t: 0, count: rule.countdown, said: false, over: false, won: false, phase: 0,
    score: 0, cuts: 0, missed: 0, centers: 0, hives: 0, bestCombo: 0, kinds: {},
    combo: 0, lastCut: null, comboTimes: 1, dir: null,
    lives: rule.lives || 0,
    order: 0, left: rule.orders ? { ...rule.orders[0] } : null, useful: 0, wrong: 0,
    lockUntil: 0, doubleUntil: 0, laneReady: Array(LANES).fill(0)
  };
}
// 闖關星等：完成 1 顆、正確率 1 顆、剩餘時間 1 顆
export const precision = (r) => (r.useful ? r.useful / (r.useful + r.wrong + r.hives) : 0);
export function starsOf(r) {
  return r.won ? 1 + (precision(r) >= PRECISE ? 1 : 0) + (timeLeft(r) >= r.rule.fast ? 1 : 0) : 0;
}
function finish(r, ev) {
  if (r.over) return;
  ev.push(...endStroke(r));
  r.over = true; ev.push({ type: 'over', won: r.won });
}
function hurt(r, ev) {
  if (!r.rule.lives || r.over) return;
  r.lives--; ev.push({ type: 'life', left: r.lives });
  if (r.lives <= 0) finish(r, ev);
}
export const timeLeft = (r) => Math.max(0, r.rule.duration - r.t);
export const isPlaying = (r) => r.count <= 0 && !r.over;
export const accuracy = (r) => (r.cuts + r.missed ? r.cuts / (r.cuts + r.missed) : 0);
export function recount(r) { if (!r.over) { r.count = r.rule.countdown; r.said = false; } }   // 暫停後繼續

function add(r, points) {
  const gain = points > 0 && r.t < r.doubleUntil ? points * 2 : points;
  const before = r.score;
  r.score = Math.max(0, r.score + gain);
  return points > 0 ? gain : r.score - before;
}

// 一刀結束：三顆以上才有連切加分
export function endStroke(r) {
  const n = r.combo, bonus = comboBonus(n);
  r.combo = 0; r.lastCut = null; r.dir = null;
  if (!bonus) return [];
  const gain = bonus * r.comboTimes;
  r.score += gain;
  return [{ type: 'combo', count: n, gain }];
}

export function advance(r, dt) {
  const ev = [];
  if (r.over) return ev;
  if (r.count > 0) {                                       // 倒數期間比賽時間不動
    if (!r.said) { r.said = true; ev.push({ type: 'count', n: Math.ceil(r.count) }); }
    const before = Math.ceil(r.count);
    r.count -= dt;
    if (r.count <= 1e-9) { r.count = 0; ev.push({ type: 'go' }); }
    else if (Math.ceil(r.count) < before) ev.push({ type: 'count', n: Math.ceil(r.count) });
    return ev;
  }
  const left = Math.ceil(timeLeft(r)), wasDouble = r.t < r.doubleUntil;
  r.t = Math.min(r.rule.duration, r.t + dt);
  if (r.lastCut !== null && r.t - r.lastCut > COMBO_GAP) ev.push(...endStroke(r));
  while (r.next < r.plan.length && r.plan[r.next].born <= r.t) {
    const f = { ...r.plan[r.next++], cutsLeft: 0, inside: false };
    f.cutsLeft = f.need;
    r.live.push(f); ev.push({ type: 'launch', item: f });
  }
  if (r.t >= r.rule.duration) { finish(r, ev); return ev; }   // 還在空中的不算漏接
  r.live = r.live.filter((f) => {
    if (r.t - f.born < f.air) return true;
    if (f.type !== 'hive') { r.missed++; ev.push({ type: 'miss', item: f }); hurt(r, ev); }
    return false;
  });
  if (r.over) return ev;
  if (wasDouble && r.t >= r.doubleUntil) ev.push({ type: 'doubleEnd' });
  const now = Math.ceil(timeLeft(r));
  if (now < left && now <= 10 && !r.rule.gentle && !r.rule.lives) ev.push({ type: 'last', n: now });
  if (r.phase < r.rule.phases.length - 1 && r.t >= r.rule.phases[r.phase].until) { r.phase++; ev.push({ type: 'phase', n: r.phase }); }
  return ev;
}

// 切開的水果倒進訂單；多切或切錯不扣分，只降低正確率
function serve(r, f, cut, ev) {
  if (!(r.left[f.kind] > 0)) { r.wrong++; return; }
  r.useful++; cut.useful = true;
  r.left[f.kind] = Math.max(0, r.left[f.kind] - (f.type === 'big' ? PORTION : 1));
  if (Object.values(r.left).some((n) => n > 0)) return;
  if (++r.order < r.rule.orders.length) { r.left = { ...r.rule.orders[r.order] }; ev.push({ type: 'served' }); return; }
  r.won = true; finish(r, ev);
}

function cutItem(r, f, t, center) {
  if (f.type === 'hive') {
    const ev = endStroke(r);
    const gain = add(r, SCORE.hive);
    r.live.splice(r.live.indexOf(f), 1);
    r.hives++; r.lockUntil = t + LOCK;
    ev.push({ type: 'hive', item: f, gain });
    hurt(r, ev);
    return ev;
  }
  if (--f.cutsLeft > 0) return [{ type: 'crack', item: f }];
  const ev = [];
  if (r.lastCut !== null && t - r.lastCut > COMBO_GAP) ev.push(...endStroke(r));
  r.combo = nextCombo(r.combo, r.lastCut, t); r.lastCut = t;
  r.bestCombo = Math.max(r.bestCombo, r.combo);
  r.comboTimes = t < r.doubleUntil ? 2 : 1;
  r.live.splice(r.live.indexOf(f), 1);
  r.cuts++; r.kinds[f.kind] = (r.kinds[f.kind] || 0) + 1;
  const precise = center && f.type === 'fruit';
  if (precise) r.centers++;
  const gain = add(r, (f.type === 'big' ? SCORE.big : f.type === 'rainbow' ? SCORE.rainbow : SCORE.fruit) + (precise ? SCORE.center : 0));
  if (f.type === 'rainbow') r.doubleUntil = t + DOUBLE;
  const cut = { type: 'cut', item: f, gain, center: precise, combo: r.combo };
  ev.push(cut);
  if (r.left) serve(r, f, cut, ev);
  return ev;
}

const canCut = (r, t) => isPlaying(r) && t >= r.lockUntil && t < r.rule.duration;

// 一小段刀痕 p0→p1，發生在遊戲時間 t0→t1
export function strike(r, view, p0, p1, t0, t1, dir = Math.atan2(p1.y - p0.y, p1.x - p0.x)) {
  if (!canCut(r, t1)) return [];
  const ev = [], ux = Math.cos(dir), uy = Math.sin(dir), hits = [];
  if (r.dir && r.dir[0] * ux + r.dir[1] * uy < 0) ev.push(...endStroke(r));   // 折返就是新的一刀，來回亂畫不能累積連切
  for (const f of r.live) {
    if (t1 < f.born) continue;
    const c0 = fruitAt(f, Math.max(0, t0 - f.born), view), c1 = fruitAt(f, t1 - f.born, view);
    const s = SHAPES[f.kind], k = view.r * f.size * (f.type === 'hive' ? 0.88 : 1);   // 蜂窩判定小一點，擦邊不罰
    const hit = hitFruit(p0, p1, c0, c1, c1.rot, s.a * k, s.b * k, f.type === 'hive' ? 0 : TOLERANCE * view.r, r.rule.gentle);
    if (!hit) f.inside = false;
    else if (!f.inside) { f.inside = true; hits.push([hit, f]); }     // 刀要離開再進來才算下一刀
  }
  for (const [hit, f] of hits.sort((a, b) => a[0].k - b[0].k)) {
    if (!canCut(r, t1)) break;
    ev.push(...cutItem(r, f, t1, hit.center));
    if (r.lastCut !== null) r.dir = [ux, uy];
  }
  return ev;
}
export function liftBlade(r) { for (const f of r.live) f.inside = false; return endStroke(r); }

// 鍵盤：切整個直排。floor 是檯面上緣，躲在檯面後的切不到
export function strikeLane(r, view, lane, floor) {
  if (!canCut(r, r.t) || r.t < r.laneReady[lane]) return null;
  r.laneReady[lane] = r.t + LANE_COOL;
  const hits = r.live.map((f) => [fruitAt(f, r.t - f.born, view), f])
    .filter(([c]) => c.y < floor && Math.min(LANES - 1, Math.floor(c.x / view.w * LANES)) === lane)
    .sort((a, b) => b[0].y - a[0].y);
  const ev = [];
  for (const [, f] of hits) { if (!canCut(r, r.t)) break; ev.push(...cutItem(r, f, r.t, false)); }
  return ev;
}
