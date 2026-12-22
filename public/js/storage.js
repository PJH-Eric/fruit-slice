// 本機紀錄。壞掉的欄位個別丟棄，不影響其他紀錄；儲存被擋時遊戲照常進行。
import { KINDS, LEVELS } from './modes.js';

const KEY = 'fruitslice:v1';
export const DEFAULTS = { sound: 'on', juice: 'mid', voice: 'on' };
const blank = () => ({ version: 1, settings: { ...DEFAULTS }, best: { timed: 0, endless: 0 }, levels: {}, kids: 0, tutorial: false, seen: {} });
const count = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

export function clean(raw) {
  const d = blank();
  if (!raw || typeof raw !== 'object') return d;
  for (const k of Object.keys(DEFAULTS)) if (typeof raw.settings?.[k] === 'string') d.settings[k] = raw.settings[k];
  d.best.timed = Math.floor(count(raw.best?.timed)); d.best.endless = count(raw.best?.endless);
  for (const l of LEVELS) { const s = raw.levels?.[l.level]; if (s === 1 || s === 2 || s === 3) d.levels[l.level] = s; }
  for (const k of KINDS) { const n = Math.floor(count(raw.seen?.[k])); if (n) d.seen[k] = n; }
  d.kids = Math.floor(count(raw.kids)); d.tutorial = raw.tutorial === true;
  return d;
}

export const store = {
  data: blank(), ok: true,
  load() {
    try { this.data = clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) { this.data = blank(); }
    return this.data;
  },
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); this.ok = true; } catch (e) { this.ok = false; }
    return this.ok;
  }
};
export const totalStars = (d) => Object.values(d.levels).reduce((a, b) => a + b, 0);
export const unlocked = (d, level) => level === 1 || !!d.levels[level - 1];
