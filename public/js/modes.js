// 各模式的規則設定。數值都集中在這裡，round.js 照設定跑。
export const KINDS = ['watermelon', 'pineapple', 'mango', 'guava', 'dragonfruit', 'papaya', 'kiwi', 'starfruit', 'apple', 'orange', 'lemon', 'peach',
  'strawberry', 'avocado', 'coconut', 'melon', 'passionfruit', 'pomegranate', 'waxapple', 'mangosteen',
  'banana', 'grape', 'pear', 'cherry', 'lychee', 'longan', 'blueberry', 'persimmon'];

export const TIMED = {
  id: 'timed', duration: 60, countdown: 3,
  phases: [
    { until: 20, gap: 1.6, min: 1, max: 2, hive: 0 },
    { until: 40, gap: 1.4, min: 2, max: 3, hive: 0.55 },
    { until: 60, gap: 1.2, min: 3, max: 5, hive: 0.75 }
  ],
  rainbowAt: [24, 46], bigAt: [33, 53]
};

// 不漏接：每 15 秒加快一級，漏接或切到蜂窩共 3 次結束
export const ENDLESS = {
  id: 'endless', duration: 900, countdown: 3, lives: 3,
  phases: Array.from({ length: 60 }, (_, i) => ({
    until: (i + 1) * 15, gap: Math.max(0.75, 1.7 - i * 0.1), min: i < 5 ? 1 : 2, max: i < 2 ? 1 : i < 5 ? 2 : i < 9 ? 3 : 4,
    hive: i ? Math.min(0.6, 0.2 + i * 0.05) : 0, air: Math.max(0.74, 1.08 - i * 0.03)
  }))
};

// 幼幼班：大顆、慢、沒有蜂窩，碰到就切開，可以多指
export const KIDS = {
  id: 'kids', duration: 60, countdown: 3, gentle: true, size: 1.5, air: 1.6, apex: [0.52, 0.66],
  phases: [{ until: 60, gap: 3, min: 1, max: 2, hive: 0 }]
};

// 教學：水果由 tutorial.js 依步驟放出來
export const TUTORIAL = { id: 'tutorial', duration: 3600, countdown: 0, phases: [], scripted: true };

