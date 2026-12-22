import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, fruitAt, hitFruit, cutFace, nextCombo, makeView } from '../public/js/rules.js';
import { planRound } from '../public/js/round.js';

const O = { x: 0, y: 0 };
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`);

test('刀痕穿過水果算切開，擦過外面不算', () => {
  assert.ok(hitFruit({ x: -99, y: 0 }, { x: 99, y: 0 }, O, O, 0, 50, 40).center);
  const edge = hitFruit({ x: -99, y: 45 }, { x: 99, y: 45 }, O, O, 0, 50, 40);
  assert.ok(edge && !edge.center);
  assert.equal(hitFruit({ x: -99, y: 51 }, { x: 99, y: 51 }, O, O, 0, 50, 40), null);
  assert.equal(hitFruit({ x: -99, y: 0 }, { x: -60, y: 0 }, O, O, 0, 50, 40), null);
});

test('正中看的是切過去的方向，剛碰到邊緣也算得出來', () => {
  assert.ok(hitFruit({ x: -60, y: 0 }, { x: -38, y: 0 }, O, O, 0, 50, 40).center);
  assert.ok(!hitFruit({ x: -60, y: 20 }, { x: -34, y: 20 }, O, O, 0, 50, 40).center);
});

test('判定跟著水果旋轉，寬鬆判定會放大範圍', () => {
  const line = [{ x: -99, y: 45 }, { x: 99, y: 45 }];
  assert.equal(hitFruit(...line, O, O, Math.PI / 2, 50, 40), null);
  assert.ok(hitFruit(...line, O, O, Math.PI / 2, 50, 40, 8));
});

test('手指不動時，水果飛過來不會被切開', () => {
  assert.equal(hitFruit(O, O, { x: 0, y: 80 }, { x: 0, y: -80 }, 0, 50, 40), null);
});

test('水果與手指都很快時不會漏判', () => {
  assert.ok(hitFruit({ x: -300, y: 0 }, { x: 300, y: 5 }, { x: 0, y: 200 }, { x: 0, y: -200 }, 0, 50, 40));
});

test('切面尺寸：橫切與直切鳳梨', () => {
  const across = cutFace(0, 120, 80, 0, 0);
  near(across.half, 80); near(across.depth, 80); near(across.support, 120);
  const along = cutFace(0, 120, 80, Math.PI / 2, 0);
  near(along.half, 120); near(along.depth, 80); near(along.support, 80);
});

test('切面端點落在水果外緣上', () => {
  const rot = 0.7, a = 120, b = 80, dir = 0.3, f = cutFace(rot, a, b, dir, 25);
  for (const s of [-1, 1]) {
    const cx = f.mid + s * f.half, cy = f.offset;
    const wx = cx * Math.cos(dir) - cy * Math.sin(dir), wy = cx * Math.sin(dir) + cy * Math.cos(dir);
    const lx = wx * Math.cos(-rot) - wy * Math.sin(-rot), ly = wx * Math.sin(-rot) + wy * Math.cos(-rot);
    near((lx / b) ** 2 + (ly / a) ** 2, 1);
  }
});

test('連切：0.25 秒內累加，超過就重新算', () => {
  assert.equal(nextCombo(0, null, 1), 1);
  assert.equal(nextCombo(1, 1, 1.25), 2);
  assert.equal(nextCombo(2, 1, 1.26), 1);
});

test('整局水果的最高點與左右都在畫面內', () => {
  for (const [w, h] of [[375, 812], [812, 375], [768, 1024], [1024, 768], [1600, 900]]) {
    const v = makeView(w, h);
    for (let seed = 0; seed < 20; seed++) for (const f of planRound(seed)) {
      const reach = v.r * f.size * SHAPES[f.kind].a;
      const top = fruitAt(f, f.air / 2, v);
      assert.ok(top.y > 0 && top.y < h * 0.6, `最高點 ${top.y}`);
      for (const t of [0, f.air / 2, f.air]) {
        const p = fruitAt(f, t, v);
        assert.ok(p.x - reach >= 24 && p.x + reach <= w - 24, `${w}x${h} 左右 ${p.x}`);
      }
      assert.ok(fruitAt(f, 0, v).y - reach > h && fruitAt(f, f.air, v).y - reach > h);
    }
  }
});
