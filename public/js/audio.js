// 切聲全部即時合成。果皮硬度不同，切聲也不同；連切時音階往上。
export const TONE = {
  watermelon: { snap: 1500, snapGain: 0.55, wet: 520, wetGain: 0.95, len: 0.2 },   // 厚皮、水分多
  pineapple: { snap: 2300, snapGain: 0.75, wet: 900, wetGain: 0.6, len: 0.15 },    // 粗硬
  starfruit: { snap: 3800, snapGain: 0.7, wet: 1500, wetGain: 0.45, len: 0.1 },    // 清脆
  dragonfruit: { snap: 1800, snapGain: 0.4, wet: 700, wetGain: 0.85, len: 0.17 },  // 軟、多汁
  mango: { snap: 1400, snapGain: 0.3, wet: 600, wetGain: 0.9, len: 0.19 },
  guava: { snap: 3300, snapGain: 0.8, wet: 1300, wetGain: 0.4, len: 0.1 },
  papaya: { snap: 1500, snapGain: 0.35, wet: 560, wetGain: 0.9, len: 0.19 },
  kiwi: { snap: 2000, snapGain: 0.4, wet: 880, wetGain: 0.75, len: 0.13 },
  apple: { snap: 3500, snapGain: 0.9, wet: 1400, wetGain: 0.4, len: 0.09 },
  orange: { snap: 2200, snapGain: 0.45, wet: 980, wetGain: 0.85, len: 0.16 },
  lemon: { snap: 2500, snapGain: 0.5, wet: 1150, wetGain: 0.75, len: 0.14 },
  peach: { snap: 1700, snapGain: 0.35, wet: 760, wetGain: 0.85, len: 0.17 },
  strawberry: { snap: 2600, snapGain: 0.35, wet: 1200, wetGain: 0.8, len: 0.12 },
  avocado: { snap: 1200, snapGain: 0.4, wet: 480, wetGain: 0.8, len: 0.16 },
  coconut: { snap: 1300, snapGain: 1, wet: 420, wetGain: 0.9, len: 0.13 },            // 硬殼
  melon: { snap: 1600, snapGain: 0.5, wet: 540, wetGain: 0.95, len: 0.2 },
  passionfruit: { snap: 2700, snapGain: 0.7, wet: 1050, wetGain: 0.8, len: 0.13 },
  pomegranate: { snap: 2400, snapGain: 0.7, wet: 1000, wetGain: 0.75, len: 0.15 },
  waxapple: { snap: 3700, snapGain: 0.75, wet: 1500, wetGain: 0.45, len: 0.09 },
  mangosteen: { snap: 1900, snapGain: 0.6, wet: 820, wetGain: 0.7, len: 0.14 },
  banana: { snap: 1500, snapGain: 0.32, wet: 550, wetGain: 0.7, len: 0.16 },
  grape: { snap: 2200, snapGain: 0.35, wet: 910, wetGain: 0.82, len: 0.13 },
  pear: { snap: 3200, snapGain: 0.68, wet: 1290, wetGain: 0.58, len: 0.11 },
  cherry: { snap: 2350, snapGain: 0.45, wet: 980, wetGain: 0.8, len: 0.12 },
  lychee: { snap: 1800, snapGain: 0.45, wet: 650, wetGain: 0.85, len: 0.16 },
  longan: { snap: 2550, snapGain: 0.55, wet: 850, wetGain: 0.68, len: 0.13 },
  blueberry: { snap: 2550, snapGain: 0.32, wet: 1050, wetGain: 0.72, len: 0.11 },
  persimmon: { snap: 1650, snapGain: 0.38, wet: 690, wetGain: 0.83, len: 0.17 }
};
const SCALE = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];

let ctx = null, out = null, noise = null, enabled = true, lastSwish = 0;

export function setSound(on) { enabled = on; }

export function unlock() {                       // 必須在使用者的點按中呼叫
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC({ latencyHint: 'interactive' });
    const limiter = ctx.createDynamicsCompressor();
    out = ctx.createGain(); out.gain.value = 0.7;
    out.connect(limiter); limiter.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().then(tune, () => {}); else tune();
}

function burst(type, f0, f1, q, gain, len, delay = 0) {
  const t = ctx.currentTime + delay, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noise;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.006, len / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f); f.connect(g); g.connect(out);
  src.start(t, Math.random() * 0.6, len + 0.03);
}

const ready = () => enabled && ctx && ctx.state === 'running';

export function slice(kind, combo) {
  if (!ready()) return;
  const k = TONE[kind], v = 0.93 + Math.random() * 0.14;
  burst('highpass', k.snap * v, k.snap * 1.5, 0.8, k.snapGain, 0.035);
  burst('bandpass', k.wet * 2.2 * v, k.wet * 0.55, 1.3, k.wetGain, k.len, 0.008);
  if (combo >= 2) {
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = SCALE[Math.min(combo - 2, SCALE.length - 1)];
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.26, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.34);
  }
}

