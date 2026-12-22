# 水果切切樂（fruit-slice）

純單機滑動切水果小遊戲。目前是 **M0 手感原型**：西瓜、鳳梨、楊桃三種水果，用來確認切下去的感覺。完整規劃見 [計劃書](計劃書.md)。

## 啟動

雙擊 `啟動遊戲.bat`，或執行 `npm start`，開啟 <http://localhost:3250>。不需要 `npm install`（需要 Node 20 以上）。
啟動視窗會列出同一個 Wi-Fi 的手機平板可以連的網址。

右上角「調整手感」可改水果速度、大小、數量、刀痕判定、果汁量與聲音，選項會記在這台裝置。

## 測試

```bash
npm test                      # 切割判定、剖面幾何、連切、水果軌跡
node scripts/play-check.cjs   # 先啟動遊戲；五種尺寸實際試切並截圖到 screenshots/
```

`play-check.cjs` 需要 Playwright，可用 `PLAYWRIGHT_DIR` 指定其他專案的 `node_modules/playwright`。

## 結構

- `public/js/rules.js`：軌跡與切割判定，瀏覽器與測試共用
- `public/js/art.js`：水果、剖面與場景（全部程式繪製）
- `public/js/audio.js`：即時合成的切聲
- `public/js/app.js`：主迴圈、輸入、切開效果、調整面板
