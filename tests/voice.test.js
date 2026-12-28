import test from 'node:test';
import assert from 'node:assert/strict';
import { createFruitVoice } from '../public/js/voice.js';

function engine() {
  let voices = [], now = 0, seq = 0, cb;
  const timers = new Map(), spoken = [];
  const synth = { getVoices() { return voices; }, addEventListener(_, fn) { cb = fn; }, cancel() {}, speak(u) { spoken.push(u); } };
  const env = { speechSynthesis: synth, SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    setTimeout(fn, ms) { const i = ++seq; timers.set(i, { fn, at: now+ms }); return i; }, clearTimeout(i) { timers.delete(i); } };
  const tick = (ms) => { const end = now+ms; for (;;) { const a = [...timers].sort((a,b)=>a[1].at-b[1].at)[0]; if (!a || a[1].at>end) break; now=a[1].at; timers.delete(a[0]); a[1].fn(); } now=end; };
  const setVoices = (v) => { voices=v; cb?.(); };
  return { env, spoken, tick, setVoices };
}
test('第一次語音清單尚未載入：倒數立即啟動，第一顆仍念出', () => {
  const e=engine(), voice=createFruitVoice(e.env); voice.start('zh-Hant','準備開始');
  assert.equal(e.spoken[0].lang,'zh-TW');
  voice.say('香蕉'); voice.say('葡萄');
  e.setVoices([{lang:'en-US'},{lang:'zh_TW'}]);
  e.spoken[0].onend();
  assert.equal(e.spoken[1].text,'香蕉'); assert.equal(e.spoken[1].voice.lang,'zh_TW');
  e.spoken[1].onend(); assert.equal(e.spoken[2].text,'葡萄');
});
test('完全沒有聲音清單也不會直接丟掉第一顆，錯誤時重試一次', () => {
  const e=engine(), voice=createFruitVoice(e.env); voice.start('zh-Hans');
  voice.say('樱桃'); assert.equal(e.spoken[0].lang,'zh-CN'); assert.equal(e.spoken[0].voice,undefined);
  e.spoken[0].onerror(); e.setVoices([{lang:'zh-CN'}]); e.tick(300);
  assert.equal(e.spoken[1].text,'樱桃'); assert.equal(e.spoken[1].voice.lang,'zh-CN');
  e.spoken[1].onerror(); e.tick(1000); assert.equal(e.spoken.length,2);
});
test('暖機沒有回呼時會超時，第一顆和後續仍會播放', () => {
  const e=engine(), voice=createFruitVoice(e.env); voice.start('en','Ready');
  voice.say('Pear'); e.tick(1600); assert.equal(e.spoken[1].text,'Pear');
  e.spoken[1].onend(); voice.say('Banana'); assert.equal(e.spoken[2].text,'Banana');
});
test('暫停／離開阻止舊水果與重試，切換語言可重新開始', () => {
  const e=engine(), voice=createFruitVoice(e.env); voice.start('zh-Hant');
  voice.say('蘋果'); voice.say('梨子'); e.spoken[0].onerror(); voice.stop(); e.tick(10000);
  assert.equal(e.spoken.length,1); e.spoken[0].onend(); voice.say('葡萄'); assert.equal(e.spoken.length,1);
  voice.start('en'); voice.say('Apple'); assert.equal(e.spoken[1].lang,'en-US'); assert.equal(e.spoken[1].text,'Apple');
});
test('沒有 Web Speech API 時遊戲繼續',()=>{ const v=createFruitVoice({});v.prepare();v.start('en','Ready');v.say('Pear');v.stop(); });
