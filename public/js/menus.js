// 首頁以外的選單內容：選關、訂單說明、圖鑑、紀錄。只讀存檔並產生畫面，按鈕事件交給 app.js
import { t, num, getLang } from './i18n.js';
import { KINDS, LEVELS, SHOPS } from './modes.js';
import { store, ACHIEVEMENTS, CUMULATIVE, isOpen, totalStars } from './storage.js';
import { icon, face } from './art.js';

const $ = (s) => document.querySelector(s);
export function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k !== null && k !== undefined));
  return n;
}
export const stars = (n, all = 3) => Array.from({ length: all }, (_, i) => el('i', { className: 'star' + (i < n ? ' on' : '') }));
const seconds = (v) => (Math.floor(v * 10) / 10).toFixed(1);
export const bestText = (d, mode) => {
  if (!d.played[mode]) return t('best.none');
  return { timed: () => t('best.score', { n: num(d.best.timed) }), endless: () => t('best.time', { n: seconds(d.best.endless) }), level: () => t('best.stars', { n: totalStars(d) }), kids: () => t('best.kids', { n: num(d.played.kids) }) }[mode]();
};

export function paintModes() {
  const icons = { timed: 'watermelon', level: 'orange', endless: 'pineapple', kids: 'strawberry' };
  $('#modes').replaceChildren(...Object.keys(icons).map((m) => {
    const b = el('button', { type: 'button' }, m === 'timed' ? face(icons[m], 160) : icon(icons[m], 160), el('b', { textContent: t('m.' + m) }), el('span', { textContent: t(`m.${m}.d`) }), el('em', { textContent: bestText(store.data, m) }));
    b.dataset.mode = m; return b;
  }));
}

export function paintLevels() {
  const d = store.data, now = LEVELS.find((l) => !d.levels[l.level])?.level;
  $('#levelStars').textContent = t('best.stars', { n: totalStars(d) });
  $('#shops').replaceChildren(...SHOPS.map((id, i) => el('section', { className: 'shop' }, el('h3', { textContent: t('shop.' + id) }),
    el('div', {}, ...LEVELS.slice(i * 10, i * 10 + 10).map((l) => {
      const open = isOpen(d, l.level), got = d.levels[l.level] || 0;
      const b = el('button', { type: 'button', disabled: !open, className: l.level === now ? 'now' : '' }, String(l.level), el('br'), ...(open ? stars(got) : []));
      b.dataset.level = l.level;
      b.setAttribute('aria-label', !open ? t('lv.locked', { n: l.level }) : got ? t('lv.stars', { n: l.level, s: got }) : t('lv', { n: l.level }));
      return b;
    })))));
}
export const chip = (kind, n) => el('span', { className: 'chip' }, icon(kind, 80), t('f.' + kind), el('b', { textContent: n }));
export function paintBrief(l) {
  $('#briefT').textContent = t('lv', { n: l.level });
  const big = l.bigAt.length ? el('p', { className: 'fine', textContent: t('lv.big') }) : null;
  $('#briefBody').replaceChildren(el('h3', { textContent: t('lv.order') }),
    ...l.orders.flatMap((o, i) => [l.orders.length > 1 ? el('p', { className: 'order2', textContent: t('lv.order2', { n: i + 1 }) }) : '', el('div', { className: 'chips' }, ...Object.entries(o).map(([k, n]) => chip(k, n)))]),
    ...(big ? [big] : []), el('p', { textContent: t('lv.time', { n: l.duration }) }),
    el('ul', { className: 'goals' }, ...[t('lv.s1'), t('lv.s2'), t('lv.s3', { n: l.fast })].map((s) => el('li', {}, el('i', { className: 'star on' }), s))));
}

