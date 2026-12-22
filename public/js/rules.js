// 規則核心：水果軌跡與切割判定。不碰畫面、聲音與時間來源，瀏覽器與測試共用。

// 每種水果的外形：a＝長軸半徑、b＝短軸半徑，單位是「水果基準半徑 R」。長軸在未旋轉時是上下方向。
export const SHAPES = {
  watermelon: { a: 1.14, b: 1.06 },
  pineapple: { a: 1.24, b: 0.88 },
  starfruit: { a: 1.26, b: 0.86 }
};

export const COMBO_GAP = 0.25;   // 秒：兩顆間隔超過這個時間就算新的一刀
export const MIN_SPEED = 0.55;   // 每秒至少滑過「畫面短邊」的幾倍才算在切
export const CENTER = 0.2;       // 刀痕離中心多近算正中（以水果半徑為 1）

export function makeView(w, h, sizeScale = 1) {
  return { w, h, r: Math.max(34, Math.sqrt(w * h) * 0.085) * sizeScale };
}

// 出場後 t 秒的位置與角度。水果記的是比例，所以旋轉螢幕時會跟著新版面走。
export function fruitAt(f, t, view) {
  const p = t / f.air;
  const margin = Math.min(view.w * 0.3, 24 + view.r * 1.3);   // 避開左右邊緣，不觸發手機返回手勢
  const span = view.w - margin * 2;
  const start = view.h + view.r * 1.6;
  const lift = view.h * f.apex + view.r * 1.6;
  return {
    x: margin + span * (f.x0 + (f.x1 - f.x0) * p),
    y: start - 4 * lift * p * (1 - p),
    rot: f.rot0 + f.spin * t,
    gravity: 8 * lift / (f.air * f.air)
  };
}

// 一段刀痕（p0→p1）對上移動中的橢圓水果（中心 c0→c1）。
// 用相對運動計算，水果和手指都快的時候也不會穿過去。
export function hitFruit(p0, p1, c0, c1, rot, a, b, tol = 0) {
  const cos = Math.cos(-rot), sin = Math.sin(-rot);
  const local = (p, c) => {
    const x = p.x - c.x, y = p.y - c.y;
    return { x: (x * cos - y * sin) / (b + tol), y: (x * sin + y * cos) / (a + tol) };
  };
  if (p0.x === p1.x && p0.y === p1.y) return null;   // 手指沒動，水果自己撞上來不算
  const s = local(p0, c0), e = local(p1, c1);
  const dx = e.x - s.x, dy = e.y - s.y, len2 = dx * dx + dy * dy;
  const k = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(s.x * dx + s.y * dy) / len2));
  const dist = Math.hypot(s.x + k * dx, s.y + k * dy);
  return dist <= 1 ? { dist, center: dist <= CENTER } : null;
}

// 切面的幾何：刀痕方向 dir（弧度）、刀痕離水果中心的距離 offset。
// 回傳都以「切線座標」表示：x 沿刀痕，y 垂直刀痕。
export function cutFace(rot, a, b, dir, offset) {
  const nl = dir + Math.PI / 2 - rot;                     // 法線在水果自身座標的角度
  const ul = dir - rot;
  const nx = Math.cos(nl), ny = Math.sin(nl);
  const support = Math.hypot(b * nx, a * ny);             // 水果在法線方向的半寬
  const d = Math.max(-0.42 * support, Math.min(0.42 * support, offset));   // 太偏會變成薄片，拉回一些
  const shrink = Math.sqrt(1 - (d / support) ** 2);
  const mx = d * b * b * nx / (support * support), my = d * a * a * ny / (support * support);
  return {
    offset: d,
    support,
    mid: mx * Math.cos(ul) + my * Math.sin(ul),           // 切面中心沿刀痕的偏移
    half: (a * b / support) * shrink,                     // 切面半長
    depth: b * shrink                                     // 切面往螢幕內的半徑
  };
}

// 一刀的連切計數：lastT 是上一顆切開的時間，沒有就給 null
export function nextCombo(count, lastT, t, gap = COMBO_GAP) {
  return lastT !== null && t - lastT <= gap ? count + 1 : 1;
}

// 可指定種子的亂數（mulberry32）
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KINDS = Object.keys(SHAPES);
const PATTERN = [1, 1, 2, 3, 2, 3, 4, 2, 5];

// 第 n 波要飛出的水果。同一波分散在不同直排，稍微錯開時間。
export function makeWave(rng, n, amount = 1, airScale = 1) {
  const count = Math.max(1, Math.round(PATTERN[n % PATTERN.length] * amount));
  const flip = rng() < 0.5;
  const out = [];
  for (let i = 0; i < count; i++) {
    const lane = (i + 0.5) / count;
    const x0 = Math.min(1, Math.max(0, (flip ? 1 - lane : lane) + (rng() - 0.5) * 0.5 / count));
    out.push({
      kind: KINDS[Math.floor(rng() * KINDS.length)],
      delay: i * (0.05 + rng() * 0.07),
      x0,
      x1: Math.min(1, Math.max(0, x0 + (0.5 - x0) * 0.35 + (rng() - 0.5) * 0.25)),
      apex: 0.6 + rng() * 0.22,
      air: (1.75 + rng() * 0.25) * airScale,
      rot0: rng() * Math.PI * 2,
      spin: (rng() < 0.5 ? -1 : 1) * (0.7 + rng() * 1.3)
    });
  }
  return out;
}
