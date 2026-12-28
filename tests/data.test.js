import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TEXT } from '../public/js/locales.js';
import { HANS } from '../public/js/locales-hans.js';
import { normalize } from '../public/js/i18n.js';
import { pickLobby } from '../public/js/lobby.js';
import { KINDS } from '../public/js/modes.js';
import { clean, addRound, clearRecords, ACHIEVEMENTS, isOpen } from '../public/js/storage.js';

const read = (f) => fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join();

test('三種語言的文字齊全，參數一致，簡中沒有過期', () => {
  assert.deepEqual(Object.keys(HANS), Object.keys(TEXT));
  for (const [k, [zh, en]] of Object.entries(TEXT)) {
    assert.ok(zh && en && HANS[k], k); assert.equal(vars(zh), vars(en), k); assert.equal(vars(zh), vars(HANS[k]), k);
    assert.ok(!/[\u4e00-\u9fff]/.test(en), `${k} 英文裡有中文`); assert.ok(!HANS[k].includes('?'), k);
    assert.ok(!/[這個們關單錯顆蘋應還開]/.test(HANS[k]), `${k} 簡中裡有繁體字`);
  }
});
test('程式與頁面用到的文字都存在', () => {
  const html = read('index.html'), js = ['app', 'menus', 'render'].map((f) => read(`js/${f}.js`)).join('\n');
  for (const m of [...html.matchAll(/data-(?:t|aria)="([^"]+)"/g), ...js.matchAll(/\b(?:t|say)\('([\w.]+)'[,)]/g)]) assert.ok(TEXT[m[1]], m[1]);
  for (const k of KINDS) assert.ok(TEXT['f.' + k] && TEXT['d.' + k], k);
  for (const a of ACHIEVEMENTS) assert.ok(TEXT['a.' + a.id] && TEXT[`a.${a.id}.d`], a.id);
});
test('語言代碼會統一', () => assert.deepEqual(['zh-TW', 'zh_CN', 'zh-SG', 'en-US', 'ja', null].map(normalize), ['zh-Hant', 'zh-Hans', 'zh-Hans', 'en', null, null]));

test('返回大廳：參數優先，擋掉危險網址，指向自己就不顯示', () => {
  const base = { href: 'https://x.test/fruit-slice/', query: null, saved: null, referrer: '' };
  assert.equal(pickLobby(base), 'https://pjh-eric.github.io/game-lobby/');
  assert.equal(pickLobby({ ...base, query: '../lobby/', saved: 'https://b.test/' }), 'https://x.test/lobby/');
  assert.equal(pickLobby({ ...base, query: 'javascript:alert(1)' }), 'https://pjh-eric.github.io/game-lobby/');
  assert.equal(pickLobby({ ...base, referrer: 'https://y.test/game-lobby/' }), 'https://y.test/game-lobby/');
  assert.equal(pickLobby({ ...base, referrer: 'https://search.test/' }), 'https://pjh-eric.github.io/game-lobby/');
  assert.equal(pickLobby({ ...base, query: './' }), null);
});

const game = (over) => ({ id: 'a', mode: 'timed', at: 1000, score: 500, time: 60, cuts: 30, kinds: { apple: 30 }, level: 0, stars: 0, bestCombo: 2, centers: 3, hives: 1, ...over });
test('同一局只算一次，各模式紀錄不混用', () => {
  const d = clean(null);
  assert.deepEqual(addRound(d, game()), { isBest: true, unlocked: ['first'] });
  assert.deepEqual(addRound(d, game()), { isBest: false, unlocked: [] });
  assert.deepEqual([d.cuts, d.played.timed, d.rounds.length, d.seen.apple], [30, 1, 1, 30]);
  addRound(d, game({ id: 'b', mode: 'endless', score: 9999, time: 33 })); addRound(d, game({ id: 'c', mode: 'kids', score: 9999 }));
  assert.deepEqual(d.best, { timed: 500, endless: 33 });
  assert.equal(addRound(d, game({ id: 'd', score: 500 })).isBest, false);
});
test('闖關：沒過關不解鎖下一關，重玩不會降低星數', () => {
  const d = clean(null);
  addRound(d, game({ id: 'a', mode: 'level', level: 1, stars: 0 })); assert.ok(!isOpen(d, 2) && !d.done.order);
  addRound(d, game({ id: 'b', mode: 'level', level: 1, stars: 3 })); addRound(d, game({ id: 'c', mode: 'level', level: 1, stars: 1 }));
  assert.equal(d.levels[1], 3); assert.ok(isOpen(d, 2) && !isOpen(d, 3) && d.done.order);
});
test('成就：剛好達到門檻才解鎖，而且只通知一次', () => {
  const d = clean(null), got = (o) => addRound(d, game(o)).unlocked;
  assert.deepEqual(got({ id: '1', bestCombo: 2, centers: 9, score: 1999, cuts: 59, hives: 0 }), ['first']);
  assert.deepEqual(got({ id: '2', bestCombo: 5, centers: 10, score: 2000, cuts: 60, hives: 0 }), ['triple', 'five', 'center', 'clean', 'score']);
  assert.deepEqual(got({ id: '3', bestCombo: 5, centers: 10, score: 2000, cuts: 60, hives: 0 }), []);
  assert.deepEqual(got({ id: '4', mode: 'endless', time: 89.9 }), []); assert.deepEqual(got({ id: '5', mode: 'endless', time: 90 }), ['endless']);
  for (let l = 1; l <= 9; l++) got({ id: 'l' + l, mode: 'level', level: l, stars: 1 });
  assert.deepEqual(got({ id: 'l10', mode: 'level', level: 10, stars: 1 }), ['stall']);
  assert.deepEqual(got({ id: 'k', kinds: Object.fromEntries(KINDS.map((k) => [k, 1])) }), ['dex', 'dexAll']);
  assert.deepEqual(clean(JSON.parse(JSON.stringify(d))), d);          // 存檔再讀回來不變
});
test('只留最近 100 局，累計不減；清除後保留設定', () => {
  const d = clean({ settings: { music: 'off' }, tutorial: true });
  for (let i = 0; i < 130; i++) addRound(d, game({ id: 'r' + i }));
  assert.deepEqual([d.rounds.length, d.rounds[0].id, d.played.timed, d.cuts], [100, 'r129', 130, 3900]);
  clearRecords(d); assert.deepEqual([d.rounds.length, d.cuts, d.best.timed, d.settings.music, d.tutorial, Object.keys(d.done).length], [0, 0, 0, 'off', true, 0]);
});

test('既有水果博士成就保留，新增圖鑑全收集成就', () => {
  const original = KINDS.slice(0, 20);
  const old = clean({ seen: Object.fromEntries(original.map(k => [k, 1])), done: { dex: 1234 } });
  assert.equal(old.done.dex, 1234);
  assert.equal(old.done.dexAll, undefined);
  const got = addRound(old, game({ id: 'new-fruits', kinds: Object.fromEntries(KINDS.slice(20).map(k => [k, 1])) }));
  assert.ok(got.unlocked.includes('dexAll'));
  assert.ok(!got.unlocked.includes('dex'));
  assert.equal(Object.keys(clean(old).seen).length, 28);
});
