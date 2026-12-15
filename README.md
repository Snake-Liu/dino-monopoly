# 🧧 侏羅紀三麗鷗大富翁 3D (`sanrio-jurassic-race`)

一款為過年客廳家庭同樂打造的 **3D 競速型大富翁網頁遊戲**！  
手機開啟網頁投影到電視，操作可愛的三麗鷗角色在侏羅紀世界賽道上靠擲骰與事件率先抵達終點撤離直升機坪。

## 特色亮點

- **6 位 Q 版 3D 三麗鷗角色**：大耳狗、布丁狗、凱蒂貓、庫洛米、美樂蒂、帕恰狗（純外觀差異、支援 2～6 人與電腦 AI 補位、可自訂家人暱稱）。
- **5 大侏羅紀地貌區段**：園區大門（掛上過年紅燈籠！）→ 草食恐龍草原 → 迅猛龍叢林 → 火山熔岩區 → 終點撤離直升機坪（附 3D 頒獎台與新春煙火）。
- **6 種步格 + 無限連鎖觸發**：普通格、機會格（個人加成 / 二選一抉擇）、命運格（侏羅紀突發 / 全員互動）、加速格（+3～+5）、泥沼格（暫停 1 回合）、捷徑格（+10～+15），允許連續無限次連鎖（同一回合已觸發步格不重複觸發以防死循環）。
- **過年防哭平衡設計**：同格和平並排；落後領先者超過 35 步時自動啟動「順風加持（+1 步）」。
- **手機投影電視專屬優化**：
  - ⛶ **全螢幕按鈕**：支援 Android 原生 Fullscreen API 與 iOS Safari 沉浸式滿版模式。
  - ☀️ **螢幕常亮（Wake Lock）按鈕**：防止投影期間手機自動休眠黑屏。
  - 🎥 **跟隨 / 全島俯瞰視角切換** + 頂部全員即時進度條。
  - 💾 **每回合自動存檔（`localStorage`）**：誤關網頁或切去回訊息也能原進度續玩。
  - 🔊 **免外部音檔 Web Audio 合成音效與輕快 BGM**（附一鍵靜音）。

## 本地開發與測試

```bash
npm install
npm test        # 執行賽道與賽局引擎單元測試
npm run dev     # 啟動本機開發伺服器（支援同 Wi-Fi 手機連線）
npm run build   # 型別檢查並打包至 dist/
```

## 部署至 GitHub Pages

本專案已內建 [deploy.yml](.github/workflows/deploy.yml)。建立 GitHub repository（建議命名為 `sanrio-jurassic-race`）並推送到 `main` 分支後，在 Repository **Settings → Pages → Source** 選擇 **GitHub Actions** 即可自動部署上線。

## 設計文件

- 領域詞彙表：[GLOSSARY.md](./GLOSSARY.md)
- 架構決策紀錄：[ADR 0001](./docs/adr/0001-single-device-pass-and-play.md)、[ADR 0002](./docs/adr/0002-procedural-lowpoly-3d-assets.md)
