// 教學三步：切開一顆、一刀三顆、避開蜂窩。沿用正式規則，只是由這裡決定放哪些水果。
const fruit = (kind, x, born, over = {}) => ({ type: 'fruit', kind, size: 1.1, need: 1, born, x0: x, x1: x, apex: 0.62, air: 2.6, rot0: 0.3, spin: 0.5, ...over });

export const STEPS = [
  { key: 'tut.one', wave: (t) => [fruit('watermelon', 0.5, t)] },
  { key: 'tut.combo', wave: (t) => [fruit('apple', 0.08, t), fruit('orange', 0.5, t), fruit('kiwi', 0.92, t)] },
  { key: 'tut.hive', wave: (t) => [fruit('peach', 0.1, t), { ...fruit('hive', 0.9, t, { apex: 0.66 }), type: 'hive', spin: 0, rot0: 0 }] }
];

export function createTutorial() {
  return { step: 0, tries: 0, cuts: 0, combo: 0, stung: false, next: 0.4, done: false };
}
// 每格呼叫：檯面空了就判斷這一步成功沒有，再放下一批。回傳 'next'｜'retry'｜'done'｜null
export function runTutorial(tut, round, events) {
  for (const e of events) {
    if (e.type === 'cut') { tut.cuts++; tut.combo = Math.max(tut.combo, e.combo); }
    if (e.type === 'hive') tut.stung = true;
  }
  if (tut.done || round.live.length || round.next < round.plan.length || round.t < tut.next) return null;
  let result = null;
  if (tut.tries) {
    const ok = [tut.cuts >= 1, tut.combo >= 3, tut.cuts >= 1 && !tut.stung][tut.step];
    result = ok ? 'next' : 'retry';
    if (ok && ++tut.step >= STEPS.length) { tut.done = true; return 'done'; }
    if (ok) tut.tries = 0;
  }
  tut.tries++; tut.cuts = tut.combo = 0; tut.stung = false;
  const at = round.t + (result ? 0.9 : 0.3);
  STEPS[tut.step].wave(at).forEach((f) => round.plan.push({ ...f, id: round.plan.length }));
  tut.next = at;
  return result;
}
