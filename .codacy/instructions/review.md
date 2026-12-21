# PR Review Instructions

- 使用繁體中文回覆，technical terms、identifiers 與 filenames 保留英文。
- 遵循 repository 已提交的 `.github/copilot-review-rules.md` 與本 PR 涉及的 tracked specs；其中 Sonar 與 Codacy 章節是工具分工的可見依據。
- 聚焦本 PR 引入的可達功能、資料正確性、安全及測試契約問題。每項 finding 應包含精確 source lines、具體觸發條件及可觀察影響；先查 callers、既有 contract 與外部 API 行為，再判定嚴重度。
- 不重述 Prettier、repo ESLint、Sonar 或 Codacy static analysis 已報出的同一問題，也不提出純格式、命名偏好或無行為價值的複雜度建議。
- 相同根因、位置／路徑與修正方式視為重複；若有不同觸發條件、跨檔影響或未掃描範圍，應說明新增證據並保留 finding。工具尚未執行、失敗或缺少結果時，不得假設它已提供保護。
- 特別檢查 async lifecycle、Chrome message／storage contracts、未脫敏日誌、timeout／malformed／cleanup failure paths，以及斷言是否證明可觀察結果；依 repo guide 判斷，不複製或重定義規則。
- 不為測試去重削弱 assertions，不為低風險且會自行恢復的狀態要求增加分支或耦合。可明確指出現有證據不足，而非把推測列為必修缺陷。
