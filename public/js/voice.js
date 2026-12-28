// 幼幼班語音：頁面載入時就向瀏覽器索取聲音清單，開始遊戲時於使用者手勢中啟動語音。
// 清單晚到也不丟掉第一顆；保留 utterance 參考，依序念出，離開或靜音時清掉。
const LOCALES = { 'zh-Hant': 'zh-TW', 'zh-Hans': 'zh-CN', en: 'en-US' };
const norm = (value) => String(value || '').replace(/_/g, '-').toLowerCase();

export function createFruitVoice(env = globalThis) {
  const synth = env.speechSynthesis, Utterance = env.SpeechSynthesisUtterance;
  if (!synth || !Utterance) return { start() {}, say() {}, stop() {}, prepare() {} };
  let voices = [], queue = [], active = null, timer = null, generation = 0, retryTimer = null, enabled = false, locale = 'zh-TW';

  function prepare() {
    try { voices = synth.getVoices() || []; } catch { voices = []; }
  }
  function selectVoice(lang) {
    const target = norm(lang), language = target.split('-')[0];
    const exact = voices.find(v => norm(v.lang) === target);
    const regional = voices.find(v => norm(v.lang).startsWith(target + '-'));
    const script = language === 'zh' && voices.find(v => {
      const id = norm(v.lang);
      return target === 'zh-tw' ? /^zh-(hant|hk|mo)(-|$)/.test(id) : /^zh-(hans|sg)(-|$)/.test(id);
    });
    return exact || regional || script || voices.find(v => norm(v.lang).split('-')[0] === language);
  }

  function stop() {
    generation++; enabled = false; queue = []; active = null;
    env.clearTimeout(timer); env.clearTimeout(retryTimer); timer = retryTimer = null;
    try { synth.cancel(); } catch { /* 不支援語音也能照常切水果 */ }
  }

  function pump() {
    if (!enabled || active || retryTimer !== null || !queue.length) return;
    prepare();
    const next = queue.shift(), epoch = generation;
    let u;
    try {
      u = new Utterance(next.text);
      const voice = selectVoice(locale);
      // 首次 getVoices() 回傳空陣列時仍指定語系，交給瀏覽器選擇預設聲音。
      if (voice) u.voice = voice;
      u.lang = voice?.lang || locale;
      u.rate = 0.95;
    } catch { pump(); return; }
    active = u;
    const done = (failed = false) => {
      if (epoch !== generation || active !== u) return;
      env.clearTimeout(timer); timer = null; active = null;
      if (failed && !next.warm && !next.retried) {
        // 語音引擎剛啟動／聲音仍在下載：讓第一顆保留一次重試機會。
        queue.unshift({ ...next, retried: true });
        retryTimer = env.setTimeout(() => { retryTimer = null; pump(); }, 300);
        return;
      }
      pump();
    };
    u.onend = () => done();
    u.onerror = () => done(true);
    timer = env.setTimeout(() => {
      // 某些瀏覽器在引擎未就緒時不回傳 end/error；不能讓後續水果一直卡住。
      if (epoch !== generation || active !== u) return;
      // 先切離舊 utterance，避免 cancel() 同步觸發舊回呼。
      const old = active; active = null; timer = null;
      try { synth.cancel(); } catch { /* 不影響遊戲 */ }
      active = old; done(true);
    }, next.warm ? 1600 : 4000);
    try { synth.speak(u); } catch { done(true); }
  }

  function start(lang, readyText = '') {
    stop(); locale = LOCALES[lang] || LOCALES['zh-Hant']; enabled = true; prepare();
    // 倒數中念短短的準備語，利用點按直接解鎖瀏覽器的語音引擎。
    if (readyText) { queue.push({ text: readyText, warm: true }); pump(); }
  }
  function say(text) {
    if (!enabled || !text) return;
    // 第一顆不會被後一顆 cancel；過多連切時只保留最近幾顆，避免念很久。
    if (queue.length >= 4) queue.splice(1, 1);
    queue.push({ text, warm: false }); pump();
  }

  prepare();
  if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', prepare);
  return { start, say, stop, prepare };
}
