import test from 'node:test';
import assert from 'node:assert/strict';
import { makeView, fruitAt } from '../public/js/rules.js';
import { TIMED } from '../public/js/modes.js';
import { planRound, hiveIsFair, createRound, advance, strike, strikeLane, liftBlade, recount, timeLeft, accuracy } from '../public/js/round.js';

test('每種會出現的東西都有外形；水果都有切聲與果汁色', async () => {
  const { TONE } = await import('../public/js/audio.js'), { JUICE } = await import('../public/js/art.js'), { SHAPES } = await import('../public/js/rules.js');
  for (let s = 0; s < 30; s++) for (const f of planRound(s)) {
    assert.ok(SHAPES[f.kind], f.kind);
    if (f.type !== 'hive') assert.ok(TONE[f.kind] && JUICE[f.kind], f.kind);
  }
});

const V = makeView(1024, 768);
const item = (over = {}) => ({ id: 0, type: 'fruit', kind: 'watermelon', size: 1, need: 1, cutsLeft: over.need || 1, inside: false, born: 0, x0: 0.5, x1: 0.5, apex: 0.7, air: 4, rot0: 0, spin: 0, ...over });
function playing(items, t = 2) {                    // 已開打、檯面上只有指定水果的一局
  const r = createRound(1); r.count = 0; r.t = t; r.plan = []; r.next = 0; r.live = items; return r;
}
const spot = (f, t) => fruitAt(f, t - f.born, V);
function slash(r, f, t = r.t, offset = 0, sign = 1) {   // 由左到右（或反向）劃過水果
  const c = spot(f, t), y = c.y + offset;
  return strike(r, V, { x: c.x - 300 * sign, y }, { x: c.x + 300 * sign, y }, t, t);
}
const types = (ev) => ev.map((e) => e.type);

test('倒數 3、2、1、開始；期間切不到，比賽時間不動', () => {
  const r = createRound(5), seen = [];
  r.live = [item()];
  for (let i = 0; i < 30 * 3 + 2 && r.count > 0; i++) {
    assert.deepEqual(slash(r, r.live[0], 1), []);
    seen.push(...advance(r, 1 / 30).map((e) => e.n ?? e.type));
  }
  assert.deepEqual(seen, [3, 2, 1, 'go']);
  assert.equal(r.t, 0); assert.equal(timeLeft(r), 60);
});

test('一刀三顆、都沒有正中：30＋15＝45 分', () => {
  const f = [item({ x0: 0.1, x1: 0.1 }), item({ x0: 0.5, x1: 0.5 }), item({ x0: 0.9, x1: 0.9 })], r = playing(f.slice());
  const y = spot(f[0], 2).y + V.r * 0.7;
  strike(r, V, { x: 0, y }, { x: 1024, y }, 2, 2);
  assert.equal(r.score, 30); assert.equal(r.bestCombo, 3);
  assert.deepEqual(liftBlade(r), [{ type: 'combo', count: 3, gain: 15 }]);
  assert.equal(r.score, 45);
});

test('正中加 5；間隔超過 0.25 秒或折返，連切重新算', () => {
  const a = item(), r = playing([a]);
  slash(r, a); assert.equal(r.score, 15); assert.equal(r.combo, 1);
  const b = item(); r.live.push(b); slash(r, b, 2.2); assert.equal(r.combo, 2);
  const c = item(); r.live.push(c); slash(r, c, 2.3, 0, -1); assert.equal(r.combo, 1);
  const d = item(); r.live.push(d); slash(r, d, 2.6, 0, -1); assert.equal(r.combo, 1);
});

test('蜂窩：20 分切到變 0 分，停刀 1 秒，擦邊不罰', () => {
  const h = item({ type: 'hive', kind: 'hive' }), r = playing([h]);
  r.score = 20;
  assert.deepEqual(slash(r, h, 2, V.r * 1.0), []);
  const ev = slash(r, h); assert.deepEqual(types(ev), ['hive']); assert.equal(ev[0].gain, -20); assert.equal(r.score, 0);
  const f = item(); r.live.push(f);
  assert.deepEqual(slash(r, f, 2.99), []);
  assert.deepEqual(types(slash(r, f, 3.01)), ['cut']);
});

