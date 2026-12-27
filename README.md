# Notion Smart Clipper

[![Latest Release](https://img.shields.io/github/v/release/cowcfj/save-to-notion)](https://github.com/cowcfj/save-to-notion/releases/latest)
[![Tests](https://github.com/cowcfj/save-to-notion/actions/workflows/ci.yml/badge.svg)](https://github.com/cowcfj/save-to-notion/actions/workflows/ci.yml)
[![codecov](https://codecov.io/gh/cowcfj/save-to-notion/branch/main/graph/badge.svg)](https://codecov.io/gh/cowcfj/save-to-notion)
[![Chrome Users](https://img.shields.io/chrome-web-store/users/gmelegphcncnddlaeogfhododhbcbmhp?label=Chrome%20Users)](https://chromewebstore.google.com/detail/save-to-notion-smart-clip/gmelegphcncnddlaeogfhododhbcbmhp)
[![License: GPLv3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)

一個智能的 Chrome 擴展，精準將網頁內容保存至 Notion。具備強大的智能內容提取功能，結合 Readability 與獨家演算法，為絕大多數網頁提供純淨的正文與圖片保存體驗；同時針對結構複雜的網站（如 BBC、明報、HK01、Yahoo 香港新聞等，持續擴展中）提供深度優化支持，並可持久保存遷移的多色標註功能。

## 目錄

[🚀 快速開始](#-快速開始) | [🎬 功能展示](#-功能展示) | [✨ 核心功能](#-核心功能) | [📖 使用指南](#-使用指南) | [🛠️ 技術架構](#-技術架構) | [🔧 開發說明](#-開發說明) | [🤝 貢獻](#-貢獻)

### 📦 最新更新

查看最新功能和改進：[所有版本發布說明](https://github.com/cowcfj/save-to-notion/releases)

> 📖 **[完整使用指南](USER_GUIDE.md)** | 包含詳細操作說明、FAQ 和故障排除

---

## 🚀 快速開始

### 1. 安裝擴展

**方法一：Chrome 商店安裝（推薦）**

- 訪問 [Chrome Web Store - Save to Notion](https://chromewebstore.google.com/detail/save-to-notion-smart-clip/gmelegphcncnddlaeogfhododhbcbmhp) 🔗
- 點擊「加到 Chrome」即可安裝

**方法二：開發者模式安裝**

1. 從 [Releases](https://github.com/cowcfj/save-to-notion/releases) 下載最新版本
2. 打開 `chrome://extensions/`，開啟「開發者模式」
3. 點擊「載入未封裝項目」，選擇下載的資料夾

### 2. 連接 Notion 帳號 (提供兩種方式)

> 💡 **首次安裝**會自動開啟引導頁，依序協助你完成 Notion 授權、選擇預設儲存資料庫；中途任何一步都可以跳過。已熟悉設定流程的用戶也能直接照下方手動步驟操作。

**👉 方式 A：快捷授權 (推薦，支援 OAuth 一鍵登入)**

> ⚠️ **注意**：此一鍵登入功能僅支援官方發布的版本（包含 Chrome 商店與 GitHub Releases 載點）。若您使用的是自行編譯的 Fork 或二次開發版本，請使用下方的「方式 B」，或查閱文末的「自訂 Notion OAuth」開發說明。

1. 點擊擴展圖標 → `⚙️ 設定` → 點擊「**🔌 連接到 Notion**」
2. 在跳轉的 Notion 官方頁面完成授權並選擇工作區
3. 回到擴展的設定介面，選擇目標資料庫（Data Source），點擊「保存設置」

**👉 方式 B：手動輸入 Integration Token (傳統方式)**

1. 訪問 [Notion Integrations](https://www.notion.so/my-integrations) 頁面創建 Integration，並複製 Internal Integration Token
2. 點擊擴展圖標 → `⚙️ 設定`，將 Token 貼入輸入框並保存
3. **重要**：在 Notion 目標資料庫頁面右上角 `...` 中，將該 Integration 加入 Connections 中

> 📖 **詳細配置步驟與問題排查請參考** → [完整使用指南](USER_GUIDE.md#-快速開始-只需-2-分鐘)

---

## 🎬 功能展示

> 💡 **點擊圖片可查看大圖**

<div align="center">

### 一鍵保存網頁到 Notion

<a href="https://raw.githubusercontent.com/cowcfj/save-to-notion/main/promo-images/image1-main-feature1280.jpg" target="_blank">
  <img src="https://raw.githubusercontent.com/cowcfj/save-to-notion/main/promo-images/image1-main-feature1280.jpg" alt="核心功能展示" width="600">
</a>

### 隨時標記重要內容

<a href="https://raw.githubusercontent.com/cowcfj/save-to-notion/main/promo-images/image2-highlight-feature1280.jpg" target="_blank">
  <img src="https://raw.githubusercontent.com/cowcfj/save-to-notion/main/promo-images/image2-highlight-feature1280.jpg" alt="文本標註功能" width="600">
</a>

### 完美整合 Notion

<a href="https://raw.githubusercontent.com/cowcfj/save-to-notion/main/promo-images/image3-notion-integration1280.jpg" target="_blank">
  <img src="https://raw.githubusercontent.com/cowcfj/save-to-notion/main/promo-images/image3-notion-integration1280.jpg" alt="Notion 整合展示" width="600">
</a>

### 簡單設置，立即使用

<a href="https://raw.githubusercontent.com/cowcfj/save-to-notion/main/promo-images/image4-easy-setup1280.jpg" target="_blank">
  <img src="https://raw.githubusercontent.com/cowcfj/save-to-notion/main/promo-images/image4-easy-setup1280.jpg" alt="設置界面" width="600">
</a>

### 智能網站圖標選擇

<a href="https://raw.githubusercontent.com/cowcfj/save-to-notion/main/promo-images/image5-smart-icon1280.jpg" target="_blank">
  <img src="https://raw.githubusercontent.com/cowcfj/save-to-notion/main/promo-images/image5-smart-icon1280.jpg" alt="智能圖標" width="600">
</a>

</div>

---

## ✨ 核心功能

### 🎨 新一代標註系統

- **CSS Highlight API**：使用瀏覽器原生功能，零 DOM 修改，完美跨元素支持
- **多顏色標註**：4 種顏色（🟡黃、🟢綠、🔵藍、🔴紅），適應不同使用場景
- **自定義樣式**：支持背景顏色、文字顏色、底線三種模式，適應暗色模式與個人偏好
- **同步Notion**：標記變更同步到 Notion 頁面
- **雙重刪除**：雙擊刪除或 Ctrl/Cmd + 點擊快速刪除

### 📄 智能內容提取

- **Next.js原生支持**：深度解析 **Next.js (App Router/Pages Router)** 網站數據，精準還原高品質內容
- **深度優化**：針對 **BBC、HK01、明報、Yahoo HK** 等複雜網站特別優化，提供網域專屬清洗規則支援完整、乾淨的內容保存
- **Mozilla Readability**：智能提取文章主要內容，支持多種 CMS 系統
- **DOMPurify 安全消毒**：集中清洗 HTML 與 SVG，移除不安全標籤、屬性與協定，降低 XSS 風險
- **自動過濾**：自動過濾廣告和無關內容
- **完整保存**：支持超長文章（8000+ 字），自動分批處理

### 🖼️ 圖片和圖標支持

- **網站 Icon**：自動提取網站 favicon/logo 顯示在 Notion 頁面標題旁
- **封面圖識別**：自動識別文章封面圖（支持 20+ 種選擇器）
- **智能過濾**：自動排除作者頭像和無關圖片
- **格式支持**：懶加載、響應式、代理 URL 自動處理

### 🎨 模板自定義

- **標題模板**：支持變量（`{title}`、`{date}`、`{domain}` 等）
- **內容選項**：可添加時間戳和來源信息
- **預覽功能**：即時查看模板效果

### ⚙️ 便捷設置與安全穩定

- **OAuth 認證**：支援新版 Notion OAuth 安全授權，內建 Token 自動刷新與過期防護機制
- **儲存與備份**：內建增強的存儲管理，支援擴展配置的自動備份與還原功能；支援本地標注備份與還原

---

---

## 📖 使用指南

**📚 [完整使用指南 (USER_GUIDE.md)](USER_GUIDE.md)**

包含詳細的操作步驟、常見問題與故障排除、以及實用的達人技巧。推薦所有用戶閱讀！

**快速連結:**

- [🚀 快速開始](USER_GUIDE.md#-快速開始-只需-2-分鐘) - 安裝和配置步驟
- [🎯 核心功能與使用情境](USER_GUIDE.md#-核心功能與使用情境) - 功能詳細說明與情境展示
- [💡 達人技巧](USER_GUIDE.md#-達人技巧-pro-tips) - 工作流優化建議
- [❓ 常見問題與故障排除](USER_GUIDE.md#-常見問題與故障排除) - 疑難排解與常見問題解答

---

### 保存網頁

1. 瀏覽到想保存的網頁，點擊擴展圖標
2. 點擊「**保存頁面**」，等待完成（擴展圖標會顯示綠色 "✓"）
3. 點擊「**在 Notion 中打開**」可直接打開保存的頁面

### 文本標註

1. 點擊「**開始標註**」啟用標註模式
2. 選擇標註顏色（🟡黃色、🟢綠色、🔵藍色、🔴紅色）
3. 選中文字自動創建標註（支持跨段落選擇）
4. 點擊「同步」將標記保存到 Notion
5. **刪除標註**：
   - 雙擊標記文本後確認刪除
   - 或按住 Ctrl/Cmd + 點擊快速刪除

### 自定義模板

在「**設定**」頁面配置標題模板（如 `[{domain}] {title}`）和內容選項，點擊「預覽效果」查看結果

---

## 🛠 技術架構

### 核心技術

擴充功能採用 [Manifest V3](manifest.json)。專案根目錄的 [package.json](package.json) 設定了 `"type": "module"`，原始碼以 ES Modules（ESM）組織。Rollup 依 Chrome 載入各模組的方式，分別產生 ES 模組或可獨立執行的腳本（IIFE）。

標註功能使用 Range API 記錄及還原文字位置。儲存網頁時，URL 正規化會移除 `utm_source`、`utm_medium`、`utm_campaign`、`gclid`、`fbclid` 等已知追蹤參數。

### 系統架構圖

```mermaid
flowchart LR
    src["JavaScript 原始碼 · ESM"] --> build["Rollup"]
    build --> bg["Background Service Worker"]
    build --> pages["擴充功能頁面"]
    build --> content["Content Script + Highlighter"]
    build --> pre["Preloader"]
    build --> migration["Migration Executor"]
    bg -. 按需注入 .-> content
```

### 模組與打包邊界

| 模組               | 輸出格式                       | 職責                                              |
| ------------------ | ------------------------------ | ------------------------------------------------- |
| Background         | 獨立 ES 模組                   | 處理訊息、Notion API 請求、儲存與腳本注入         |
| 擴充功能頁面       | ES 模組，頁面之間可共用 chunks | 提供 Popup、Options、Sidepanel 等介面             |
| Content Script     | 單檔 IIFE                      | 提取及轉換網頁內容，載入 Highlighter 提供標註功能 |
| Preloader          | 單檔 IIFE                      | 監聽快捷鍵並預先快取文章節點                      |
| Migration Executor | 單檔 IIFE                      | 執行舊版資料遷移                                  |

### 智能注入策略

Chrome 依 `manifest.json` 在符合條件的 HTTP 和 HTTPS 網頁載入 `dist/preloader.js`。需要擷取內容或啟用標註時，Background 才按需注入 `dist/content.bundle.js`。Highlighter 已包含在這個檔案內。

### 項目結構

```
save-to-notion/
├── .github/               # CI 與 workflow（ci.yml、release-please.yml）
├── manifest.json          # 擴展配置與權限（Manifest V3）
├── rollup/                # all.config.mjs 整合 background、pages、content、preloader、migration
├── dist/                  # 打包產物
│   ├── preloader.js              # 輕量預載腳本
│   ├── content.bundle.js         # 內容擷取與 Highlighter
│   ├── migration-executor.js     # Migration 執行入口
│   ├── scripts/background.js     # Background service worker bundle
│   └── pages/                    # 擴充功能頁面入口及共用模組
│       ├── shared/               # 頁面共用的 chunks
│       ├── popup.js
│       ├── options.js
│       ├── sidepanel.js
│       ├── onboarding.js
│       ├── update-notification.js
│       └── auth.js
├── pages/                 # 擴充功能頁面
│   ├── auth/              # 帳號登入回呼頁面
│   ├── popup/             # 彈出窗口 UI（處理 API 調用與 DOM 更新）
│   ├── sidepanel/         # 側邊欄 UI（常駐顯示保存狀態、支援快速操作與頁面同步）
│   ├── options/           # 設置頁面 UI（模塊化設置邏輯：Auth, DataSource, Storage 等）
│   ├── onboarding/        # 首次安裝引導頁
│   └── update-notification/  # 更新通知頁面與邏輯
├── scripts/               # 核心腳本與子模組
│   ├── background.js      # 處理擴展邏輯、API 調用、模板處理與更新通知
│   ├── background/        # 模塊化背景服務
│   │   ├── services/      # 服務層 (Notion, Storage, Injection, Tab, PageContent)
│   │   ├── handlers/      # 業務處理器 (Save, Highlight, Migration)
│   │   └── utils/         # 背景工具 (BlockBuilder)
│   ├── content/           # 模塊化內容提取系統 (產出: dist/content.bundle.js)
│   │   ├── index.js       # 入口文件
│   │   ├── extractors/    # 提取層 (ContentExtractor, ReadabilityAdapter, ImageCollector 等)
│   │   ├── converters/    # 轉換層 (ConverterFactory, DomConverter)
│   │   └── sanitizers/    # 清理擷取的 HTML
│   ├── config/            # 跨模組共享配置 (shared constants, DOM selectors, runtime actions, storage keys)
│   ├── highlighter/       # 基於 CSS Highlight API 的標註引擎，與內容擷取一起打包
│   │   ├── core/          # 核心模組 (Range, HighlightManager, HighlightStorage 等)
│   │   ├── ui/            # Content UI (Floating Rail, legacy Toolbar fallback, components, styles)
│   │   └── utils/         # 工具模組 (color, dom, textSearch 等)
│   ├── performance/       # 性能優化模組
│   └── utils/             # 工具模組 (Logger, securityUtils, ErrorHandler, imageUtils)
├── icons/                 # 圖標
├── promo-images/          # 宣傳圖片（Chrome Web Store）
├── tests/                 # 單元、整合、契約及端到端測試
├── README.md              # 用戶說明
└── CHANGELOG.md           # 版本變更記錄
```

---

## 🔧 開發說明

### 項目設置

```bash
git clone https://github.com/cowcfj/save-to-notion.git
cd save-to-notion
npm install
npm run package:local-unpacked
```

正式 CI 驗證環境為 Node.js 26.x 和 npm 11.8.0。`engines.node` 描述依賴相容範圍，不代表每個版本都有 CI 驗證。

`npm install` 會透過 `postinstall` 準備 `scripts/config/env/build.js` 並執行 `npm run build`。打包指令會把 `dist/` 和擴充功能所需的其他檔案複製到 `.tmp/extension-unpacked/`。

開啟 `chrome://extensions/`，啟用「開發人員模式」，點選「載入未封裝項目」，選取 **`.tmp/extension-unpacked/`**。請勿直接載入專案根目錄，以免將開發依賴和測試產物一併載入。

若要固定本地擴充功能 ID，可在打包前將開發用公鑰放到 `$HOME/.config/notion-chrome/dev-extension-public-key.txt`。

### 開發模式

**持續開發**

1. 在第一個終端執行 `npm run dev`，讓 Rollup 監看原始碼並更新 `dist/`。
2. 每次修改後，等建置完成，在另一個終端執行 `npm run package:local-unpacked`，更新 Chrome 載入的副本。
3. 在 `chrome://extensions/` 重新載入擴充功能。若變更涉及網頁注入腳本，也請重新整理測試網頁。

**一次性建置與打包**

執行 `npm run ext` 即可依序完成生產建置和本地打包。完成後，依上方步驟重新載入擴充功能。

### 構建流程

[Rollup 建置入口](rollup/all.config.mjs) 整合五組設定。以下指令只更新建置產物，若要在 Chrome 測試，請再執行 `npm run package:local-unpacked`。

| 指令                         | 用途                                                          |
| ---------------------------- | ------------------------------------------------------------- |
| `npm run build`              | 執行一次開發建置                                              |
| `npm run build:watch`        | 持續監看檔案變更，與 `npm run dev` 相同                       |
| `npm run build:prod`         | 使用 Terser 壓縮生產版本                                      |
| `npm run build:prod:analyze` | 執行生產建置，並在 `.tmp/bundle-analysis/` 產生 HTML 分析報告 |

### 測試架構

日常開發、完整測試與正式覆蓋率使用單一 Vitest runner，並由 V8 收集 coverage。Playwright 則在 Chromium 中驗證擴充功能。

```mermaid
flowchart LR
    tests["測試"] --> vitest["Vitest"]
    vitest --> v8["V8 Coverage"]
    tests --> pw["Playwright"]
    vitest --> correctness["單元、整合與 PR 相關測試"]
    v8 --> merged["CI 合併兩個分片並檢查覆蓋率門檻"]
    merged -->|單次上傳 LCOV| codecov["Codecov"]
    pw --> browser["Chromium 端到端測試"]
```

### 測試與品質檢查指令

| 指令                    | 用途                                                                       |
| ----------------------- | -------------------------------------------------------------------------- |
| `npm test`              | 執行 Vitest 完整測試套件                                                   |
| `npm run test:quick`    | 依本地變更選取相關 Vitest 測試                                             |
| `npm run test:coverage` | 以 Vitest V8 provider 產生正式覆蓋率並套用全域與核心目錄 per-glob 門檻     |
| `npm run test:e2e`      | 先執行生產建置，再用 [Playwright](playwright.config.js) 執行 Chromium 測試 |
| `npm run lint`          | 執行 ESLint 檢查                                                           |

PR 需要跑測試時，[CI 工作流程](.github/workflows/ci.yml) 會依變更平行執行 Vitest 測試與生產建置檢查。[Coverage Gate](.github/workflows/coverage-gate.yml) 透過 `npm run test:coverage:shard` 分片平行收集 V8 覆蓋率，再以 `npm run test:coverage:merge` 合併並套用與本地 `npm run test:coverage` 相同的全域（80% / 70%）與核心目錄 per-glob（85% / 75%）門檻。驗證通過後，CI 會將 `coverage/native-esm/lcov.info` 上傳至 Codecov。

分片設定、Release Please 設定與流程、PR title 流程及發布檢查工具的變更也會觸發契約測試與完整覆蓋率。只有同一 repo 的 `github-actions[bot]` 從指定 Release Please 分支送往 `main`、且恰好只修改五份[版本檔](tools/check-release-pr.mjs)時，才適用發布豁免。PR 標題仍須合規；資料不全或混入其他變更時依一般 PR 分類。

自動發布先由 Release Please 建立草稿，不預建 tag。工作流程會驗證草稿實際指向的 `main` 提交已通過 CI 與 Coverage Gate，從該提交建置、檢查並上傳 ZIP，再核對草稿 ID、SHA 和 ZIP digest 才公開。若發布中斷，請先查閱[復原步驟](tools/README.md#release-recovery)。手動補發只為既有正式 Release 補上缺少的 ZIP，不公開草稿或覆寫資產。分支保護與合併偏好由 GitHub 設定管理，CI 不再寫入。

### 🔌 自訂 Notion OAuth (適用於二次開發)

開源版與官方生產版的建置環境已完全分離。為避免依賴無法公開的官方後端代理，開源版預設會隱藏 OAuth 按鈕（僅顯示傳統的「手動填寫 Integration Token」）。

如果您希望在自己開發的版本中啟用 Notion OAuth 一鍵登入，請按照以下步驟設定：

1. **部署自己的 OAuth 代理伺服器**：
   - 您需要實作一個後端服務（如 Cloudflare Worker）來安全保管您的 `client_secret`，並代理 Notion 的 `/v1/oauth/token` 與 `/v1/oauth/refresh` 請求。
   - **安全建議**：為了防止他人濫用您的代理伺服器，請自行生成一組專屬的金鑰（API Key），並在您的後端服務中檢查請求標頭 `X-Extension-Key` 是否與該金鑰相符。
   - <details>
       <summary>💡 查看 Cloudflare Worker 代理伺服器範例</summary>

     我們準備了一份可以直接複製使用的 [Cloudflare Worker 代理程式碼範例](examples/cloudflare-worker-oauth.js)，其中已包含 CORS 處理與基本的安全性防護，可大幅節省您的建置時間。
     </details>

2. **申請 Notion Public Integration**：
   - 在 Notion Integrations 頁面建立一組 Public API，取得 `client_id`。
3. **配置本地環境變數**：
   - 首次執行 `npm install` 後，專案會自動將模板複製為 `scripts/config/env/build.js`。
   - 開啟 `scripts/config/env/build.js`，將尾段的 `BUILD_ENV` 區塊修改為您的專屬配置：
     ```javascript
     export const BUILD_ENV = Object.freeze({
       ENABLE_OAUTH: true, // 👈 將此設為 true 以在設定頁顯示 OAuth 按鈕
       ENABLE_ACCOUNT: true, // 👈 將此設為 true 以在設定頁顯示帳號登入按鈕
       OAUTH_SERVER_URL: 'https://your-oauth-proxy-url.com', // 👈 填寫您的後端代理伺服器網址
       OAUTH_CLIENT_ID: 'your-notion-client-id', // 👈 填寫您的 Notion Client ID
       EXTENSION_API_KEY: 'your-custom-header-key', // 👈 步驟 1 自訂的防濫用過濾值，會以 `X-Extension-Key` Header 送出。注意它隨擴充功能公開打包、非真正 secret，僅用於擋廉價濫用。
     });
     ```
4. **重新打包並載入**：存檔後，依照[開發模式](#開發模式)的步驟更新本地套件並重新載入擴充功能，即可在設定頁中看到生效的 OAuth 登入選項。

---

## 🤝 貢獻

歡迎提交 [Issue](https://github.com/cowcfj/save-to-notion/issues) 和 [Pull Request](https://github.com/cowcfj/save-to-notion/pulls) 來改進這個項目！

## 🔒 隱私政策

請查看我們的 [隱私政策](https://cowcfj.github.io/save-to-notion/privacy.html) 了解更多資訊。

## 📄 許可證

[GPLv3 License](./LICENSE)

本專案採用 GPLv3 授權。如果您需要將其整合至閉源商業產品，請與我聯繫取得商業授權（Dual Licensing）。

## 🙏 致謝 / Acknowledgements

This extension relies on the following open-source projects:

- **[@mozilla/readability](https://github.com/mozilla/readability)**
  Used for extracting main content from web pages.
  Licensed under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).
  Copyright (c) 2010 Arc90 Inc.

- **[DOMPurify](https://github.com/cure53/DOMPurify)**
  Used for HTML and SVG sanitization to help prevent XSS in content extraction and highlighter UI paths.
  Licensed under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) or [Mozilla Public License 2.0](https://www.mozilla.org/en-US/MPL/2.0/).