let shown = null;
export function paintDex(kind = shown) {
  const d = store.data, found = KINDS.filter((k) => d.seen[k]);
  shown = kind || found[0] || KINDS[0];
  $('#dexCount').textContent = t('dex.count', { n: found.length, all: KINDS.length });
  $('#dexGrid').replaceChildren(...KINDS.map((k) => {
    const has = !!d.seen[k], b = el('button', { type: 'button', className: has ? '' : 'lock' }, has ? face(k, 120) : icon(k, 120), has ? t('f.' + k) : '？');
    b.dataset.kind = k; b.setAttribute('aria-pressed', k === shown); if (!has) b.setAttribute('aria-label', t('dex.lock'));
    return b;
  }));
  const n = d.seen[shown];
  $('#dexView').replaceChildren(...(n
    ? [Object.assign(icon(shown, 200), { className: 'outer' }), face(shown, 380), el('h3', { textContent: t('f.' + shown) }), el('p', { textContent: t('d.' + shown) }), el('p', { className: 'fine', textContent: t('dex.times', { n: num(n) }) })]
    : [Object.assign(icon(shown, 380), { className: 'lock' }), el('h3', { textContent: t('dex.lock') }), el('p', { textContent: t('dex.lockD') })]));
}

export function resultText(r) {
  if (r.mode === 'timed') return t('pts', { n: num(r.score) });
  if (r.mode === 'endless') return t('sec', { n: seconds(r.time) });
  if (r.mode === 'level') return `${t('lv', { n: r.level })}`;
  return t('cutsN', { n: r.cuts });
}
export function paintRecords() {
  const d = store.data, played = Object.values(d.played).reduce((a, b) => a + b, 0);
  const part = (title, ...kids) => el('section', {}, el('h3', { textContent: title }), ...kids);
  const when = new Intl.DateTimeFormat({ 'zh-Hant': 'zh-TW', 'zh-Hans': 'zh-CN', en: 'en-GB' }[getLang()], { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  const day = new Intl.DateTimeFormat({ 'zh-Hant': 'zh-TW', 'zh-Hans': 'zh-CN', en: 'en-GB' }[getLang()], { year: 'numeric', month: 'numeric', day: 'numeric' });
  const clear = el('button', { type: 'button', className: 'btn plain', id: 'clear', textContent: t('rec.clear') });
  $('#recBody').replaceChildren(
    part(t('rec.best'), el('div', { className: 'bests' }, ...['timed', 'level', 'endless', 'kids'].map((m) => el('div', {}, t('m.' + m), el('b', { textContent: bestText(d, m) })))), el('p', { className: 'best', textContent: t('rec.total', { n: num(d.cuts), m: num(played) }) })),
    part(t('rec.ach', { n: Object.keys(d.done).length, all: ACHIEVEMENTS.length }), el('ul', { className: 'achs' }, ...ACHIEVEMENTS.map((a) => {
      const on = d.done[a.id], now = Math.min(a.goal, Math.floor(a.now(d) || 0));
      return el('li', { className: on ? 'on' : '' }, icon(a.icon, 100), el('b', { textContent: t('a.' + a.id) }), el('span', { textContent: t(`a.${a.id}.d`) }), on ? el('em', { textContent: day.format(on) }) : CUMULATIVE.includes(a.id) ? el('em', { textContent: `${num(now)}／${num(a.goal)}` }) : null);
    }))),
    part(t('rec.recent'), d.rounds.length
      ? el('ul', { className: 'recent' }, ...d.rounds.map((r) => el('li', {}, el('span', { textContent: t('m.' + r.mode) }), el('span', { textContent: resultText(r) }), r.mode === 'level' ? el('span', { role: 'img', ariaLabel: t('stars', { n: r.stars }) }, ...stars(r.stars)) : el('span', { textContent: r.mode === 'kids' ? '' : t('cutsN', { n: r.cuts }) }), el('span', { textContent: when.format(r.at) }))))
      : el('p', { textContent: t('rec.none') }), el('p', { className: 'fine', textContent: t('rec.keep') }), clear));
}
