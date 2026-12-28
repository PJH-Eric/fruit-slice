# 水果切切樂

手指滑過水果就切開，還能看到裡面長什麼樣子。純單機，不需要帳號、伺服器或安裝套件。

| 模式 | 玩法 |
|---|---|
| 限時切切 | 60 秒拿高分，小心蜂窩 |
| 果汁店闖關 | 30 關，照訂單切水果，每關最多 3 顆星 |
| 不漏接 | 越來越快，漏接或碰到蜂窩共 3 次結束 |
| 幼幼班 | 水果又大又慢，沒有輸贏，會念出水果名稱 |

另有三步教學、28 種水果圖鑑、紀錄、13 個成就、結算圖片分享，以及繁中、簡中、英文。

## 啟動

雙擊 `啟動遊戲.bat`，或執行 `npm start` 後開啟 http://localhost:3250 。同一個 Wi-Fi 的平板可開啟視窗裡顯示的網址。

## 檔案

| 位置 | 內容 |
|---|---|
| `public/js/modes.js` | 各模式設定與 30 關內容，數值都在這裡調 |
| `public/js/round.js`、`rules.js` | 規則：出水果、計分、訂單、判定（不碰畫面） |
| `public/js/app.js`、`menus.js` | 流程、輸入與選單 |
| `public/js/art.js`、`scene.js`、`render.js` | 水果、三家店的背景、切開效果 |
| `public/js/audio.js` | 音效與音樂，全部由程式合成 |
| `public/js/voice.js` | 幼幼班語音預先載入、依序念名與錯誤重試 |
| `public/js/storage.js` | 本機紀錄與成就 |
| `public/js/locales.js` | 繁中與英文文字 |

改了繁中文字後執行 `npm run gen:hans` 重新產生簡中（需要 Windows）。

## 檢查

```
npm test                            規則、關卡、紀錄與翻譯
node scripts/balance.mjs            模擬玩家的分數
node scripts/balance.mjs levels     模擬玩家的過關率與星數
node scripts/play-check.cjs flow    真瀏覽器走完全部流程（另有 screens、full、edge）
node scripts/voice-check.cjs       第一顆水果語音、三語系及手機／桌機圖鑑檢查
node scripts/make-art.cjs           重新產生圖示與分享圖
```

後兩項需要 Playwright，用 `PLAYWRIGHT_DIR` 指定已安裝的位置，並先啟動遊戲。

30 關的內容由測試鎖定；修改關卡會讓測試失敗，確認要改之後再更新 `tests/modes.test.js` 裡的值。

## 發佈

`.github/workflows/pages.yml` 會在推送到 `main` 後測試並部署到 GitHub Pages，網址預設為 https://pjh-eric.github.io/fruit-slice/ （`seo.config.json`）。GA4 與 SEO 標籤在部署時由 `scripts/inject-seo.cjs` 注入，本機不會送出統計。
