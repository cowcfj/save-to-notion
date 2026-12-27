<!-- 🤖 AI Prompt: CRITICAL INSTRUCTION for PR Title Generation. You MUST strictly use Conventional Commits format (e.g., `feat:`, `fix:`, `refactor:`, `chore:`). DO NOT capitalize the type. DO NOT write "Refactor xyz", it MUST be "refactor: xyz". -->

# Pull Request

## 📋 變更描述

<!-- 簡要說明此 PR 的目的和主要變更 -->

## 🎯 變更類型

- [ ] ✨ 新功能 (Feature)
- [ ] 🐛 Bug 修復 (Bug Fix)
- [ ] 🔨 重構 (Refactor)
- [ ] 📝 文檔更新 (Documentation)
- [ ] 🧪 測試改進 (Testing)
- [ ] ⚡ 性能優化 (Performance)
- [ ] 🔒 安全性改進 (Security)

## 🤖 提交者聲明

- [ ] 👨‍💻 由人類開發者手動提交
- [ ] 🤖 由 AI Agent 自動建立

## ✅ 提交前檢查清單

- [ ] **PR 標題合規**: 我的 PR 標題確實遵循 Conventional Commits 規範 (如 `feat: `, `fix: `, `refactor: `)，以確保 `release-please` 正常分析版本號。
- [ ] **流程與安全自評**: 我已依 [`Copilot review rules`](copilot-review-rules.md)、[`review red lines`](../.agents/.shared/knowledge/review_red_lines.json) 與 [`security rules`](../.agents/.shared/knowledge/security_rules.json) 完成 testing、code conventions 與 security 檢查，並只勾選有證據支持的項目。
- [ ] **Bundle 體積評估**: 本 PR 是否涉及大型依賴或核心打包結構變動？雖然 CI 的 Hard Size Gate 依然會把關，但若有重大體積變動，建議手動在本地執行 `npm run ext` 評估 unpacked 體積。
- [ ] **Manual heavy gate**: 若 [Coverage Gate](workflows/coverage-gate.yml) 判定需執行完整測試（含 Vitest 分片設定、CI、Release 與 PR title 政策），合併前已批准 `manual-heavy-gate` 並確認 `Vitest Full Coverage` 通過。僅文件變更或通過身分及版本檔集合驗證的 Release Please PR 可標記不適用。

## 🔗 相關 Issue

Closes #