export function swish(speed) {                   // 揮刀的風聲，不連續重疊
  if (!ready() || ctx.currentTime - lastSwish < 0.2) return;
  lastSwish = ctx.currentTime;
  burst('bandpass', 900, 2600, 1.1, Math.min(0.16, 0.05 * speed), 0.13);
}

// ---- 一局中的提示音 ----
function tone(f0, f1, len, gain, type = 'triangle', delay = 0) {
  if (!ready()) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02);
}
export const countBeep = () => tone(523, 523, 0.14, 0.22);
export const goBeep = () => { tone(784, 784, 0.4, 0.28); tone(1047, 1047, 0.4, 0.16); };
export const tick = () => tone(1300, 900, 0.05, 0.16, 'square');
export const buzz = () => { tone(190, 215, 0.4, 0.07, 'sawtooth'); };                          // 蜂窩出現
export const sting = () => { tone(260, 90, 0.45, 0.28, 'sawtooth'); tone(275, 100, 0.45, 0.18, 'sawtooth'); };
export const rainbow = () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.25, 0.16, 'triangle', i * 0.055));
export const thunk = () => { if (ready()) { burst('lowpass', 700, 160, 1, 0.9, 0.16); tone(170, 80, 0.16, 0.4, 'sine'); } };
export const finish = () => { tone(1047, 1040, 1, 0.22, 'sine'); tone(1575, 1560, 0.7, 0.1, 'sine'); tone(2637, 2600, 0.4, 0.05, 'sine'); };
export const record = () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, f, 0.32, 0.17, 'triangle', 0.15 + i * 0.1));

// ---- 背景音樂：五聲音階的小調子，隨場景換速度與音高。提前排好下一小節，不受畫面卡頓影響 ----
const SONGS = {
  parlor: { bpm: 92, root: 261.63, bass: [0, -5, -3, -7] }, stall: { bpm: 104, root: 293.66, bass: [0, -3, -5, -7] }, market: { bpm: 116, root: 220, bass: [0, 3, -4, -2] }
};
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
const PHRASES = [[4, , 5, 4, 2, , 1, ], [2, , 4, , 3, 2, 1, ], [0, , 2, 3, 4, , 5, ], [4, 3, 2, , 1, , 0, ]];
let musicOn = true, wantMusic = false, song = 'parlor', bar = 0, nextBar = 0, musicOut = null, musicTimer = 0;
export function setMusic(on) { musicOn = on; tune(); }
export function playMusic(name) { wantMusic = !!name; if (name && name !== song) { song = name; bar = 0; } tune(); }
function tune() {
  const run = musicOn && wantMusic && ctx && ctx.state === 'running';
  if (!run) { clearInterval(musicTimer); musicTimer = 0; if (musicOut) musicOut.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08); return; }
  if (!musicOut) { musicOut = ctx.createGain(); musicOut.connect(ctx.destination); }
  musicOut.gain.setTargetAtTime(0.16, ctx.currentTime, 0.2);
  if (!musicTimer) { nextBar = ctx.currentTime + 0.1; musicTimer = setInterval(compose, 200); }
}
function pluck(f, at, len, gain, type) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(gain, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g); g.connect(musicOut); o.start(at); o.stop(at + len + 0.02);
}
function compose() {
  if (ctx.state !== 'running') return;
  if (nextBar < ctx.currentTime) nextBar = ctx.currentTime + 0.05;       // 分頁停過一陣子就從現在接上
  if (nextBar > ctx.currentTime + 0.6) return;
  const s = SONGS[song], beat = 60 / s.bpm / 2, up = (n) => s.root * 2 ** (n / 12);
  const phrase = PHRASES[[0, 1, 0, 3, 2, 1, 2, 3][bar % 8]], low = s.bass[bar % 4];
  for (let i = 0; i < 8; i++) if (phrase[i] !== undefined) pluck(up(PENTA[phrase[i] + (bar % 16 > 7 && i % 4 === 0 ? 2 : 0)]), nextBar + i * beat, beat * 2.2, 0.5, 'triangle');
  for (const i of [0, 4]) pluck(up(low - 12), nextBar + i * beat, beat * 3, 0.6, 'sine');
  for (const i of [2, 6]) for (const c of [0, 4, 7]) pluck(up(low + c), nextBar + i * beat, beat * 1.1, 0.14, 'triangle');
  nextBar += beat * 8; bar++;
}
export function rest(quiet) { if (ctx) (quiet ? ctx.suspend() : ctx.resume()).then(tune, () => {}); }    // 分頁隱藏時全部靜音
