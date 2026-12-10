---
id: tests
name: 測試審查規則
paths:
  - 'tests/**/*'
---

# 測試審查指引

1. Magic Numbers／Hardcoded Literals：不要建議將寫死的數字或字串抽取至獨立的常數檔案。Assertions、mocks 與 fixtures 應使用 inline literals，以提升測試的可讀性與隔離性（DAMP 優先於 DRY）。
