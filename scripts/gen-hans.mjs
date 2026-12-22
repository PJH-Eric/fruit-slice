// 從繁中字典產生簡體中文。用法：npm run gen:hans（使用 Windows 內建的字元轉換，不需安裝套件）
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { TEXT } from '../public/js/locales.js';

// 先換成中國大陸的慣用詞，再逐字轉換
const WORDS = { 鳳梨: '菠蘿', 芭樂: '番石榴', 奇異果: '獼猴桃', 柳橙: '橙子', 酪梨: '牛油果', 設定: '設置', 儲存: '保存', 裝置: '設備', 紀錄: '記錄', 闖關: '闖關', 檯面: '檯面', 裡: '里', 著: '着', 鑑: '鉴', 冰果室: '冰果室' };
const swap = (s) => Object.entries(WORDS).reduce((t, [a, b]) => t.split(a).join(b), s);
const file = new URL('../public/js/locales-hans.js', import.meta.url);
const keys = Object.keys(TEXT), source = keys.map((k) => swap(TEXT[k][0])).join('\n'), input = Buffer.from(source, 'utf8').toString('base64');
const ps = `Add-Type -AssemblyName Microsoft.VisualBasic; $s=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd())); $r=[Microsoft.VisualBasic.Strings]::StrConv($s,[Microsoft.VisualBasic.VbStrConv]::SimplifiedChinese,2052); [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($r))`;
const text = Buffer.from(execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { input }).toString().trim(), 'base64').toString('utf8');
if (text.length !== source.length) throw new Error('字數不符');
const out = [...text].map((c, i) => (c === '?' ? source[i] : c)).join('').split('\n');      // 轉換表沒有的符號（例如 −）保留原字
if (out.length !== keys.length) throw new Error('行數不符');
fs.writeFileSync(file, `// 由 scripts/gen-hans.mjs 自動產生，請勿手改。\nexport const HANS = ${JSON.stringify(Object.fromEntries(keys.map((k, i) => [k, out[i]])), null, 2)};\n`);
console.log('已產生', keys.length, '則');
