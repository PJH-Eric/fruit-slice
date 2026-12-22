// 語言：和遊戲大廳、其他遊戲共用同一個設定。優先順序：網址 ?lang= → 上次選擇 → 繁體中文
import { TEXT } from './locales.js';
import { HANS } from './locales-hans.js';

export const LANGS = [['zh-Hant', '繁中'], ['zh-Hans', '简中'], ['en', 'English']];
const KEY = 'game-island-lang';
export function normalize(v) {
  const s = String(v || '').toLowerCase().replace(/_/g, '-');
  if (s === 'en' || s.startsWith('en-')) return 'en';
  if (s.startsWith('zh')) return /^zh-(hans|cn|sg)/.test(s) ? 'zh-Hans' : 'zh-Hant';
  return null;
}
let lang = 'zh-Hant';
const listeners = new Set();
export const getLang = () => lang;
export const onLang = (fn) => listeners.add(fn);
export function t(key, vars) {
  const s = lang === 'zh-Hans' ? HANS[key] : TEXT[key]?.[lang === 'en' ? 1 : 0];
  if (s === undefined) { console.error('缺少翻譯：' + key); return key; }
  return vars ? s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '') : s;
}
export const num = (n) => n.toLocaleString('en-US');
export function setLang(next, keep = true) {
  lang = normalize(next) || 'zh-Hant';
  document.documentElement.lang = lang;
  if (keep) {
    try { localStorage.setItem(KEY, lang); } catch (e) { /* 存不了也不影響遊玩 */ }
    const u = new URL(location.href);
    if (u.searchParams.has('lang')) { u.searchParams.set('lang', lang); history.replaceState(history.state, '', u); }
  }
  document.title = t('doc');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-aria]')) el.setAttribute('aria-label', t(el.dataset.aria));
  listeners.forEach((fn) => fn());
}
const stored = () => { try { return normalize(localStorage.getItem(KEY)); } catch (e) { return null; } };
export function initLang() {
  window.I18N = { get lang() { return lang; } };          // 共用的 GA4 程式從這裡讀語言
  setLang(normalize(new URLSearchParams(location.search).get('lang')) || stored() || 'zh-Hant', false);
  addEventListener('storage', (e) => { if (e.key === KEY && stored()) setLang(stored(), false); });
  addEventListener('pageshow', (e) => { if (e.persisted && stored()) setLang(stored(), false); });
}
