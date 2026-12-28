// 規則核心：水果軌跡與切割判定。不碰畫面、聲音與時間來源，瀏覽器與測試共用。

// 每種水果的外形：a＝長軸半徑、b＝短軸半徑，單位是「水果基準半徑 R」。長軸在未旋轉時是上下方向。
export const SHAPES = {
  watermelon: { a: 1.14, b: 1.06 },
  pineapple: { a: 1.24, b: 0.88 },
  starfruit: { a: 1.26, b: 0.86 },
  dragonfruit: { a: 1.12, b: 0.92 },
  mango: { a: 1.18, b: 0.9 },
  guava: { a: 1.04, b: 0.98 },
  papaya: { a: 1.28, b: 0.84 },
  kiwi: { a: 1.02, b: 0.88 },
  apple: { a: 0.96, b: 1.02 },
  orange: { a: 0.98, b: 0.98 },
  lemon: { a: 1.12, b: 0.84 },
  peach: { a: 0.98, b: 1 },
  strawberry: { a: 1.06, b: 0.88 },
  avocado: { a: 1.2, b: 0.86 },
  coconut: { a: 1.06, b: 1.04 },
  melon: { a: 1.08, b: 1.02 },
  passionfruit: { a: 0.94, b: 0.9 },
  pomegranate: { a: 0.98, b: 1.02 },
  waxapple: { a: 1.02, b: 0.94 },
  mangosteen: { a: 0.9, b: 0.98 },
  banana: { a: 1.28, b: 0.73 },
  grape: { a: 1.03, b: 0.96 },
  pear: { a: 1.15, b: 0.95 },
  cherry: { a: 0.95, b: 0.97 },
  lychee: { a: 1.02, b: 0.97 },
  longan: { a: 0.96, b: 0.98 },
  blueberry: { a: 0.91, b: 1.01 },
  persimmon: { a: 0.91, b: 1.04 },
  hive: { a: 1.05, b: 0.95 }
};

export const COMBO_GAP = 0.25;   // 秒：兩顆間隔超過這個時間就算新的一刀
export const MIN_SPEED = 0.55;   // 每秒至少滑過「畫面短邊」的幾倍才算在切
export const CENTER = 0.2;       // 刀痕離中心多近算正中（以水果半徑為 1）

export const TOLERANCE = 0.1;    // 刀痕判定放寬多少（以水果基準半徑為 1）

export function makeView(w, h) {
  return { w, h, r: Math.max(34, Math.sqrt(w * h) * 0.085) };
}

// 出場後 t 秒的位置與角度。水果記的是比例，所以旋轉螢幕時會跟著新版面走。
export function fruitAt(f, t, view) {
  const p = t / f.air, r = view.r * (f.size || 1);
  const margin = Math.min(view.w * 0.3, 24 + r * 1.3);   // 避開左右邊緣，不觸發手機返回手勢
  const span = view.w - margin * 2;
  const start = view.h + r * 1.6;
  const lift = view.h * f.apex + r * 1.6;
  return {
    x: margin + span * (f.x0 + (f.x1 - f.x0) * p),
    y: start - 4 * lift * p * (1 - p),
    rot: f.rot0 + f.spin * t,
    gravity: 8 * lift / (f.air * f.air)
  };
}

// 一段刀痕（p0→p1）對上移動中的橢圓水果（中心 c0→c1）。
// 用相對運動計算，水果和手指都快的時候也不會穿過去。
export function hitFruit(p0, p1, c0, c1, rot, a, b, tol = 0, touch = false) {
  const cos = Math.cos(-rot), sin = Math.sin(-rot);
  const local = (p, c) => {
    const x = p.x - c.x, y = p.y - c.y;
    return { x: (x * cos - y * sin) / (b + tol), y: (x * sin + y * cos) / (a + tol) };
  };
  if (!touch && p0.x === p1.x && p0.y === p1.y) return null;   // 手指沒動，水果自己撞上來不算（幼幼班例外）
  const s = local(p0, c0), e = local(p1, c1);
  const dx = e.x - s.x, dy = e.y - s.y, len2 = dx * dx + dy * dy;
  const k = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(s.x * dx + s.y * dy) / len2));
  const dist = Math.hypot(s.x + k * dx, s.y + k * dy);
  // 剛碰到邊緣就算切開，所以正中要看「照這個方向切下去」會離中心多近
  const line = len2 === 0 ? 1 : Math.abs(s.x * dy - s.y * dx) / Math.sqrt(len2);
  return dist <= 1 ? { dist, center: line <= CENTER, k } : null;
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
