import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { SHAPES, makeView, fruitAt } from '../public/js/rules.js';
import { JUICE } from '../public/js/art.js';
import { TONE } from '../public/js/audio.js';
import { KINDS, ENDLESS, KIDS, LEVELS, TUTORIAL } from '../public/js/modes.js';
import { planRound, createRound, advance, strike, supplyOf, starsOf, precision, PORTION } from '../public/js/round.js';
import { createTutorial, runTutorial, STEPS } from '../public/js/tutorial.js';
import { clean } from '../public/js/storage.js';

const V = makeView(1024, 768);
const item = (kind, over = {}) => ({ id: 0, type: 'fruit', kind, size: 1, need: 1, cutsLeft: 1, inside: false, born: 0, x0: 0.5, x1: 0.5, apex: 0.7, air: 4, rot0: 0, spin: 0, ...over });
function start(rule) { const r = createRound(rule.seed || 1, rule); r.count = 0; r.t = 2; r.plan = []; r.next = 0; return r; }
function cut(r, f) { r.live.push(f); const c = fruitAt(f, r.t - f.born, V); return strike(r, V, { x: c.x - 300, y: c.y }, { x: c.x + 300, y: c.y }, r.t, r.t); }

test('28 種水果都有外形、果汁和切聲，非訂單模式完整輪替', () => {
  assert.equal(new Set(KINDS).size, 28);
  for (const k of KINDS) assert.ok(SHAPES[k] && JUICE[k]?.length === 3 && TONE[k]?.len > 0, k);
  for (const seed of [1, 3, 7, 101]) {
    for (const rule of [undefined, ENDLESS, KIDS]) {
      const p = planRound(seed, rule).filter(f => f.type === 'fruit').map(f => f.kind);
      const first = p.slice(0, KINDS.length);
      assert.equal(new Set(first).size, first.length, '第一輪不可重複');
      if (p.length >= KINDS.length) assert.deepEqual(new Set(first), new Set(KINDS));
    }
  }
});

test('30 關：每張訂單的時段內都有 1.5 倍以上的水果，第 11 關起才有蜂窩', () => {
  assert.equal(LEVELS.length, 30);
  for (const l of LEVELS) {
    const plan = planRound(l.seed, l), part = l.duration / l.orders.length;
    l.orders.forEach((o, i) => {
      for (const [kind, need] of Object.entries(o)) {
        const got = plan.filter((f) => f.kind === kind && f.born >= part * i && f.born < part * (i + 1)).reduce((n, f) => n + (f.type === 'big' ? PORTION : 1), 0);
        assert.ok(got >= supplyOf(need), `第 ${l.level} 關 ${kind} ${got}/${need}`);
      }
      for (const k of l.others) assert.ok(KINDS.includes(k) && !(k in o), `第 ${l.level} 關 ${k}`);
    });
    assert.equal(plan.some((f) => f.type === 'hive'), l.level > 10, `第 ${l.level} 關蜂窩`);
  }
});

test('關卡內容鎖定：發佈後要改關卡，必須有意識地更新這個值', () => {
  const hash = createHash('sha256').update(JSON.stringify(LEVELS.map((l) => [l, planRound(l.seed, l).map((f) => [f.type, f.kind, f.born.toFixed(3), f.x0.toFixed(3)])]))).digest('hex').slice(0, 16);
  assert.equal(hash, 'f7d28f8ae45cce98');
});

test('訂單：切對扣份數，切錯與多切只算錯，全部完成就過關', () => {
  const r = start({ ...LEVELS[3], orders: [{ apple: 1, orange: 1 }, { watermelon: 3 }] });
  assert.ok(cut(r, item('apple')).find((e) => e.type === 'cut').useful);
  cut(r, item('apple')); cut(r, item('kiwi')); assert.equal(r.wrong, 2);
  assert.ok(cut(r, item('orange')).some((e) => e.type === 'served')); assert.deepEqual(r.left, { watermelon: 3 });
  const ev = cut(r, item('watermelon', { type: 'big' }));
  assert.deepEqual(ev.map((e) => e.type), ['cut', 'combo', 'over']); assert.ok(r.won && r.over);
  assert.equal(precision(r), 0.6); assert.equal(starsOf(r), 2);
  r.wrong = 0; assert.equal(starsOf(r), 3); r.t = r.rule.duration - 1; assert.equal(starsOf(r), 2);
});

