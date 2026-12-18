---
id: tests
name: 測試審查規則
paths:
  - 'tests/**/*'
---

# 測試審查指引

1. Magic Numbers／Hardcoded Literals：不要建議將寫死的數字或字串抽取至獨立的常數檔案。Assertions、mocks 與 fixtures 應使用 inline literals，以提升測試的可讀性與隔離性（DAMP 優先於 DRY）。
2. 依 `.agents/.shared/knowledge/review_red_lines.json` 核對 Vitest runner 選取、coverage 歸屬與 line-hit 契約；維持 Vitest mock（`vi.fn()` / `vi.mock()`）語意、測試隔離及必要斷言。
