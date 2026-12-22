// 用模擬玩家估計分數與關卡難度。用法：node scripts/balance.mjs [局數]，或 node scripts/balance.mjs levels
import { makeView, fruitAt, makeRng } from '../public/js/rules.js';
import { TIMED, ENDLESS, LEVELS } from '../public/js/modes.js';
import { createRound, advance, strike, liftBlade, accuracy, planRound, starsOf, precision } from '../public/js/round.js';

const N = Number(process.argv[2]) || 60, DT = 1 / 120;

// 看得懂場面的玩家：隔一段時間出一刀，手有誤差；會避開看得到的蜂窩
function player({ rest, error, look, blind, patient }) {
  return (rng) => {
    let wait = 0.4, path = null, u = 0, len = 0;
    return (r, view) => {
      if (path) {
        const v = Math.min(view.w, view.h) * 4 * DT, a = at(path, u); u = Math.min(1, u + v / len);
        const b = at(path, u), done = u >= 1;
        if (done) { path = null; wait = rest * (0.7 + rng() * 0.6); }
        return { a, b, lift: done };
      }
      if ((wait -= DT) > 0) return null;
      const seen = r.live.filter((f) => r.t - f.born > look).map((f) => ({ f, ...fruitAt(f, r.t - f.born + 0.08, view) })).filter((q) => q.y < view.h * 0.86);
      const fruit = seen.filter((q) => q.f.type !== 'hive' && (!r.left || r.left[q.f.kind] > 0)), other = r.left ? seen.filter((q) => q.f.type !== 'hive' && !fruit.includes(q)) : [], hives = rng() < blind ? [] : seen.filter((q) => q.f.type === 'hive');
      let best = null;
      for (const p of fruit) for (const q of fruit) {
        const d = Math.hypot(q.x - p.x, q.y - p.y), ang = p === q ? rng() * 6.28 : Math.atan2(q.y - p.y, q.x - p.x), ext = view.r * 1.5;
        const s = [p.x - Math.cos(ang) * ext, p.y - Math.sin(ang) * ext, q.x + Math.cos(ang) * ext, q.y + Math.sin(ang) * ext];
        if (hives.some((h) => away(s, h) < view.r * 1.25)) continue;
        const n = fruit.filter((o) => away(s, o) < view.r * 0.7).length - other.filter((o) => away(s, o) < view.r * 1.1).length * 0.9 - d / view.w * 0.5;
        if (!best || n > best.n) best = { n, s };
      }
      if (!best || (patient && best.n < 2.5 && fruit.every((q) => r.t - q.f.born < 1.05))) { wait = 0.04; return null; }   // 熟手會等水果排好再切
      path = best.s.map((v) => v + (rng() + rng() - 1) * view.r * error); u = 0; len = Math.hypot(path[2] - path[0], path[3] - path[1]) || 1;
      return null;
    };
  };
}
const at = (s, u) => ({ x: s[0] + (s[2] - s[0]) * u, y: s[1] + (s[3] - s[1]) * u });
function away(s, p) {
  const dx = s[2] - s[0], dy = s[3] - s[1], k = Math.max(0, Math.min(1, ((p.x - s[0]) * dx + (p.y - s[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(s[0] + dx * k - p.x, s[1] + dy * k - p.y);
}
// 完全不看，手指一直在畫面上來回畫
function flail(speed) {
  return (rng) => {
    let p = null, q = null;
    return (r, view) => {
      p ||= { x: view.w / 2, y: view.h / 2 };
      const v = Math.min(view.w, view.h) * speed * DT;
      if (!q || Math.hypot(q.x - p.x, q.y - p.y) < v) q = { x: rng() * view.w, y: rng() * view.h * 0.85 };
      const d = Math.hypot(q.x - p.x, q.y - p.y), a = p;
      p = { x: p.x + (q.x - p.x) / d * v, y: p.y + (q.y - p.y) / d * v };
      return { a, b: p, lift: false };
    };
  };
}
const BOTS = {
  新手: player({ rest: 0.95, error: 1.8, look: 0.6, blind: 0.35 }),
  一般: player({ rest: 0.5, error: 1, look: 0.4, blind: 0.12 }),
  熟手: player({ rest: 0.18, error: 0.35, look: 0.28, blind: 0.02, patient: true }),
  亂揮: flail(4), 狂亂揮: flail(8)
};

function play(bot, seed, view, rule = TIMED) {
  const r = createRound(rule.seed ?? seed, rule), act = bot(makeRng(seed + 999));
  r.count = 0;
  while (!r.over) {
    const m = act(r, view);
    if (m) { strike(r, view, m.a, m.b, Math.max(0, r.t - DT), r.t); if (m.lift) liftBlade(r); }
    advance(r, DT);
  }
  return r;
}
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
if (process.argv[2] === 'levels') {
  const view = makeView(1024, 768), rows = {};
  for (const l of LEVELS) {
    rows[l.level] = {};
    for (const name of ['新手', '一般']) {
      const g = Array.from({ length: 12 }, (_, i) => play(BOTS[name], i, view, l));
      rows[l.level][name + '過關%'] = Math.round(mean(g.map((r) => (r.won ? 100 : 0))));
      rows[l.level][name + '星'] = +mean(g.map(starsOf)).toFixed(1); rows[l.level][name + '剩秒'] = +mean(g.map((r) => l.duration - r.t)).toFixed(0);
      rows[l.level][name + '正確%'] = Math.round(mean(g.map(precision)) * 100);
    }
    rows[l.level].三星秒數 = l.fast;
  }
  console.table(rows);
  const e = {}; for (const name of ['新手', '一般', '熟手', '亂揮']) { const s = Array.from({ length: 12 }, (_, i) => play(BOTS[name], i, view, ENDLESS).t); e[name] = { 不漏接平均秒數: Math.round(mean(s)), 最久: Math.round(Math.max(...s)) }; }
  console.table(e); process.exit();
}
const plans = Array.from({ length: N }, (_, i) => planRound(i));
console.log(`每局平均：水果 ${mean(plans.map((p) => p.filter((f) => f.type !== 'hive').length)).toFixed(0)}、蜂窩 ${mean(plans.map((p) => p.filter((f) => f.type === 'hive').length)).toFixed(1)}`);
for (const [w, h] of [[1024, 768], [375, 812]]) {
  const view = makeView(w, h), rows = {};
  for (const [name, bot] of Object.entries(BOTS)) {
    const g = Array.from({ length: N }, (_, i) => play(bot, i, view)), s = g.map((r) => r.score).sort((a, b) => a - b);
    rows[name] = { 平均分: Math.round(mean(s)), 低標10: s[Math.floor(N * 0.1)], 高標90: s[Math.floor(N * 0.9)], 命中率: Math.round(mean(g.map(accuracy)) * 100), 最多連切: +mean(g.map((r) => r.bestCombo)).toFixed(1), 蜂窩: +mean(g.map((r) => r.hives)).toFixed(1), 正中: +mean(g.map((r) => r.centers)).toFixed(0) };
  }
  console.log(`${w}×${h}`); console.table(rows);
}