test('訂單沒做完就時間到：0 顆星', () => {
  const r = start(LEVELS[0]); r.t = r.rule.duration - 0.01; advance(r, 0.1);
  assert.ok(r.over && !r.won); assert.equal(starsOf(r), 0);
});

test('不漏接：漏接與蜂窩各扣一次，三次結束且只結束一次', () => {
  const r = start(ENDLESS);
  r.live = [item('apple', { air: 2.05 }), item('kiwi', { air: 2.05 })];
  assert.deepEqual(advance(r, 0.1).map((e) => e.type), ['miss', 'life', 'miss', 'life']);
  assert.deepEqual(cut(r, item('hive', { type: 'hive', air: 9 })).map((e) => e.type), ['hive', 'life', 'over']);
  assert.equal(r.lives, 0); assert.deepEqual(advance(r, 1), []);
  const q = start(ENDLESS); q.live = Array.from({ length: 5 }, () => item('apple', { air: 2.05 }));
  assert.equal(advance(q, 0.1).filter((e) => e.type === 'over').length, 1);
});

test('幼幼班：沒有蜂窩，同時最多約 2 顆，手指點到就切開', () => {
  for (let s = 0; s < 20; s++) {
    const p = planRound(s, KIDS); assert.ok(p.every((f) => f.type === 'fruit' && f.air >= 2.8));
    for (let t = 0; t < 60; t += 0.5) assert.ok(p.filter((f) => t > f.born + 0.25 && t < f.born + f.air - 0.25).length <= 2);
  }
  const r = start(KIDS), f = item('apple'); r.live = [f]; const c = fruitAt(f, 2, V);
  assert.equal(strike(r, V, c, c, 2, 2)[0].type, 'cut');
});

test('教學：做到才前進，沒做到重來，三步完成', () => {
  const r = createRound(1, TUTORIAL), tut = createTutorial(), log = [];
  const run = (act) => { for (let i = 0; i < 900; i++) { const ev = advance(r, 1 / 60); if (act) ev.push(...act()); const x = runTutorial(tut, r, ev); if (x) { log.push(x); return x; } } return null; };
  const cutAll = (skip) => () => {
    if (!r.live.length || r.live.length < STEPS[tut.step].wave(0).length || r.t - r.live[0].born < 1.2) return [];
    const y = fruitAt(r.live[0], r.t - r.live[0].born, V).y;
    return strike(r, V, { x: 0, y }, { x: skip ? 512 : 1024, y }, r.t, r.t);
  };
  assert.equal(run(), 'retry'); assert.equal(run(cutAll()), 'next');
  assert.equal(run(cutAll(true)), 'retry'); assert.equal(run(cutAll()), 'next');
  assert.equal(run(cutAll()), 'retry'); assert.equal(run(cutAll(true)), 'done');
  assert.equal(r.over, false);
});

test('壞掉的紀錄個別丟棄，好的留著', () => {
  const d = clean({ best: { timed: 'x', endless: 12.5 }, levels: { 1: 3, 2: 9, 99: 1 }, seen: { apple: 4, rock: 2 }, settings: { sound: 'off', juice: 5 } });
  assert.deepEqual([d.best, d.levels, d.seen, d.settings], [{ timed: 0, endless: 12.5 }, { 1: 3 }, { apple: 4 }, { sound: 'off', music: 'on', voice: 'on', juice: 'mid' }]);
  assert.equal(clean(null).version, 1);
});
