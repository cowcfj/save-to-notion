# Next.js candidate quality fixtures

這個目錄保存 candidate-quality 調查用的最小化 fixture。

- `synthetic-summary-full.json` 是控制組，只驗證 analyzer 能重播「摘要與全文並存」；它不是 production evidence。
- `nextjs-official-blog.json` 是公開 `nextjs.org` App Router 觀察，只有 fragment 數量與摘要；沒有保留可重播的 payload，故標記 `NO_STATE_FOUND`，不能據此推論 `ARTICLE_PATHS` 能否找到內容。
- `hk01-infinite-article-dom.json` 是公開 HK01 Pages Router 觀察：初始 `__NEXT_DATA__` 只有文章 `60408632`，捲動後 DOM 追加獨立文章 `60408714`；它不是「同一篇摘要與全文」證據。
- `blocked-vercel.json` 記錄 browser origin approval 阻擋，不包含未確認的 payload。

每個 JSON 的 `_meta.sourceStatus`、`sourceKind`、`evidenceClass` 與 `identityEvidence` 必須一起閱讀。`BLOCKED`、`NO_STATE_FOUND`、`NO_CONTENT_PATHS` 與成功候選不可混為一談。

每種 status 的報告都保留 `sourceKind`、`evidenceClass`、`payloadSource` 與 `identityEvidence`。`candidateCount` 包含已知路徑上的 unusable 內容；只有 production resolver 實際選出候選時才回報 `SUCCESS`，metadata-only candidate 會保留在 matrix，status 仍為 `NO_CONTENT_PATHS`。

`identityEvidence` 描述整份 capture 的觀察；候選本身的身分證據放在 `_meta.candidateEvidence["<targetIndex>:<articlePath>"]`，未標註的候選為 `unresolved`。例如 HK01 的 initial payload 是 `same-article-equivalent`，捲動後另一篇 DOM 文章則由 capture 的 `different-content` 證據描述。

使用 `node tools/analyze-nextjs-candidate-fixtures.mjs --fixtures tests/fixtures/json/nextjs-candidate-quality --output /tmp/nextjs-candidate-quality.json` 產生報告。loader 必須同時收到 fixture 路徑與核准的 fixture root，只接受 root 內的 regular JSON file；CLI 跳過目錄、symlink 與非 JSON 項目。報告也會保留 production resolver 找到的 heuristic 候選，並標明 `candidateSource`。`rawTextLength` 累計正文欄位的文字，包含 summary 與 htmlTokens；`convertedTextLength` 只累計輸出 block 的 rich text/caption，不計 JSON 結構或 metadata。

summary／htmlTokens／paragraph `text` 是 source plain text，統計 MUST 保留 `<Component>` 等字面內容；converted block 仍按現行 converter 的 HTML 欄位語意處理 paragraph `text`，所以 source 與 converted 長度可能不同。

output 必須是 fixture root 外、父目錄已存在的 `.json` 路徑，且不得是目錄或 symlink。CLI 以同目錄暫存檔及 rename 替換報告，並以 `<output>.lock` 拒絕同一 output 的同時執行。若程序被強制終止，原報告仍保留；確認該程序已停止後，可移除殘留 lock 與暫存檔再重跑。