test('大西瓜要離開再切，共三刀才開，算一顆', () => {
  const f = item({ type: 'big', size: 1.45, need: 3 }), r = playing([f]), c = spot(f, 2);
  assert.deepEqual(types(slash(r, f)), ['crack']);
  assert.deepEqual(strike(r, V, c, { x: c.x + 5, y: c.y }, 2, 2), []);          // 刀還在裡面
  const out = () => strike(r, V, { x: c.x + 400, y: c.y }, { x: c.x + 420, y: c.y }, 2, 2);
  out(); assert.deepEqual(types(slash(r, f)), ['crack']);
  out(); assert.deepEqual(types(slash(r, f)), ['cut']);
  assert.equal(r.score, 50); assert.equal(r.cuts, 1);
});

test('彩虹：自己 20 分，之後 5 秒加倍，不放大扣分', () => {
  const f = item({ type: 'rainbow', kind: 'dragonfruit' }), r = playing([f]);
  slash(r, f); assert.equal(r.score, 20);
  const a = item(); r.live.push(a); slash(r, a, 3); assert.equal(r.score, 50);
  const h = item({ type: 'hive', kind: 'hive' }); r.live.push(h); slash(r, h, 3.1); assert.equal(r.score, 0);
  r.t = 6.99; assert.ok(!types(advance(r, 0.005)).includes('doubleEnd'));
  assert.ok(types(advance(r, 0.01)).includes('doubleEnd'));
});

test('時間到直接結束：空中的不算漏接，之後切不到，只結束一次', () => {
  const f = item({ born: 58 }), r = playing([f], 59.9);
  assert.deepEqual(types(advance(r, 0.2)), ['over']);
  assert.equal(r.t, 60); assert.equal(r.missed, 0);
  assert.deepEqual(slash(r, f, 60), []); assert.deepEqual(advance(r, 1), []);
});

test('最後 10 秒每秒提示一次；漏接只影響命中率', () => {
  const r = playing([item({ born: 46 }), item({ born: 46, type: 'hive', kind: 'hive' })], 49.5), last = [];
  while (!r.over) for (const e of advance(r, 1 / 60)) if (e.type === 'last') last.push(e.n);
  assert.deepEqual(last, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  assert.equal(r.missed, 1); assert.equal(r.score, 0); assert.equal(accuracy(r), 0);
});

test('暫停後重新倒數，比賽時間接著走', () => {
  const r = playing([], 20); recount(r);
  assert.equal(advance(r, 0.1)[0].n, 3); assert.equal(r.t, 20);
});

test('鍵盤切一整排，冷卻 0.3 秒，碰到蜂窩一樣受罰', () => {
  const f = item(), g = item({ type: 'hive', kind: 'hive', apex: 0.9 }), r = playing([f]);
  assert.deepEqual(strikeLane(r, V, 0, 700), []);
  assert.deepEqual(types(strikeLane(r, V, 2, 700)), ['cut']);
  assert.equal(strikeLane(r, V, 2, 700), null);
  r.t = 2.31; r.live.push(g); assert.deepEqual(types(strikeLane(r, V, 2, 700)), ['hive']);
});

test('出場順序可重現：數量、特殊水果與公平的蜂窩', () => {
  assert.deepEqual(planRound(42), planRound(42)); assert.notDeepEqual(planRound(42), planRound(43));
  for (let s = 0; s < 40; s++) {
    const p = planRound(s), fruit = p.filter((f) => f.type !== 'hive'), hives = p.filter((f) => f.type === 'hive');
    assert.ok(fruit.length > 85 && fruit.length < 145, `水果 ${fruit.length}`);
    assert.equal(p.filter((f) => f.type === 'rainbow').length, 2); assert.equal(p.filter((f) => f.type === 'big').length, 2);
    assert.ok(hives.every((h) => h.born >= TIMED.phases[0].until));
    assert.ok(p.every((f) => f.born < TIMED.duration));
  }
  const h = item({ type: 'hive', kind: 'hive', air: 1.8 });
  assert.ok(!hiveIsFair(h, [item({ air: 1.8 })])); assert.ok(hiveIsFair({ ...h, x0: 0, x1: 0 }, [item({ air: 1.8, x0: 1, x1: 1 })]));
});