// 闖關：[秒數, 訂單, 混在裡面的其他水果, 選項]。編號就是關卡 ID，發佈後不改動；見 tests/levels.test.js 的鎖定值。
const L = [
  // 巷口水果攤：認識訂單
  [30, [{ apple: 5 }], ['watermelon']],
  [30, [{ orange: 7 }], ['kiwi']],
  [30, [{ watermelon: 9 }], ['apple', 'pineapple']],
  [35, [{ pineapple: 7, apple: 5 }], ['orange', 'strawberry']],
  [35, [{ kiwi: 7, starfruit: 6 }], ['apple', 'melon']],
  [35, [{ guava: 8, strawberry: 6 }], ['watermelon', 'starfruit']],
  [35, [{ papaya: 8, pineapple: 7 }], ['orange', 'kiwi', 'coconut']],
  [40, [{ mango: 9, dragonfruit: 8 }], ['apple', 'guava', 'melon']],
  [40, [{ waxapple: 8, watermelon: 6, kiwi: 5 }], ['mango', 'peach', 'avocado']],
  [40, [{ apple: 7, melon: 6, pineapple: 7 }], ['dragonfruit', 'coconut', 'papaya']],
  // 老冰果室：加入蜂窩，以及長得像的水果
  [35, [{ lemon: 11 }], ['orange', 'starfruit', 'passionfruit'], { hive: 0.25 }],
  [35, [{ peach: 9, kiwi: 5 }], ['apple', 'guava', 'coconut'], { hive: 0.25 }],
  [35, [{ mango: 8, papaya: 7 }], ['orange', 'lemon', 'avocado'], { hive: 0.3 }],
  [40, [{ passionfruit: 10, watermelon: 7 }], ['mangosteen', 'starfruit'], { hive: 0.3 }],
  [40, [{ orange: 9, lemon: 8 }], ['mango', 'peach', 'melon'], { hive: 0.35 }],
  [40, [{ pomegranate: 7, apple: 6, peach: 6 }], ['watermelon', 'waxapple'], { hive: 0.35 }],
  [40, [{ coconut: 8, pineapple: 7, lemon: 5 }], ['kiwi', 'orange', 'melon'], { hive: 0.4 }],
  [45, [{ avocado: 8, guava: 7, starfruit: 7 }], ['lemon', 'papaya', 'watermelon'], { hive: 0.4 }],
  [45, [{ strawberry: 8, waxapple: 7, apple: 7 }], ['dragonfruit', 'peach', 'pomegranate'], { hive: 0.45 }],
  [45, [{ mangosteen: 6, passionfruit: 6, orange: 6, lemon: 6 }], ['peach', 'starfruit', 'pomegranate'], { hive: 0.5 }],
  // 夜市果汁攤：連續兩張訂單與大西瓜（切開算 3 份西瓜）
  [50, [{ watermelon: 11 }, { pineapple: 9 }], ['guava', 'orange', 'melon'], { hive: 0.35, bigAt: [8] }],
  [50, [{ apple: 7, guava: 5 }, { mango: 10 }], ['peach', 'kiwi', 'waxapple'], { hive: 0.35 }],
  [50, [{ starfruit: 10 }, { lemon: 7, papaya: 6 }], ['pineapple', 'orange', 'passionfruit'], { hive: 0.4 }],
  [50, [{ orange: 8, peach: 5 }, { watermelon: 13 }], ['apple', 'dragonfruit', 'strawberry'], { hive: 0.4, bigAt: [30] }],
  [55, [{ kiwi: 9, coconut: 6 }, { guava: 8, avocado: 7 }], ['lemon', 'apple', 'melon'], { hive: 0.45 }],
  [55, [{ papaya: 8, mango: 7 }, { orange: 8, lemon: 7 }], ['peach', 'pineapple', 'melon'], { hive: 0.45 }],
  [55, [{ watermelon: 14, kiwi: 5 }, { strawberry: 8, waxapple: 7 }], ['guava', 'dragonfruit', 'pomegranate'], { hive: 0.5, bigAt: [6, 18] }],
  [60, [{ pineapple: 9, starfruit: 8 }, { papaya: 7, mango: 6, melon: 6 }], ['lemon', 'kiwi', 'orange'], { hive: 0.5, gap: 1.3 }],
  [60, [{ mangosteen: 9, passionfruit: 9 }, { peach: 7, apple: 7, pomegranate: 6 }], ['orange', 'watermelon', 'dragonfruit'], { hive: 0.55, gap: 1.25 }],
  [60, [{ mango: 8, papaya: 7, coconut: 7 }, { watermelon: 14, avocado: 7, starfruit: 6 }], ['orange', 'apple', 'guava'], { hive: 0.6, gap: 1.2, bigAt: [34, 46] }]
];
export const SHOPS = ['stall', 'parlor', 'market'];      // 每家店 10 關
export const LEVELS = L.map(([duration, orders, others, o = {}], i) => ({
  id: 'level', level: i + 1, seed: 7000 + i, duration, countdown: 3, orders, others,
  phases: [{ until: duration, gap: o.gap || 1.4, min: 2, max: i < 3 ? 2 : i < 20 ? 3 : 4, hive: o.hive || 0 }],
  bigAt: o.bigAt || [],
  fast: { 10: 14, 19: 12, 20: 12, 27: 8, 30: 11 }[i + 1] || Math.round(duration * (i < 10 ? 0.4 : i < 20 ? 0.34 : 0.24))      // 剩幾秒以上拿第三顆星
}));
export const RULES = { timed: TIMED, endless: ENDLESS, kids: KIDS };
export const SCENE = { timed: 'parlor', endless: 'market', kids: 'stall', tutorial: 'stall' };
export const PRECISE = 0.8;       // 正確率達到多少拿第二顆星
