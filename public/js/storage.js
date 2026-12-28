// 本機紀錄。壞掉的欄位個別丟棄，不影響其他紀錄；儲存被擋時遊戲照常進行。
import { KINDS, LEVELS, SHOPS } from './modes.js';

const KEY = 'fruitslice:v1', KEEP = 100;
export const DEFAULTS = { sound: 'on', music: 'on', voice: 'on', juice: 'mid' };
const ALLOWED = { sound: ['on', 'off'], music: ['on', 'off'], voice: ['on', 'off'], juice: ['low', 'mid', 'high'] };
export const MODES = ['timed', 'level', 'endless', 'kids'];
const fresh = () => ({ best: { timed: 0, endless: 0 }, levels: {}, seen: {}, played: { timed: 0, level: 0, endless: 0, kids: 0 }, cuts: 0, rounds: [], done: {}, lastId: '' });
const blank = () => ({ version: 1, settings: { ...DEFAULTS }, tutorial: false, ...fresh() });
const count = (v) => (Number.isFinite(v) && v > 0 ? v : 0), whole = (v) => Math.floor(count(v));

export function clean(raw) {
  const d = blank();
  if (!raw || typeof raw !== 'object') return d;
  for (const k of Object.keys(DEFAULTS)) if (ALLOWED[k].includes(raw.settings?.[k])) d.settings[k] = raw.settings[k];
  d.best.timed = whole(raw.best?.timed); d.best.endless = count(raw.best?.endless);
  for (const l of LEVELS) { const s = raw.levels?.[l.level]; if (s === 1 || s === 2 || s === 3) d.levels[l.level] = s; }
  for (const k of KINDS) { const n = whole(raw.seen?.[k]); if (n) d.seen[k] = n; }
  for (const m of MODES) d.played[m] = whole(raw.played?.[m]);
  d.cuts = whole(raw.cuts); d.tutorial = raw.tutorial === true; d.lastId = typeof raw.lastId === 'string' ? raw.lastId : '';
  if (Array.isArray(raw.rounds)) d.rounds = raw.rounds.filter((r) => r && typeof r.id === 'string' && MODES.includes(r.mode) && Number.isFinite(r.at)).slice(0, KEEP)
    .map((r) => ({ id: r.id, mode: r.mode, at: r.at, score: Number.isFinite(r.score) ? r.score : 0, time: count(r.time), cuts: whole(r.cuts), level: whole(r.level), stars: Math.min(3, whole(r.stars)) }));
  for (const a of ACHIEVEMENTS) if (count(raw.done?.[a.id])) d.done[a.id] = raw.done[a.id];
  return d;
}

// 成就：now 是目前進度，goal 是門檻。單局條件看這一局 g，累積條件看存檔 d
const shop = (i) => ({ goal: 10, now: (d) => LEVELS.slice(i * 10, i * 10 + 10).filter((l) => d.levels[l.level]).length });
export const ACHIEVEMENTS = [
  { id: 'first', icon: 'apple', goal: 1, now: (d) => d.cuts },
  { id: 'triple', icon: 'orange', goal: 3, now: (d, g) => g?.bestCombo },
  { id: 'five', icon: 'strawberry', goal: 5, now: (d, g) => g?.bestCombo },
  { id: 'center', icon: 'kiwi', goal: 10, now: (d, g) => g?.centers },
  { id: 'clean', icon: 'hive', goal: 60, now: (d, g) => (g?.mode === 'timed' && !g.hives ? g.cuts : 0) },
  { id: 'order', icon: 'lemon', goal: 1, now: (d) => Object.keys(d.levels).length },
  ...SHOPS.map((id, i) => ({ id, icon: ['melon', 'pineapple', 'watermelon'][i], ...shop(i) })),
  { id: 'dex', icon: 'dragonfruit', goal: 20, now: (d) => KINDS.filter((k) => d.seen[k]).length },
  { id: 'dexAll', icon: 'persimmon', goal: KINDS.length, now: (d) => KINDS.filter((k) => d.seen[k]).length },
  { id: 'score', icon: 'mango', goal: 2000, now: (d) => d.best.timed },
  { id: 'endless', icon: 'coconut', goal: 90, now: (d) => d.best.endless }
];
export const CUMULATIVE = ['first', 'order', 'stall', 'parlor', 'market', 'dex', 'dexAll', 'score', 'endless'];   // 列表上會顯示進度的成就

// 把一局的結果記進存檔 d；同一局只算一次。g：{id, mode, at, score, time, cuts, kinds, level, stars, bestCombo, centers, hives}
export function addRound(d, g) {
  if (d.lastId === g.id || d.rounds.some((r) => r.id === g.id)) return { isBest: false, unlocked: [] };
  d.lastId = g.id;
  d.rounds.unshift({ id: g.id, mode: g.mode, at: g.at, score: g.score, time: g.time, cuts: g.cuts, level: g.level || 0, stars: g.stars || 0 });
  d.rounds.length = Math.min(d.rounds.length, KEEP);
  d.played[g.mode]++; d.cuts += g.cuts;
  for (const [k, n] of Object.entries(g.kinds)) d.seen[k] = (d.seen[k] || 0) + n;
  let isBest = false;
  if (g.mode === 'timed' && g.score > d.best.timed) { d.best.timed = g.score; isBest = true; }
  if (g.mode === 'endless' && g.time > d.best.endless) { d.best.endless = g.time; isBest = true; }
  if (g.mode === 'level' && g.stars > (d.levels[g.level] || 0)) d.levels[g.level] = g.stars;
  const unlocked = ACHIEVEMENTS.filter((a) => !d.done[a.id] && (a.now(d, g) || 0) >= a.goal).map((a) => a.id);
  for (const id of unlocked) d.done[id] = g.at;
  return { isBest, unlocked };
}
export function clearRecords(d) { Object.assign(d, fresh()); }

const read = () => { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return null; } };
export const store = {
  data: blank(), ok: true,
  load() { this.data = read() || blank(); return this.data; },
  // 先讀最新存檔再改，兩個分頁同時開著也不會互相蓋掉
  update(fn) {
    if (this.ok) this.data = read() || this.data;
    const out = fn(this.data);
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); this.ok = true; } catch (e) { this.ok = false; }
    return out;
  }
};
export const totalStars = (d) => Object.values(d.levels).reduce((a, b) => a + b, 0);
export const isOpen = (d, level) => level === 1 || !!d.levels[level - 1];
