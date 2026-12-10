# Next.js candidate quality fixtures

這個目錄保存 candidate-quality 調查用的最小化 fixture。

- `synthetic-summary-full.json` 是控制組，只驗證 analyzer 能重播「摘要與全文並存」；它不是 production evidence。
- `nextjs-official-blog.json` 是公開 `nextjs.org` App Router 觀察，保留 fragment 數量與內容 fragment 摘要，不保存完整文章正文。
- `hk01-infinite-article-dom.json` 是公開 HK01 Pages Router 觀察：初始 `__NEXT_DATA__` 只有文章 `60408632`，捲動後 DOM 追加獨立文章 `60408714`；它不是「同一篇摘要與全文」證據。
- `blocked-vercel.json` 記錄 browser origin approval 阻擋，不包含未確認的 payload。

每個 JSON 的 `_meta.sourceStatus`、`sourceKind`、`evidenceClass` 與 `identityEvidence` 必須一起閱讀。`BLOCKED`、`NO_STATE_FOUND`、`NO_CONTENT_PATHS` 與成功候選不可混為一談。
