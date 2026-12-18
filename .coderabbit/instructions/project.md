---
id: project
name: 專案審查規則
paths:
  - '**/*'
---

# 專案審查指引

1. 語言：所有面向使用者的 UI 文字、字串與訊息 MUST 使用繁體中文（zh-TW）。
2. 架構：遵守已定義的 storage 結構與 specs，不得引入未經核准的 storage 欄位。
3. 程式碼品質：避免 N+1 問題與阻塞操作，維持高程式碼品質。提出符合現代 JavaScript／Chrome Extension 最佳實踐的優化建議。
4. 工具互補：依 `.github/copilot-review-rules.md` 的工具分工，不重述 Prettier、repo ESLint、Sonar 或 Codacy 已報出的同一 finding。聚焦可達的功能、資料契約、安全及測試缺口；若存在不同觸發條件、跨檔影響或未掃描範圍，須提供新增證據。工具未執行或失敗時，不能假設已有保護。
5. 依 `.agents/.shared/knowledge/review_red_lines.json` 核對 MV3 打包隔離、單次 PR Vitest changed 選檔及 Vitest V8 正式覆蓋率（單一 Codecov `unit` 上傳）。
