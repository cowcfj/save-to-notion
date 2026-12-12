# Design System: Save to Notion - Smart Clipper

> 本文件參考 [Google Stitch DESIGN.md format](https://stitch.withgoogle.com/docs/design-md/overview/) 與 [DESIGN.md spec](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md) 的內容模型，定義 Chrome extension UI 的設計語言。
> AI agents 在生成或修改任何 UI component 前，應先閱讀本文件。

### Sources & Scope

- **共用數值：** [`styles/ui-tokens.css`](styles/ui-tokens.css) 是共用 color、spacing、radius 與 focus tokens 的 canonical source；本文說明其語意與適用範圍。Page-level aliases MUST 對齊對應 token。
- **Shadow DOM：** [`styles/ui-token-constants.js`](styles/ui-token-constants.js) 提供既有 JS 消費端；與 CSS 重疊的 tokens MUST 對齊，隔離方式與已知差異見第 6、7 章。Highlight palette 仍以 [`scripts/highlighter/utils/color.js`](scripts/highlighter/utils/color.js) 為準。
- **元件規格：** Typography、motion 與未共用的元件細節，按本文指引與下方實作引用核對；既有例外 MUST 保留其 scope 與理由，不以近似色或相同按鈕名稱推定應合併。
- **結構化輸出：** 本文件維持 prose 與實作引用。若工具需要 YAML tokens，輸出 MUST 由 canonical source 產生或驗證，MUST NOT 另建一套人工維護的數值。

---

## 1. Visual Theme & Atmosphere

Save to Notion 是一個**專注、實用的 productivity tool**。使用者通常正在閱讀網頁，並希望在兩秒內完成 clipping，因此所有視覺決策都應優先服務速度、清晰度與低干擾。

整體美學是 **clean system-native**：不使用 gradients、裝飾性 shadows 或 illustrative backgrounds。Palette 參考 macOS/iOS 與現代 web design systems（Notion、Linear、GitHub）：neutral whites、清楚的 blue interactive intent，以及克制且穩定的 spacing。

整體氣質應是**平靜、可信、精準**。UI 應像 browser 的自然延伸，而不是搶眼的第三方 widget。

### Interaction Model

本 extension 的主要使用場景是桌面 Chrome 與滑鼠/觸控板操作。設計基準是 **desktop pointer-first**：使用者正在閱讀網頁、快速 clipping 或管理標註，因此 hover、compact controls 與低視覺噪音是刻意取捨。

Baseline accessibility 仍然是必要邊界：interactive elements 必須保留可見 focus state、icon-only controls 必須有語意 label，狀態訊息應可被 assistive technology 讀取。但這不代表主流程改為 touch-first 或 keyboard-first；不應為了 keyboard-only 管理大量標註而重排 highlight card actions，或讓 destructive controls 常駐顯示。

**Key Characteristics:**
- 使用 system fonts，融入 OS context。
- Spacing 寬鬆但緊湊，每個 pixel 都應有用途。
- Interactive elements 必須清楚，主要流程保持單一 primary action 與明確 hover feedback。
- Dark mode 支援為**部分覆蓋**：Popup（[`pages/popup/popup.css`](pages/popup/popup.css)）與 Highlighter floating rail（[`scripts/highlighter/ui/styles/floatingRailStyles.js`](scripts/highlighter/ui/styles/floatingRailStyles.js)）已套用 `@media (prefers-color-scheme: dark)` 並使用 `--theme-surface-*` / `--theme-border-*` / `--theme-icon-muted-*` 雙態 token；Sidepanel 與 Options 仍為 light-only。新增需要 dark-aware 表面的元件時 **MUST** 沿用第 2 章 Theme Surfaces 的雙態 token，**MUST NOT** 寫死獨立的 dark hex。

---

## 2. Color Palette & Roles

### Primary Interactive
- **Azure Blue** (`#2563eb`) 是 canonical primary color。用於 primary CTA buttons、active navigation states、input focus rings 與 focus-visible outlines。這是 Tailwind blue-600，具備高對比、現代 web design system 的可讀性與良好 accessibility profile。
- **Azure Blue Hover** (`#1d4ed8`) 用於 hover / pressed states。

### Surfaces & Backgrounds
- **Pure White** (`#ffffff`) 是 popup、sidepanel 與 cards 的 default surface。
- **Cool Page Background** (`#f8fafc`) 是 Options page 的 full-page background（Tailwind slate-50）。
- **Subtle Surface** (`#f1f5f9`) 用於 interactive rows 與 secondary inputs 的 hover backgrounds（Tailwind slate-100）。

### Text Hierarchy
- **Text Primary** (`#1e293b`) 用於 headlines、labels 與 main content（Tailwind slate-800）。
- **Text Secondary** (`#64748b`) 用於 supporting information、descriptions 與 placeholder text（Tailwind slate-500）。
- **Text Muted** (`#94a3b8`) 用於 disabled states 與 tertiary metadata（Tailwind slate-400）。

### Borders & Dividers
- **Border Default** (`#e2e8f0`) 用於 card edges、input strokes 與 section dividers（Tailwind slate-200）。
- **Border Subtle** (`#f1f5f9`) 用於非常輕的 separation，例如 card 內部 sections。

### Status Colors
- **Success Green** (`#10b981`) 用於 saved confirmation 與 positive indicators。
- **Warning Amber** (`#f59e0b`) 用於 pending sync badge 與 unsynced state。
- **Danger Red** (`#ef4444`) 用於 destructive actions 與 error states。
- **Danger Hover** (`#dc2626`) 用於 danger buttons 的 hover state。

### Supplementary Status
- **Warning Strong** (`#eab308`，`--color-warning-strong`) 用於需要更強對比的 warning text/icon，例如 sync-pending heading。
- **Danger Light** (`#fca5a5`，`--color-danger-light`) 用於 danger 元素的 muted 變體（淡化 destructive metadata、停用態警示）。
- **Disabled** (`#94a3b8`，`--color-disabled`) 用於 disabled 控件的 background fill，與 Tailwind slate-400 對齊。

### Action Colors

Action 色獨立於 Primary Interactive，用於 Popup、Onboarding 與 Floating Rail 的 save / manage hierarchy。語意載體在 token 名而非色值，**MUST NOT** 與 Primary Interactive 互換。

- **Action Save** (`#0a84ff`，`--color-action-save`) 是 Save 流程的 CTA 色（macOS system blue family）。Hover (`#0070e5`，`--color-action-save-hover`)。
- **Action Manage** (`#8b5cf6`，`--color-action-manage`) 是 Manage 流程的 CTA 色（violet，與 save 形成語意對比）。Hover (`#7c3aed`，`--color-action-manage-hover`)。
- **Icon On Accent** (`#ffffff`，`--color-icon-on-accent`) 用於放在 action 色背景上的 icon / glyph，確保對比。

### Brand Colors

Extension 自身品牌色，目前主要用於 onboarding 與 about author 區的視覺重點。**不應**用於 destructive 或 status indication，避免與 Status Colors 衝突。

- **Brand** (`#f47565`，`--color-brand`) — 暖珊瑚色，extension 品牌主色。
- **Brand Hover** (`#e66651`，`--color-brand-hover`)。

### Theme Surfaces (dual-mode)

Theme surface tokens 是 dark-mode-aware 的雙態 token 對組，用於 frosted-glass、半透明 overlay 與需要在 light/dark 兩種 OS scheme 下自動切換的元件背景。配合 `@media (prefers-color-scheme: dark)` 使用。

| Token | Light value | Dark value |
| --- | --- | --- |
| Theme Surface | `rgba(244, 244, 247, 0.82)`（`--theme-surface-light`） | `rgba(22, 24, 30, 0.78)`（`--theme-surface-dark`） |
| Theme Border | `rgba(0, 0, 0, 0.06)`（`--theme-border-light`） | `rgba(255, 255, 255, 0.1)`（`--theme-border-dark`） |
| Theme Icon Muted | `rgba(31, 33, 38, 0.78)`（`--theme-icon-muted-light`） | `rgba(240, 243, 247, 0.88)`（`--theme-icon-muted-dark`） |
| Control Surface | `#ffffff`（`--theme-control-surface-light`） | `#282c34`（`--theme-control-surface-dark`） |
| Control Hover | `#f1f5f9`（`--theme-control-hover-light`） | `#363d49`（`--theme-control-hover-dark`） |
| Control Outline | `#596579`（`--theme-control-outline-light`） | `#94a3b8`（`--theme-control-outline-dark`） |
| Popover Surface | `#ffffff`（`--theme-popover-surface-light`） | `#22262e`（`--theme-popover-surface-dark`） |

Control / Popover tokens 由 Floating Rail 與 Popup 消費。Popup body 使用不透明的 `--theme-page-surface-light` (`#ffffff`) / `--theme-page-surface-dark` (`#161820`)，文字使用 `--theme-page-text-light` (`#1e293b`) / `--theme-page-text-dark` (`#e8eaef`)，不以 floating surface 的 alpha 充當頁面底色。四種淡色內側的色點邊界皆使用 Light Control Outline，Dark 控制外框則使用 Dark Control Outline，以保留兩側的辨識度。

### Highlight Palette

Highlight colors 只用於 Highlighter feature，作為 Floating Rail 色盤與 Sidepanel 文字標註的背景或文字色。Canonical source 是 `scripts/highlighter/utils/color.js`，目前**只允許 4 色**。

| Name | Highlight bg (`COLORS`) | Text Mode color (`TEXT_COLORS`) |
| --- | --- | --- |
| Yellow | `#fff3cd` | `#d97706` (Amber 600) |
| Green | `#d4edda` | `#059669` (Emerald 600) |
| Blue | `#cce7ff` | `#2563eb` (Blue 600) |
| Red | `#f8d7da` | `#dc2626` (Red 600) |

---

## 3. Typography Rules

### Font Stack

```css
-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif,
'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol'
```

這個 stack 會在各平台渲染 system UI font（macOS 的 SF Pro、Windows 的 Segoe UI、Android / Chrome OS 的 Roboto）。除非明確批准，否則不得引入 custom web font，避免破壞 native tool aesthetic。

### Type Scale

| Role | Size | Weight | Usage |
| --- | --- | --- | --- |
| Page Title | 24px | 600 (Semi-bold) | Options page section headings |
| Section Heading | 18px | 600 | Popup title |
| Card Heading | 16px | 600 | Sidebar section title, card `h3` |
| Sub-heading | 15px | 600 | Card `h4` |
| Body | 14px | 400 | Labels、descriptions、general content |
| Small / Metadata | 13px | 400 | List item details、helper text |
| Caption | 12px | 400 | Tertiary info、footer links |
| Tag / Badge | 10-11px | 700 | Sync count badges |

### Letter Spacing

Popup action button labels 使用 `text-transform: uppercase` 與 `letter-spacing: 0.5px`。其他 context 預設使用 sentence case，不調整 letter spacing。

---

## 4. Component Stylings

### Implementation References

閱讀元件規格時，MUST 同時核對對應實作的 default、hover、focus-visible、disabled 與適用的 loading / error states。

| Surface | Canonical Implementation | 適用範圍 |
| --- | --- | --- |
| Shared primitives | [`styles/ui-primitives.css`](styles/ui-primitives.css) | `.btn-*`、`.card`、`.switch-*`、`.confirm-dialog` 與 spacing utilities |
| Popup / Onboarding | [`pages/popup/popup.css`](pages/popup/popup.css)、[`pages/onboarding/onboarding.css`](pages/onboarding/onboarding.css) | Save / Manage actions 與各頁局部樣式 |
| Options | [`pages/options/options.html`](pages/options/options.html)、[`pages/options/options.css`](pages/options/options.css)、[`pages/options/confirmDialog.js`](pages/options/confirmDialog.js) | 設定選項、原生輸入控制與 destructive confirmation |
| Sidepanel | [`pages/sidepanel/sidepanel.css`](pages/sidepanel/sidepanel.css) | Highlight cards、tabs、empty / loading states 與刪除動作 |
| Highlighter | [`floatingRailStyles.js`](scripts/highlighter/ui/styles/floatingRailStyles.js)、[`toastStyles.js`](scripts/highlighter/ui/styles/toastStyles.js)、[`FLOATING_RAIL_HIGHLIGHTER_DESIGN.md`](docs/specs/FLOATING_RAIL_HIGHLIGHTER_DESIGN.md) | 現行 Shadow DOM 內的 Floating Rail 與 Toast；Toolbar 已退役 |

### Buttons

**Primary Button**，共用 `.btn-primary`：
- Background: `--color-primary`，Hover: `--color-primary-hover`。
- Text: `--color-bg`，14px，weight 500。
- Shape: `--radius-md`，padding `--spacing-sm` / `--spacing-md`。
- Hover effect: background 變深；共用 primitive 不預設 hover lift。
- Disabled: background `--color-disabled`，`cursor: not-allowed`。

**Save / Manage Actions**，Popup 的 `#save-button` 與 `#manage-button.secondary-action`：
- Popup Save 使用 `--color-action-save-readable` (`#006cdb`) / `--color-action-save-readable-hover` (`#005bbd`)，Manage 使用 `--color-action-manage-readable` (`#7543d6`) / `--color-action-manage-hover`，開始標註使用 `--color-action-highlight-readable` (`#167a36`)。這些深色配對供小字白色 labels 使用；Rail / Onboarding 保留原 action tokens。
- Hover lift 與 shadow 由 `pages/popup/popup.css` 定義；這些 action variants MUST NOT 被通用 `.btn-primary` 或 `.btn-secondary` 配色覆蓋。
- Floating Rail 的 Save / Sync 與 Manage 分別使用對應的 `--rail-color-action-save`、`--rail-color-action-manage` bridge，對照第 6 章。

**Secondary Button**，例如 "Manage Highlights"、"Cancel"：
- Canonical default: background White，border `1px solid #e2e8f0`，text `#1e293b`。
- Canonical hover: background `#f1f5f9`。
- Popup 的 Manage action 使用上方 action variant；`secondary-action` class 名稱不代表它採用共用 `.btn-secondary` 的 neutral 配色。

**Danger Button**，例如 "Clear All" 等 destructive actions：
- Background: `#fee2e2`，Text: `#ef4444`。
- Hover: background 加深為 `#fecaca`。

**Icon Button**，例如 Sidepanel header action icons：
- Transparent background，36x36px hit target，`border-radius: 8px`。
- Hover: `#f5f5f5` background，primary blue text。
- Disabled: `opacity: 0.4`。

**Focus Accessibility**，適用所有 interactive elements：
- `outline: 2px solid #2563eb; outline-offset: 2px`。
- Outer glow: `box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.2)`。
- Danger buttons 使用 red glow: `rgba(239, 68, 68, 0.2)`。
- Options sidebar nav item 目前使用 inset focus treatment，這是因應 sidebar active background 的局部差異。
- Popup 使用 `--color-action-save` outline 與 `--focus-ring-action-save` glow，沿用其 page-scoped action hierarchy。

### Cards & Containers

- White background，1px border `#e2e8f0`，`border-radius: 12px`，padding `24px`。
- Resting shadow: `0 1px 3px rgba(0,0,0,0.05)`。
- Hover: lift 到 `translateY(-2px)`，shadow `0 4px 6px -1px rgba(0,0,0,0.1)`。
- 共用 `.card` 在 `prefers-reduced-motion: reduce` 下停用 transition 與 hover 位移。

### Elevation & Depth

主要層次由 whitespace、surface tint 與 border 建立。Shadow 用於區分可操作的 card、hover feedback、dialog 或浮於網頁上的 Highlighter；MUST NOT 為靜態內容加入裝飾性 glow 或多層重陰影。元件的精確 shadow 依上方實作引用核對，Shadow DOM 的既有 shadow 值由 `UI_TOKENS.shadow` 提供。

Frosted-glass treatment 限於已採用的浮動表面；MUST 沿用第 2 章 Theme Surfaces 與各元件的 light / dark 實作。Token 名稱中的 light / dark 僅表示值的分組，不會自動啟用 theme switching，也不代表所有頁面已支援 dark mode。

### Glass Surface Legibility

本節是設計與驗收要求，不代表現有元件的所有狀態已達標。

- **跨背景辨識：** Floating Rail、色盤與 tooltip MUST 在淺色、深色、彩色 / 圖片及密集文字背景上維持清楚的輪廓與前後層級。半透明表面 MUST 配合穩定的邊框、前景或局部底色；MUST NOT 只靠 blur、白色內框或提高透明色的比例辨識控制。
- **材質與狀態：** 一般表面、浮出的色盤及訊息提示 SHOULD 透過 surface、border 與克制的 shadow 區分層級；狀態色仍服務 Save、Manage、選色與錯誤語意，MUST NOT 為玻璃效果改成全白操作色或新增背景漸層。
- **實際對比：** 一般文字以合成後背景達到至少 `4.5:1` 為驗收目標；辨識控制或狀態所必要的圖形線索以相鄰顏色至少 `3:1` 為目標。MUST 檢查實際依賴的線索，不能以原始 token、加粗字體、text-shadow 或單一白底計算宣稱跨背景符合要求。
- **視覺驗收：** 修改浮動表面時 MUST 比較相同 viewport、尺寸、選色、狀態及背景下的前後畫面，涵蓋 Light / Dark。初步可使用重用 production DOM / CSS 的預覽；交付前 MUST 在載入 extension 的 Chrome 驗證。截圖、計算與功能測試各自提供不同證據，不能互相替代。

### Shapes

通用形狀沿用 `--radius-sm`、`--radius-md`、`--radius-lg`：小型元素、buttons / inputs、cards / dialogs 分別採用對應尺度。Switch track、knob 與圓形狀態圖示保留其幾何需求；MUST NOT 為了統一圓角而把矩形控制全部改成 pill。精確尺寸與例外以各元件規格為準。

### Highlight Cards

- Sidepanel highlight cards 使用 white background、1px border、`border-radius: 8px`、padding `12px`。
- 左側 color indicator bar 使用 4px width，顏色必須對應 4 種 highlight colors。
- Delete button 只在 card hover / focus-within 時顯示（`opacity: 0 -> 1`）。這是 intentional hover-reveal 設計，用來降低 repeated list 內 destructive action 的視覺噪音；不得改成常駐顯示。
- Hover 時 border 稍微加深，並出現 soft shadow。

### Confirm Dialog

Options page destructive confirmations use the native `<dialog>` primitive via `pages/options/confirmDialog.js`.

- **Container:** `.confirm-dialog` uses `--radius-lg` (`12px`), `--spacing-lg` (`24px`), `--color-bg` (`#ffffff`), `--color-text` (`#1e293b`), and a restrained shadow.
- **Message body:** `.confirm-dialog-message` uses 14px muted body text and `white-space: pre-line` so existing confirmation copy with `\n` keeps readable paragraphs.
- **Actions:** confirmation buttons reuse `.btn-primary` or `.btn-danger`; cancel uses `.btn-secondary`.
- **Irreversibility:** Destructive or irreversible actions MUST pass `danger: true`.

### Forms & Inputs

- 1px border `#e2e8f0`，`border-radius: 8px`，padding `10px`，font-size `14px`。
- Focus: border 變為 `#2563eb`，outer glow `box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1)`。
- Checkboxes: 16x16px，必須搭配 label，cursor pointer。

### Toggle Switch（滑動開關）

用於二元開關或互斥多選一設定項（radio-as-switch）。

- **二元開關範式:** 採 `<input type="checkbox" role="switch">` + CSS 範式（無障礙與測試由原生 checkbox 免費取得，`role="switch"` 提供精確語意）。首次落地於設定頁 OAuth 連接（`#oauth-connection-toggle`）。
- **互斥開關範式 (radio-as-switch):** 採 `<input type="radio" class="switch-input">`。適用於多個目標中只能啟用其中一個的互斥開關（如保存目標列表中的 Active Profile 切換）。在 `role="radio"` 的 row 容器中包裹 `<label class="switch-wrapper">`、`<input type="radio">` 與 `.switch-track` 裝飾，提供原生 radio 的互斥性與鍵盤無障礙。

- **軌道（track）:** 寬 44px、高 24px、`border-radius: 999px`
  - OFF / 未選中: `background: var(--color-disabled)`
  - ON / 已選中: `background: var(--color-success)`（#10b981）
- **滑塊（knob）:** 18px 圓、`background: var(--color-bg)`、滑動 transition
- **focus-visible:** `box-shadow: 0 0 0 3px var(--focus-ring-primary)`
- **disabled:** 降透明度 + loading 脈動（連接中態）
- **prefers-reduced-motion:** 移除 transition / 動畫

CSS 範式與結構通用於這兩種輸入類型，定義於 `styles/ui-primitives.css`（`.switch-*`），設計為可低成本複製到其他 checkbox 或 radio 設定項。

### Segmented Radio and Dot Rail Radio

Options page value selections with 2-4 mutually exclusive values use native radio inputs with custom presentation.

- Segmented radio is used for short labels and non-ordered choices such as zoom, size, and highlight style.
- Dot rail radio is used when the options have a spatial/order relationship, such as Floating Rail position.
- Boolean enable/disable controls MUST continue to use Toggle Switch rather than segmented radio.
- Disabled dependent radio groups should remain visible but subdued when controlled by a switch.

### Status Messages / Toast Bars

| State | Background | Text | Border |
| --- | --- | --- | --- |
| Success | `#dcfce7` | `#166534` | `#bbf7d0` |
| Error | `#fee2e2` | `#991b1b` | `#fecaca` |
| Warning | `#fef3c7` | `#92400e` | `#fcd34d` |

### Navigation Tabs

- Sidepanel tabs 使用 2px bottom border 作為 active indicator，active color 為 Azure Blue (`#2563eb`)。
- Active tab: font-weight `600`，text `#333`。
- Inactive tab: text `#666`，hover background `#f5f5f5`。
- Tab font size: `12px`。

---

## 5. Layout Principles

### Popup

Popup 的 border-box 外寬為 `320px`（包含 `10px` padding，margin 為 0），採用 narrow vertical layout。開始標註 / 管理標註維持雙欄，Save / Open in Notion 為 full-width；主要元素間距為 `12px`。設計必須能由上到下快速掃描，不能出現 horizontal scrolling，也不得加入 sidebars。

保存目標保留原始名稱與 profile ID，單一 / 多個目標均自然換行（含無空白長字串），不以 tooltip 或 ellipsis 作唯一全文入口。選單目前項目以持續可見的 ✓ 加上 `aria-pressed` 表示；選單內保留 padding 讓 focus outline 可見。狀態沿用 `aria-live` output，成功 / 處理中 / 失敗的文字訊息配合 theme-aware semantic tone；沒有固定文案的錯誤及結構化成功訊息由呼叫端明確指定 tone。Legacy `#d63384` 轉為 error tone，其餘自訂 inline color 優先於 theme tone；結構化內容格式本身不代表成功。

### Side Panel

Side Panel 是 full-height panel，包含 sticky header 與 scrollable content area。Horizontal padding 使用 `--panel-padding` (`16px`)。Content 以 vertical card/list 組織，常用 gap 為 `12px`。Tab bar 位於 sticky header 下方。Empty 或 loading state 必須能自然呈現，使用 centered empty state（icon + caption）。

### Options Page

Options Page 使用 full-window sidebar layout。Left sidebar 以 border-box 固定 `240px`。小於 `900px` 的窄視窗改為頂部可換行 section navigation，導覽高度上限為可用高度的 `40%` 並可獨立上下捲動，保留主要內容空間；content 水平 padding 為 `16px`，垂直 padding 取 `24px` 與 `5vh` 的較小值。保留原七個分類與主要 content scroll container。Options 明確使用 `color-scheme: light`，OS Dark 下仍呈現 Light 配對。桌面 Content area 使用 `24px` top/bottom padding 與 `40px` horizontal padding，內容 max-width 為 `800px` 並置中。Sections 以 cards 組織，card 間距為 `24px`。

Options 的 segmented radios 以深色內框配白色間隔表達 focus，避免與 selected primary fill 混合；dot rail 使用獨立深色 outline。Disabled 相依群組保留全文，以虛線框與中性底色、底線表示最後選取項目，不降低整區 opacity。Locked feature 保留可讀說明與原生 disabled controls；雲端 warning / error 使用 canonical status background / text / border 配對。搜尋結果長名稱自然換行。

### Floating Rail

Floating Rail 是現行 highlighter content UI。它以 Shadow DOM 隔離樣式，預設貼於網頁右側、垂直置中；位置與尺寸由 `--rail-top`、`--rail-btn-size` 等局部變數配合使用者設定控制。Collapsed trigger 保持低干擾，展開後採直向 icon actions，色盤向左展開。

表面使用 Theme Surfaces 的 light / dark tokens 與 frosted-glass treatment。Save / Sync、Manage、目前標註顏色 MUST 維持各自語意；MUST NOT 套用下方 legacy Toolbar 的尺寸、位置或 cyan primary 規格。行為邊界以 [`FLOATING_RAIL_HIGHLIGHTER_DESIGN.md`](docs/specs/FLOATING_RAIL_HIGHLIGHTER_DESIGN.md) 為準。

**Highlight control：** 標註按鈕 MUST 同時表達目前選色與啟用狀態。未啟用時按鈕和中央色點仍須可辨識；黃色等淡色 MUST 具備不依賴該淡色的中性邊界或圖形線索。Active / inactive、hover / focus 不能只靠透明度或細微色差區分，並 MUST 與 `aria-pressed` 一致。四種 highlight palette 的原值保持其內容語意，MUST NOT 為了提高按鈕對比而改動網頁標註或 Notion 同步顏色。

- Inactive 使用不透明 Control Surface、Control Outline 與中央選色色點；hover 切換 Control Hover。
- Active 保留選色填色，色點內的深色勾形由 `aria-pressed="true"` 直接控制，不依賴動畫。Action buttons 的 focus 使用中性 2px outline。
- Palette 使用 Popover Surface、Control Outline；四色 swatches 保留 Brand selected border，內側深色 outline 補足非色彩選取線索。
- Palette 的最大寬度沿用可用側邊空間，窄視窗採換行排列，色票維持原尺寸，避免蓋住標註按鈕。長錯誤提示以透明通道銜接按鈕；滑鼠停留提示內時維持可見，供捲動閱讀。
- Error tooltip 使用既有 `status.errorBg` / `errorText` / `errorBorder`，避免一般文字對比不足。長提示 MUST 換行；浮層依左右可用空間選擇展開方向與最大寬度，避免遮住 anchor。Palette 與 error tooltip 顯示、偏好改變、拖曳及 resize 時，沿用 Rail owner 將 bounds 限於 viewport 8px 邊界。Rail 延遲掛載或重新顯示後 MUST 重新量測方向與可用寬度。超高錯誤內容採局部捲動。
- 精確尺寸、層級與狀態選擇器以 `getRailHighlightToggleCSS()`、`getRailColorCSS()`、`getRailStatusAndTooltipCSS()` 與 `positionRailPopover()` 為準。

### Highlighter Toolbar

**Legacy reference：** Full Toolbar 已退役；本段僅保留歷史設計背景，不是現行 Floating Rail 的實作規格。

原 Toolbar 是 Shadow DOM overlay，injected floating panel，position `fixed` 並放在 top-right（`top: 20px; right: 20px`）。寬度範圍是 `240-300px`。使用 `backdrop-filter: blur(10px)`、semi-transparent white background (`rgba(255,255,255,0.95)`) 與 frosted glass border (`rgba(0,0,0,0.08)`)。

### Whitespace Strategy

- `spacing-xs`: 4px，用於 tight inline gaps，例如 icon-to-text。
- `spacing-sm`: 8px，用於 element-level gaps，例如 adjacent labels、icon buttons。
- `spacing-md`: 16px，用於 component-level gaps，例如 form groups、card sections。
- `spacing-lg`: 24px，用於 section-level gaps，例如 cards 或 major content blocks 之間。

#### Spacing Utility Classes 命名約定

為維護 HTML 結構與 Spacing Tokens 的一致性，本專案的 Spacing Utility Classes 統一採用語意化命名，並與 `--spacing-*` 變數一一對應。禁止在 HTML 中直接使用硬編碼像素值的類別（如 `mt-8`、`mb-12` 等），應統一收攏至下列標準語意類別：

Utility classes 定義於 [`styles/ui-primitives.css`](styles/ui-primitives.css)，所有載入該檔的 entry pages（popup、options、sidepanel、onboarding）皆可使用。

| Utility Class | CSS 實作 | 語意與設計用途 |
| --- | --- | --- |
| `.mt-sm` | `margin-top: var(--spacing-sm);` | 元件內部或緊鄰元素之上間距 (8px) |
| `.mt-md` | `margin-top: var(--spacing-md);` | 元件層級、卡片內部段落或表單組之上間距 (16px) |
| `.mb-sm` | `margin-bottom: var(--spacing-sm);` | 元件內部或緊鄰元素之下間距 (8px) |
| `.mb-md` | `margin-bottom: var(--spacing-md);` | 元件層級、卡片內部段落或表單組之下間距 (16px) |

---

## 6. Highlighter Shadow DOM Token Reference

現行 Floating Rail 與 Toast 的 Shadow DOM 樣式 MUST 在同樹定義所需 tokens，不依賴頁面提供全域 CSS custom properties。

1. [`styles/ui-token-constants.js`](styles/ui-token-constants.js) 提供 `UI_TOKENS`，與共用 CSS 重疊的值維持一致。
2. [`floatingRailStyles.js`](scripts/highlighter/ui/styles/floatingRailStyles.js) 與 [`toastStyles.js`](scripts/highlighter/ui/styles/toastStyles.js) 採用 **同樹 Token-Var Bridge**：在 `:host` 定義色彩變數，再於同樹樣式以 `var()` 引用。Spacing、radius 與 shadow 維持既有 JS 內插。

下表以 token 路徑描述現行對應；精確數值依 Sources & Scope 指定的來源核對。

| Shared CSS Token | JS Token | Shadow DOM Consumption |
| --- | --- | --- |
| `--color-action-save` / `--color-action-save-hover` | `UI_TOKENS.color.actionSave` / `actionSaveHover` | `--rail-color-action-save` / `--rail-color-action-save-hover` |
| `--color-action-manage` / `--color-action-manage-hover` | `UI_TOKENS.color.actionManage` / `actionManageHover` | `--rail-color-action-manage` / `--rail-color-action-manage-hover` |
| `--color-primary` | `UI_TOKENS.color.primary` | `--rail-color-primary`；不取代 Save / Manage action roles |
| `--color-brand` / `--color-brand-hover` | `UI_TOKENS.color.brand` / `brandHover` | `--rail-color-brand` / `--rail-color-brand-hover` |
| `--color-text` / `--color-text-muted` | `UI_TOKENS.color.text` / `textMuted` | `--rail-color-text` / `--rail-color-text-muted` |
| `--theme-surface-light` / `--theme-surface-dark` | `UI_TOKENS.theme.light.surface` / `theme.dark.surface` | `--rail-surface`，由 `prefers-color-scheme` 切換 |
| `--theme-control-{surface,hover,outline}-{light,dark}` / `--theme-popover-surface-{light,dark}` | `UI_TOKENS.theme.{light,dark}.{controlSurface,controlHover,controlOutline,popoverSurface}` | `--rail-control-{surface,hover,outline}` / `--rail-popover-surface`；`--rail-dot-outline` 固定消費 Light Control Outline |
| `--status-success-bg` / `--status-success-text` / `--status-success-border` | `UI_TOKENS.status.successBg` / `successText` / `successBorder` | `--toast-color-success-bg` / `--toast-color-success-text` / `--toast-color-success-border`；warning / error 沿用相同對應方式 |
| `--spacing-sm` / `--spacing-md` | `UI_TOKENS.spacing.sm` / `spacing.md` | Rail / Toast 的 gap、padding 內插 |
| `--radius-md` | `UI_TOKENS.radius.md` | Toast border-radius 內插；Rail action 的局部圓角依其樣式核對 |

---

## 7. Known Divergences

下列差異存在於主要 UI style sources。未必需要立即修正，但未來進行 UI refactor 時應依 semantic intent 判斷是要保留為 intentional divergence，還是收斂到 canonical values。

Style sources:
- `pages/popup/popup.css`
- `pages/sidepanel/sidepanel.css`
- `pages/options/options.css`
- `scripts/highlighter/ui/styles/floatingRailStyles.js`

下表的 Legacy Toolbar 欄僅保留歷史對照；現行 Floating Rail 使用第 6 章的 token bridge，不沿用該欄的值。

| Token | Canonical | `pages/popup/popup.css` | `pages/sidepanel/sidepanel.css` | `pages/options/options.css` | Legacy Toolbar（歷史） |
| --- | --- | --- | --- | --- | --- |
| **Primary Blue** | `#2563eb` | `#2563eb` aligned | `#2563eb` aligned | `#2563eb` aligned (PR #555) | `#2eaadc` intentional |
| **Primary Hover** | `#1d4ed8` | `#1d4ed8` aligned | `#1d4ed8` aligned | `#1d4ed8` aligned (PR #555) | `#2590ba` intentional |
| **Text Primary** | `#1e293b` | `#1e293b` aligned | `#1e293b` aligned | `#1e293b` aligned (PR #555) | `#1a1a1a` near-equivalent |
| **Border Color** | `#e2e8f0` | local secondary controls use `#cbd5e1` | `#e2e8f0` aligned | `#e2e8f0` aligned (PR #555) | `#e5e7eb` near-equivalent |
| **Save Action** | `--color-action-save` for Popup / Onboarding / Rail | `--color-action-save` aligned | N/A | N/A | `.nh-btn-save` 當時使用 `--color-primary` 對等值 |
| **Secondary Button** | white / `#e2e8f0` / `#1e293b` | `#manage-button.secondary-action` 使用 Action Manage variant | aligned for icon/load-more patterns | aligned for standard buttons | action buttons use near-equivalent neutrals |
| **Hover lift** | 依元件規格；共用 `.btn-primary` 不預設 | `translateY(-1px)` for actions | `translateY(-1px)` for load-more | `translateY(-2px)` on cards | `scale(0.96)` on active state |
| **Border radius (btn)** | `8px` | `8px` aligned | `8px` aligned | `8px` aligned | `8px` aligned |
| **Spacing tokens** | `--spacing-*` | tokens defined | tokens defined | tokens defined | hardcoded by Shadow DOM requirement |

Legend:
- `aligned` 表示符合 canonical value。
- `near-equivalent` 表示數值接近，現階段可接受。
- `intentional` 表示基於產品語意刻意保留。
- `exception` 表示需要在後續 UI refactor 中重新判斷是否收斂。

### Brand-Constrained Exceptions

下列 hex 值是受第三方品牌規範約束、**MUST NOT** 對齊到 canonical token 的例外。未來做 token alignment 時應跳過。

| Location | Hex | Reason |
| --- | --- | --- |
| `pages/options/options.css` Buy Me a Coffee 連結背景 | `#ffdd00` | Buy Me a Coffee 官方品牌色，不可變更為 design system 色 |

### Intentional Divergence: Highlighter Primary Blue

**Decision date:** 2026-04-15

**Historical scope：** 下列決策屬已退役的 full Toolbar。保留其語意理由，但 MUST NOT 據此重建 Toolbar 或把現行 Floating Rail 的 action 色改成 cyan。

原 Highlighter Toolbar 的 primary blue (`#2eaadc`, cyan-tinted) 刻意不同於 global Azure Blue (`#2563eb`)。

**Rationale:** Highlighter 在任意第三方網頁上以 annotation mode 運作。Cyan-tinted blue 作為模式切換的視覺信號，可降低使用者把 highlighter actions 與一般 Popup / Sidepanel interactions 混淆的風險。

**Scope of intentional divergence:**
- `.nh-btn-primary` background: `#2eaadc`，保留。
- `.nh-btn-primary:hover` background: `#2590ba`，保留。
- `.nh-color-btn.active` box-shadow: `#2eaadc` ring，保留並與 primary color 一致。
- `scripts/highlighter/ui/components/MiniIcon.js` SVG stroke: `#2eaadc`，保留。

**Historical Toolbar Save scope:**
- `.nh-btn-save` ("Save to Notion" action) 當時使用 global Primary Blue (`#2563eb`)。目前 Popup 與 Floating Rail 的 Save action 使用 Action Save token；歷史 Toolbar 配色不代表現行 action 規格。

---

## 8. Non-Goals

- MUST NOT 將 Popup、Sidepanel、Options 或 Floating Rail 改造成 touch-first UI。
- MUST NOT 為純 keyboard-only 或大量標註管理流程改變目前 hover-first visual behavior。
- MUST NOT 讓 highlight card delete button 常駐顯示；hover-reveal 是保留設計。
- MUST NOT 引入 onboarding text、教學說明或大面積 explanatory UI 來補足本應由 hierarchy 與 state 表達的資訊。

---

## 9. Motion & Micro-interaction

Motion 服務操作回饋、狀態變化與表面出入，維持快速、克制的工具感。以下用途名稱用於描述既有實作，並非新增的 CSS tokens。

| Purpose | Existing Implementation | 設計意圖 |
| --- | --- | --- |
| State change | Shared buttons / switches 約 `200ms`；Sidepanel tabs 約 `150ms` | 回應 hover、selection 與 enabled state，MUST NOT 延遲實際操作 |
| Surface enter / exit | Toast 使用 `200ms ease-out` 的 opacity / transform；Options section enter 使用 `200ms ease-out` | 讓使用者辨識訊息或內容切換，避免大幅位移 |
| Removal | Sidepanel `.card-removing` 使用 `250ms ease` | 表達該項目已移除，MUST NOT 延長等待或加入裝飾性停頓 |

- 新增 motion MUST 優先使用明確的 `transform` / `opacity` transition；MUST NOT 使用 `transition: all`。既有展開與進度元件的尺寸動畫依各自實作核對。
- 持續動畫只用於真實的 loading / connecting state；靜止內容 MUST NOT 加入循環飄動或呼吸動畫。
- `prefers-reduced-motion: reduce` 下 MUST 移除非必要位移、transition 與循環動畫，並保留可辨識的狀態文字或靜態指示。Highlight card 的 hover / focus-within reveal 行為仍依第 4 章保留。
- Duration 與 easing 由元件 CSS / style module 維護；修改時 MUST 核對上方實作引用，不直接套用外部 spec 的示例數值。

---

## 10. Voice & Content Strategy

介面文字保持精準、平靜、直接。每段文字應協助辨識內容、操作或狀態；MUST NOT 加入行銷誇飾、實作細節或不必要的教學段落。

### Terminology & Action Labels

| Concept | 使用原則 |
| --- | --- |
| Save | 表達儲存目前網頁至 Notion；MUST NOT 與更新既有內容的 Sync 混用 |
| Sync | 表達同步既有頁面或標註變更；MUST NOT 在尚未成功時寫成已完成 |
| Manage | 表達進入管理介面；按鈕與目的頁 MUST 使用一致的概念名稱 |
| Highlight | 內容沿用「標註」；工具名稱沿用既有 Highlighter / 標註工具用語 |
| 保存目標 | 沿用目前儲存位置選擇介面的名稱，避免同一控制在不同頁面任意改稱其他概念 |

- Action label MUST 使用能表達結果的動詞，避免只寫模糊的「確定」或 "Submit"；既有文案需配合實際行為核對，不以通用設計範例批次替換。
- 英文 headings、labels 與 menu items 預設 sentence case；Popup action buttons 保留第 3 章的 uppercase 視覺樣式。產品名稱、Notion 與使用者自訂內容保留原有大小寫。

### Empty, Loading & Error States

- **Empty：** 簡短說明目前沒有哪類內容；只有現有流程提供可執行動作時才附上對應入口，避免為空白狀態新增額外教學 UI。
- **Loading：** 使用進行式描述正在儲存、同步或連接；成功回覆前 MUST NOT 顯示完成文案。
- **Success：** 沿用觸發動作的用語，明確指出已完成的結果。
- **Error：** 說明失敗的操作；能恢復時提供實際可行的下一步。MUST NOT 顯示內部錯誤代碼、stack trace 或使用者無法處理的清理細節。
- **Destructive confirmation：** 說明刪除範圍與不可復原性，沿用 Confirm Dialog 與具體動作名稱。
- **Numbers & dates：** 沿用現有語系與格式化方式；同一介面中的數量、時間與單位 MUST 一致，使用者自訂名稱維持原文。

共用訊息優先核對 [`scripts/config/shared/messages.js`](scripts/config/shared/messages.js)，頁面文字則核對對應 HTML / UI module，避免在不同元件自行改寫同一操作的名稱。

---

*Last updated: 2026-12-12*
