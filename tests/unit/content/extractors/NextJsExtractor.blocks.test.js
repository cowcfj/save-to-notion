/**
 * @vitest-environment jsdom
 */

import { vi } from 'vitest';
import Logger from '../../../../scripts/utils/Logger.js';
import { NextJsExtractor } from '../../../../scripts/content/extractors/NextJsExtractor.js';
import { normalizeYahooBodyBlocks } from '../../../../scripts/content/extractors/blocks/YahooBodyBlocksConverter.js';
import bbcNewsBlocksFixture from '../../../fixtures/json/bbc-news-blocks.json';

describe('YahooBodyBlocksConverter', () => {
  it('normalizes paragraph text in source order and provider image fields', () => {
    const source = [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'First ' },
          { type: 'image', text: 'ignored' },
          { type: 'text', text: 'paragraph.' },
        ],
      },
      {
        type: 'providerImage',
        transformed: {
          caption: 'Image caption',
          size: {
            resized: { url: 'https://example.com/resized.jpg' },
            original: { url: 'https://example.com/original.jpg' },
          },
        },
      },
    ];

    expect(normalizeYahooBodyBlocks(source)).toEqual([
      { blockType: 'paragraph', text: 'First paragraph.' },
      {
        blockType: 'image',
        image: { url: 'https://example.com/resized.jpg', caption: 'Image caption' },
      },
    ]);
  });

  it('escapes paragraph text before the shared HTML stripper parses it', () => {
    const source = [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: '<Button> &amp; <script>alert(1)</script>' }],
      },
    ];

    expect(normalizeYahooBodyBlocks(source)).toEqual([
      {
        blockType: 'paragraph',
        text: '&lt;Button&gt; &amp;amp; &lt;script&gt;alert(1)&lt;/script&gt;',
      },
    ]);
    expect(NextJsExtractor.convertBlocks(normalizeYahooBodyBlocks(source))).toEqual([
      expect.objectContaining({
        type: 'paragraph',
        paragraph: {
          rich_text: [
            { type: 'text', text: { content: '<Button> &amp; <script>alert(1)</script>' } },
          ],
        },
      }),
    ]);
  });

  it('keeps storyAtoms ahead of partial Yahoo bodyBlocks', () => {
    const blocks = NextJsExtractor._processArticleContent({
      bodyBlocks: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'PARTIAL_BODY_BLOCK_SENTINEL' }],
        },
      ],
      storyAtoms: [
        { type: 'text', content: '<p>Complete story atom one.</p>', tagName: 'p' },
        { type: 'text', content: '<p>Complete story atom two.</p>', tagName: 'p' },
        { type: 'text', content: '<p>Complete story atom three.</p>', tagName: 'p' },
      ],
    });

    expect(blocks.map(block => block.paragraph.rich_text[0].text.content)).toEqual([
      'Complete story atom one.',
      'Complete story atom two.',
      'Complete story atom three.',
    ]);
  });

  it.each([
    ['original', { original: { url: 'https://example.com/original.jpg' } }, 'original'],
    ['lightbox', { lightbox: { url: 'https://example.com/lightbox.jpg' } }, 'lightbox'],
  ])('falls back to the %s provider image URL', (_label, size, expected) => {
    expect(normalizeYahooBodyBlocks([{ type: 'providerImage', transformed: { size } }])).toEqual([
      {
        blockType: 'image',
        image: { url: `https://example.com/${expected}.jpg`, caption: '' },
      },
    ]);
  });

  it('skips unsupported and malformed blocks without mutating source data', () => {
    const paragraph = Object.freeze({
      type: 'paragraph',
      content: Object.freeze([Object.freeze({ type: 'text', text: 'Kept text.' })]),
    });
    const source = Object.freeze([
      paragraph,
      null,
      'invalid',
      Object.freeze({ type: 'paragraph', content: 'invalid' }),
      Object.freeze({ type: 'providerImage', transformed: { size: {} } }),
      Object.freeze({ type: 'recommendation', text: 'must not be guessed as paragraph' }),
    ]);

    expect(normalizeYahooBodyBlocks(source)).toEqual([
      { blockType: 'paragraph', text: 'Kept text.' },
    ]);
    expect(paragraph.content[0].text).toBe('Kept text.');
  });
});

describe('NextJsExtractor Block Conversion', () => {
  let mockDoc;

  // 模擬 BBC __NEXT_DATA__.props.pageProps.pageData.content.model 結構
  const buildBbcNextData = blocks => ({
    props: {
      pageProps: {
        pageData: {
          content: {
            model: { blocks },
          },
          promo: {
            headlines: { seoHeadline: 'BBC Test Article' },
          },
        },
      },
    },
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(Logger, 'warn').mockImplementation(() => {});
    vi.spyOn(Logger, 'info').mockImplementation(() => {});
    vi.spyOn(Logger, 'debug').mockImplementation(() => {});
    vi.spyOn(Logger, 'error').mockImplementation(() => {});

    mockDoc = {
      getElementById: vi.fn(),
      querySelector: vi.fn(),
      querySelectorAll: vi.fn().mockReturnValue([]),
      defaultView: { location: { origin: 'https://example.com', pathname: '/' } },
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('BBC format (_isBbcFormat / _convertBbcBlocks / _extractBbcText)', () => {
    it('_isBbcFormat: 應識別 BBC {type, model} 格式', () => {
      const bbcBlocks = [{ type: 'paragraph', model: { text: 'hello' } }];
      expect(NextJsExtractor._isBbcFormat(bbcBlocks)).toBe(true);
    });

    it('_isBbcFormat: 首項為 null 時仍應識別後續 BBC block', () => {
      const bbcBlocks = [null, { type: 'paragraph', model: { text: 'hello' } }];
      expect(NextJsExtractor._isBbcFormat(bbcBlocks)).toBe(true);
    });

    it('_isBbcFormat: 應拒絕標準 {blockType, text} 格式', () => {
      const standardBlocks = [{ blockType: 'paragraph', text: 'hello' }];
      expect(NextJsExtractor._isBbcFormat(standardBlocks)).toBe(false);
    });

    it('應從 BBC 結構提取 heading + paragraph + image', () => {
      const fixture = bbcNewsBlocksFixture;
      const mockJson = buildBbcNextData(fixture.blocks);
      mockDoc.querySelector.mockReturnValue({ textContent: JSON.stringify(mockJson) });
      mockDoc.querySelectorAll.mockReturnValue([]);

      const result = NextJsExtractor.extract(mockDoc);

      expect(result).not.toBeNull();
      // headline → heading_1, 2x text → 2 paragraphs, image → image
      expect(result.blocks).toHaveLength(4);
      expect(result.blocks[0].type).toBe('heading_1');
      expect(result.blocks[0].heading_1.rich_text[0].text.content).toBe('文章標題');
      expect(result.blocks[1].type).toBe('paragraph');
      expect(result.blocks[1].paragraph.rich_text[0].text.content).toBe('第一段文字');
      expect(result.blocks[2].type).toBe('paragraph');
      expect(result.blocks[3].type).toBe('image');
      expect(result.blocks[3].image.external.url).toBe(
        'https://ichef.bbci.co.uk/ace/ws/1024/cpsprodpb/a985/live/test-image.jpg.webp'
      );
      expect(result.blocks[3].image.caption[0].text.content).toBe('圖片說明');
      expect(result.metadata.title).toBe('BBC Test Article');
    });

    it('頂層 BBC blocks 首項為 null 時不應讓整體提取失敗', () => {
      const bbcBlocks = [
        null,
        { type: 'headline', model: { blocks: [{ model: { text: '文章標題' } }] } },
        {
          type: 'text',
          model: {
            blocks: [{ type: 'paragraph', model: { text: '第一段文字', blocks: [] } }],
          },
        },
        {
          type: 'text',
          model: {
            blocks: [{ type: 'paragraph', model: { text: '第二段文字', blocks: [] } }],
          },
        },
      ];

      const mockJson = buildBbcNextData(bbcBlocks);
      mockDoc.querySelector.mockReturnValue({ textContent: JSON.stringify(mockJson) });
      mockDoc.querySelectorAll.mockReturnValue([]);

      const result = NextJsExtractor.extract(mockDoc);

      expect(result).not.toBeNull();
      expect(result.metadata.title).toBe('BBC Test Article');
      expect(result.blocks).toHaveLength(3);
      expect(result.blocks[0].type).toBe('heading_1');
    });

    it('articleData.blocks 為空陣列時應回退使用 content.model.blocks 的 BBC 內容', () => {
      const bbcBlocks = [
        { type: 'headline', model: { blocks: [{ model: { text: '文章標題' } }] } },
        {
          type: 'text',
          model: {
            blocks: [{ type: 'paragraph', model: { text: '第一段文字', blocks: [] } }],
          },
        },
        {
          type: 'text',
          model: {
            blocks: [{ type: 'paragraph', model: { text: '第二段文字', blocks: [] } }],
          },
        },
      ];

      const mockJson = {
        props: {
          pageProps: {
            pageData: {
              blocks: [],
              content: { model: { blocks: bbcBlocks } },
              promo: { headlines: { seoHeadline: 'BBC Test Article' } },
            },
          },
        },
      };

      mockDoc.querySelector.mockReturnValue({ textContent: JSON.stringify(mockJson) });
      mockDoc.querySelectorAll.mockReturnValue([]);

      const result = NextJsExtractor.extract(mockDoc);

      expect(result).not.toBeNull();
      expect(result.metadata.title).toBe('BBC Test Article');
      expect(result.blocks).toHaveLength(3);
      expect(result.blocks[0].type).toBe('heading_1');
    });

    it('byline/relatedContent blocks 應被跳過', () => {
      const bbcBlocks = [
        { type: 'headline', model: { blocks: [{ model: { text: '標題A' } }] } },
        { type: 'byline', model: { blocks: [] } },
        {
          type: 'text',
          model: { blocks: [{ type: 'paragraph', model: { text: 'Para 1', blocks: [] } }] },
        },
        { type: 'relatedContent', model: { blocks: [] } },
        {
          type: 'text',
          model: { blocks: [{ type: 'paragraph', model: { text: 'Para 2', blocks: [] } }] },
        },
        {
          type: 'text',
          model: { blocks: [{ type: 'paragraph', model: { text: 'Para 3', blocks: [] } }] },
        },
      ];

      const mockJson = buildBbcNextData(bbcBlocks);
      mockDoc.querySelector.mockReturnValue({ textContent: JSON.stringify(mockJson) });
      mockDoc.querySelectorAll.mockReturnValue([]);

      const result = NextJsExtractor.extract(mockDoc);
      expect(result).not.toBeNull();
      // byline, relatedContent 各少一個 block
      const types = result.blocks.map(b => b.type);
      expect(types).not.toContain('byline');
      expect(types).not.toContain('relatedContent');
    });

    it('品質門檻：BBC blocks < MIN_VALID_BLOCKS 時回傳 null', () => {
      // 只有 1 個 byline（被跳過），結果 0 blocks → null
      const bbcBlocks = [
        { type: 'byline', model: { blocks: [] } },
        { type: 'relatedContent', model: { blocks: [] } },
      ];

      const mockJson = buildBbcNextData(bbcBlocks);
      mockDoc.querySelector.mockReturnValue({ textContent: JSON.stringify(mockJson) });
      mockDoc.querySelectorAll.mockReturnValue([]);

      const result = NextJsExtractor.extract(mockDoc);
      // 轉換後 0 blocks < 3 → 應回傳 null
      expect(result).toBeNull();
    });

    it('邊界測試：無效或空內容的處理 (分支覆蓋率)', () => {
      const bbcBlocks = [
        // 缺少 type 或 model 的 block
        { type: 'paragraph' },
        { model: { text: 'test' } },
        // 空 headline
        { type: 'headline', model: {} },
        // 空 subheadline
        { type: 'subheadline', model: { blocks: [] } },
        // 即使是 text block 沒內容也不產生 blocks
        { type: 'text', model: { blocks: [{ type: 'paragraph', model: {} }] } },
        // 缺少圖片必要屬性的 image
        { type: 'image', model: { blocks: [{ type: 'rawImage', model: {} }] } },
        // 涵蓋 _extractBbcText model !object
        { type: 'headline', model: null },
        // 涵蓋 subheadline 正常提取
        {
          type: 'subheadline',
          model: { blocks: [{ type: 'paragraph', model: { text: 'Sub Heading Text' } }] },
        },
        // 涵蓋 _extractBbcText child !object
        {
          type: 'text',
          model: {
            blocks: [null, 'string-is-not-object', { type: 'paragraph', model: { text: '' } }],
          },
        },
        // 涵蓋 switch-case 略過區塊的邏輯
        { type: 'byline', model: {} },
        // 未知類型的 fallback block: 成功提取 fallback 文字
        { type: 'unknown_type', model: { text: 'fallback_text' } },
        // 未知類型的 fallback block: 提取不出文字
        { type: 'unknown_empty', model: {} },
      ];

      // 只靠以上可能產出 1 個 block，不足品質門檻(3)，所以我們再加個有效片段
      const validBlocks = [
        { type: 'text', model: { blocks: [{ type: 'paragraph', model: { text: 'para 1' } }] } },
        { type: 'text', model: { blocks: [{ type: 'paragraph', model: { text: 'para 2' } }] } },
      ];

      const mockJson = buildBbcNextData([...validBlocks, ...bbcBlocks]);
      mockDoc.querySelector.mockReturnValue({ textContent: JSON.stringify(mockJson) });
      mockDoc.querySelectorAll.mockReturnValue([]);

      const result = NextJsExtractor.extract(mockDoc);
      // 1 個來自 fallback_text, 1 個來自 subheadline, 2 個來自 para 1/2
      expect(result).not.toBeNull();
      expect(result.blocks).toHaveLength(4);
      const texts = result.blocks.map(
        b => b.paragraph?.rich_text[0]?.text?.content || b.heading_2?.rich_text[0]?.text?.content
      );
      expect(texts).toContain('fallback_text');
      expect(texts).toContain('Sub Heading Text');
      expect(texts).toContain('para 1');
      expect(texts).toContain('para 2');
    });
  });

  describe('convertBlocks', () => {
    it('Yahoo body fallback appends paragraph and converts closing paragraphs and breaks to newlines', () => {
      const rawBlocks = [];

      NextJsExtractor._appendYahooBodyOrMarkupBlock(
        { body: '<p>第一段</p><p>第二段<br>換行</p>' },
        rawBlocks
      );

      expect(rawBlocks).toEqual([
        {
          blockType: 'paragraph',
          text: '<p>第一段\n\n<p>第二段\n換行',
        },
      ]);
    });

    it('Yahoo markup fallback is used when body is not a string', () => {
      const rawBlocks = [];

      NextJsExtractor._appendYahooBodyOrMarkupBlock(
        { body: { html: '<p>ignore</p>' }, markup: '<p>Markup paragraph</p>' },
        rawBlocks
      );

      expect(rawBlocks).toEqual([
        {
          blockType: 'paragraph',
          text: '<p>Markup paragraph',
        },
      ]);
    });

    it('empty Yahoo body and markup should append nothing', () => {
      const rawBlocks = [];

      NextJsExtractor._appendYahooBodyOrMarkupBlock({ body: '', markup: '' }, rawBlocks);

      expect(rawBlocks).toEqual([]);
    });

    it('should return empty array for non-array input', () => {
      expect(NextJsExtractor.convertBlocks(null)).toEqual([]);
      expect(NextJsExtractor.convertBlocks(undefined)).toEqual([]);
      expect(NextJsExtractor.convertBlocks({})).toEqual([]);
    });

    it('should return empty array for empty array input', () => {
      expect(NextJsExtractor.convertBlocks([])).toEqual([]);
    });

    it('should skip malformed block items', () => {
      const input = [null, undefined, 'bad-block', { blockType: 'paragraph', text: 'Valid' }];
      const output = NextJsExtractor.convertBlocks(input);

      expect(output).toHaveLength(1);
      expect(output[0].type).toBe('paragraph');
      expect(output[0].paragraph.rich_text[0].text.content).toBe('Valid');
    });

    it.each([
      ['無法轉型的物件', { toString: null }],
      ['一般物件', {}],
      ['圖片陣列', ['image']],
      ['標題陣列', ['heading1']],
      ['空陣列', []],
      ['null', null],
      ['undefined', undefined],
      ['布林值', true],
      ['數字', 1],
      ['未知字串', 'unsupported'],
      ['constructor', 'constructor'],
      ['toString', 'toString'],
      ['__proto__', '__proto__'],
    ])('%s 類型應回退 paragraph 並保留後續段落', (_name, blockType) => {
      const output = NextJsExtractor.convertBlocks([
        {
          blockType,
          text: '保留原始文字',
          image: { url: 'https://example.com/image.jpg' },
        },
        { blockType: 'paragraph', text: '後續正常段落' },
      ]);

      expect(output).toEqual([
        {
          object: 'block',
          type: 'paragraph',
          paragraph: { rich_text: [{ type: 'text', text: { content: '保留原始文字' } }] },
        },
        {
          object: 'block',
          type: 'paragraph',
          paragraph: { rich_text: [{ type: 'text', text: { content: '後續正常段落' } }] },
        },
      ]);
    });

    it('無文字的異常類型應略過該 block 並保留後續段落', () => {
      const output = NextJsExtractor.convertBlocks([
        { blockType: { toString: null } },
        { blockType: 'paragraph', text: '後續正常段落' },
      ]);

      expect(output).toEqual([
        {
          object: 'block',
          type: 'paragraph',
          paragraph: { rich_text: [{ type: 'text', text: { content: '後續正常段落' } }] },
        },
      ]);
    });

    it.each([
      ['text', 'paragraph'],
      ['paragraph', 'paragraph'],
      ['heading', 'heading_2'],
      ['heading1', 'heading_1'],
      ['heading2', 'heading_2'],
      ['heading3', 'heading_3'],
      ['heading_1', 'heading_1'],
      ['heading_2', 'heading_2'],
      ['heading_3', 'heading_3'],
      ['quote', 'quote'],
      ['blockquote', 'quote'],
      ['list', 'paragraph'],
      ['code', 'paragraph'],
    ])('合法 %s 類型應轉換為 %s', (blockType, expectedType) => {
      const output = NextJsExtractor.convertBlocks([{ blockType, text: '<b>文章內容</b>' }]);

      expect(output).toEqual([
        {
          object: 'block',
          type: expectedType,
          [expectedType]: { rich_text: [{ type: 'text', text: { content: '文章內容' } }] },
        },
      ]);
    });

    it('合法 image 類型應保留圖片而不採用段落文字', () => {
      const output = NextJsExtractor.convertBlocks([
        {
          blockType: 'image',
          text: '不應作為段落',
          image: { url: 'https://example.com/image.jpg', caption: '圖片說明' },
        },
      ]);

      expect(output).toEqual([
        {
          object: 'block',
          type: 'image',
          image: {
            type: 'external',
            external: { url: 'https://example.com/image.jpg' },
            caption: [{ type: 'text', text: { content: '圖片說明' } }],
          },
        },
      ]);
    });

    it.each([
      { blockType: 'summary', summary: ['優先內容'], expectedType: 'quote' },
      {
        blockType: 'text',
        htmlTokens: [[{ type: 'text', content: '優先內容' }]],
        expectedType: 'paragraph',
      },
      { blockType: 'list', items: ['優先內容'], expectedType: 'bulleted_list_item' },
    ])('$blockType pre-conversion 應優先於文字 fallback', ({ expectedType, ...block }) => {
      const output = NextJsExtractor.convertBlocks([{ ...block, text: '不應選用的文字' }]);

      expect(output).toEqual([
        {
          object: 'block',
          type: expectedType,
          [expectedType]: { rich_text: [{ type: 'text', text: { content: '優先內容' } }] },
        },
      ]);
    });

    it('should convert heading blocks', () => {
      const input = [{ blockType: 'heading_1', text: 'H1' }];
      const output = NextJsExtractor.convertBlocks(input);
      expect(output[0].type).toBe('heading_1');
      expect(output[0].heading_1.rich_text[0].text.content).toBe('H1');
    });

    it('should strip HTML from heading blocks', () => {
      const input = [{ blockType: 'heading_1', text: '<h1>Title <i>Italic</i></h1>' }];
      const output = NextJsExtractor.convertBlocks(input);
      expect(output[0].type).toBe('heading_1');
      expect(output[0].heading_1.rich_text[0].text.content).toBe('Title Italic');
    });

    it('paragraph block with no text should return no Notion block', () => {
      expect(NextJsExtractor._convertParagraphBlock({ blockType: 'paragraph' })).toEqual([]);
      expect(NextJsExtractor.convertBlocks([{ blockType: 'paragraph' }])).toEqual([]);
    });

    it.each([
      {
        name: 'script tags',
        text: '<script>alert("xss")</script>Hello',
        expectedContent: 'Hello',
      },
      {
        name: 'style tags',
        text: '<style>body { color: red; }</style>Hello',
        expectedContent: 'Hello',
      },
      {
        name: 'paragraph HTML',
        text: '<p>Hello <b>World</b></p>',
        expectedContent: 'Hello World',
      },
    ])('should strip $name from paragraph content', ({ text, expectedContent }) => {
      const input = [{ blockType: 'paragraph', text }];
      const output = NextJsExtractor.convertBlocks(input);
      expect(output[0].type).toBe('paragraph');
      expect(output[0].paragraph.rich_text[0].text.content).toBe(expectedContent);
    });

    it('should strip HTML from quote blocks', () => {
      const input = [{ blockType: 'quote', text: '<blockquote>Quote <b>Bold</b></blockquote>' }];
      const output = NextJsExtractor.convertBlocks(input);
      expect(output[0].type).toBe('quote');
      expect(output[0].quote.rich_text[0].text.content).toBe('Quote Bold');
    });

    it('should filter out images without URL', () => {
      const input = [
        { blockType: 'image', image: { url: '' } }, // Empty URL
        { blockType: 'image', image: { cdnUrl: 'https://valid.com' } },
      ];
      const output = NextJsExtractor.convertBlocks(input);
      expect(output).toHaveLength(1);
      expect(output[0].image.external.url).toBe('https://valid.com');
    });

    it('should convert HK01 summary blocks to quotes', () => {
      const input = [
        {
          blockType: 'summary',
          summary: ['Summary line 1', 'Summary line 2'],
        },
      ];
      const output = NextJsExtractor.convertBlocks(input);
      expect(output).toHaveLength(1);
      expect(output[0].type).toBe('quote');
      expect(output[0].quote.rich_text[0].text.content).toBe('Summary line 1\nSummary line 2');
    });

    it('invalid summary, htmlTokens, and list blocks should not pre-convert', () => {
      expect(NextJsExtractor._isSummaryBlock({ blockType: 'summary', summary: 'not-array' })).toBe(
        false
      );
      expect(
        NextJsExtractor._convertSummaryBlock({ blockType: 'summary', summary: 'not-array' })
      ).toBeNull();
      expect(NextJsExtractor._isHtmlTokensBlock({ blockType: 'text', htmlTokens: {} })).toBe(false);
      expect(
        NextJsExtractor._convertHtmlTokensBlock({ blockType: 'text', htmlTokens: {} })
      ).toBeNull();
      expect(NextJsExtractor._isListBlock({ blockType: 'list', items: 'not-array' })).toBe(false);
      expect(
        NextJsExtractor._convertListBlock({ blockType: 'list', items: 'not-array' })
      ).toBeNull();
    });

    it('should convert HK01 text blocks (htmlTokens) to paragraphs', () => {
      const input = [
        {
          blockType: 'text',
          htmlTokens: [
            [
              { type: 'text', content: 'Paragraph 1 part A, ' },
              { type: 'text', content: 'part B.' },
            ],
            [{ type: 'text', content: 'Paragraph 2.' }],
          ],
        },
      ];
      const output = NextJsExtractor.convertBlocks(input);
      expect(output).toHaveLength(2);
      expect(output[0].type).toBe('paragraph');
      expect(output[0].paragraph.rich_text[0].text.content).toBe('Paragraph 1 part A, part B.');
      expect(output[1].type).toBe('paragraph');
      expect(output[1].paragraph.rich_text[0].text.content).toBe('Paragraph 2.');
    });

    it('blank htmlTokens token groups should be filtered out', () => {
      const input = [
        {
          blockType: 'text',
          htmlTokens: [
            [{ type: 'text', content: '   ' }],
            [{ type: 'text', content: 'Visible paragraph' }],
            'not-a-token-group',
          ],
        },
      ];

      const output = NextJsExtractor.convertBlocks(input);

      expect(output).toHaveLength(1);
      expect(output[0].type).toBe('paragraph');
      expect(output[0].paragraph.rich_text[0].text.content).toBe('Visible paragraph');
    });

    it('should convert HK01 complex tokens (boldLink, link) to paragraphs', () => {
      const input = [
        {
          blockType: 'text',
          htmlTokens: [
            [
              { type: 'text', content: 'Normal text ' },
              { type: 'boldLink', content: 'Bold Link' },
              { type: 'text', content: ' more text.' },
            ],
          ],
        },
      ];
      const output = NextJsExtractor.convertBlocks(input);
      expect(output).toHaveLength(1);
      expect(output[0].type).toBe('paragraph');
      expect(output[0].paragraph.rich_text[0].text.content).toBe(
        'Normal text Bold Link more text.'
      );
    });

    it('should convert list blocks (fallback to paragraph)', () => {
      const input = [
        { blockType: 'list', items: ['Item 1', 'Item 2'], ordered: false },
        { blockType: 'list', items: ['First', 'Second'], ordered: true },
      ];
      const output = NextJsExtractor.convertBlocks(input);
      expect(output).toHaveLength(4);
      // First list (unordered)
      expect(output[0].type).toBe('bulleted_list_item');
      expect(output[0].bulleted_list_item.rich_text[0].text.content).toBe('Item 1');
      expect(output[1].type).toBe('bulleted_list_item');
      expect(output[1].bulleted_list_item.rich_text[0].text.content).toBe('Item 2');
      // Second list (ordered)
      expect(output[2].type).toBe('numbered_list_item');
      expect(output[2].numbered_list_item.rich_text[0].text.content).toBe('First');
      expect(output[3].type).toBe('numbered_list_item');
      expect(output[3].numbered_list_item.rich_text[0].text.content).toBe('Second');
    });

    it('should convert code blocks (fallback to paragraph)', () => {
      const input = [{ blockType: 'code', text: 'console.log("hello")', language: 'javascript' }];
      const output = NextJsExtractor.convertBlocks(input);
      // Currently falls back to paragraph as 'code' is not explicitly handled in switch
      expect(output).toHaveLength(1);
      expect(output[0].type).toBe('paragraph');
      expect(output[0].paragraph.rich_text[0].text.content).toBe('console.log("hello")');
    });
  });

  describe('Story Atoms wrappers', () => {
    it('text wrapper should preserve rich text chunking after delegating conversion', () => {
      const longText = 'A'.repeat(2100);

      const block = NextJsExtractor._createBlockFromTextAtom({
        type: 'text',
        tagName: 'blockquote',
        content: `<p>${longText}</p>`,
      });

      expect(block.type).toBe('quote');
      expect(block.quote.rich_text).toHaveLength(2);
      expect(block.quote.rich_text.map(chunk => chunk.text.content).join('')).toBe(longText);
    });

    it('image wrapper should preserve caption rich text chunking after delegating conversion', () => {
      const longCaption = 'C'.repeat(2100);

      const block = NextJsExtractor._createBlockFromImageAtom({
        type: 'image',
        size: { resized: { url: 'https://example.com/yahoo.jpg' } },
        caption: longCaption,
      });

      expect(block.type).toBe('image');
      expect(block.image.external.url).toBe('https://example.com/yahoo.jpg');
      expect(block.image.caption).toHaveLength(2);
      expect(block.image.caption.map(chunk => chunk.text.content).join('')).toBe(longCaption);
    });

    it('convertStoryAtoms wrapper should filter invalid atoms and return delegated output', () => {
      const output = NextJsExtractor._convertStoryAtoms([
        null,
        { type: 'unknown', content: '<p>ignored</p>' },
        { type: 'text', tagName: 'h3', content: '<h3>Heading atom</h3>' },
        { type: 'image', url: 'https://example.com/atom.jpg', caption: 'Caption atom' },
      ]);

      expect(output).toHaveLength(2);
      expect(output[0].type).toBe('heading_3');
      expect(output[0].heading_3.rich_text[0].text.content).toBe('Heading atom');
      expect(output[1].type).toBe('image');
      expect(output[1].image.external.url).toBe('https://example.com/atom.jpg');
      expect(output[1].image.caption[0].text.content).toBe('Caption atom');
    });
  });

  describe('BBC wrapper methods', () => {
    it('should delegate BBC heading, text, image, fallback, and extract helpers', () => {
      const headingModel = { blocks: [{ model: { text: 'BBC Heading' } }] };
      const textModel = {
        blocks: [{ type: 'paragraph', model: { text: 'BBC Paragraph', blocks: [] } }],
      };
      const imageModel = {
        blocks: [
          {
            type: 'rawImage',
            model: { locator: 'image-locator.jpg', originCode: 'origin-code' },
          },
          { type: 'caption', model: { text: 'BBC Caption' } },
        ],
      };
      const fallbackModel = { text: 'BBC Fallback' };

      expect(NextJsExtractor._extractBbcText({ text: 'Plain text' })).toBe('Plain text');
      expect(NextJsExtractor._buildBbcHeadingBlock(headingModel, true)).toEqual({
        object: 'block',
        type: 'heading_2',
        heading_2: { rich_text: [{ type: 'text', text: { content: 'BBC Heading' } }] },
      });
      expect(NextJsExtractor._buildBbcTextBlocks(textModel)).toEqual([
        {
          object: 'block',
          type: 'paragraph',
          paragraph: { rich_text: [{ type: 'text', text: { content: 'BBC Paragraph' } }] },
        },
      ]);
      expect(NextJsExtractor._buildBbcImageBlock(imageModel)).toEqual({
        object: 'block',
        type: 'image',
        image: {
          type: 'external',
          external: {
            url: 'https://ichef.bbci.co.uk/ace/ws/1024/origin-code/image-locator.jpg.webp',
          },
          caption: [{ type: 'text', text: { content: 'BBC Caption' } }],
        },
      });
      expect(NextJsExtractor._buildBbcFallbackBlock(fallbackModel)).toEqual({
        object: 'block',
        type: 'paragraph',
        paragraph: { rich_text: [{ type: 'text', text: { content: 'BBC Fallback' } }] },
      });
    });

    it('processSingleBbcBlock wrapper should mutate result with converter output', () => {
      const result = [];
      const block = {
        type: 'text',
        model: {
          blocks: [{ type: 'paragraph', model: { text: 'Delegated paragraph', blocks: [] } }],
        },
      };

      NextJsExtractor._processSingleBbcBlock(block, result);

      expect(result).toEqual([
        {
          object: 'block',
          type: 'paragraph',
          paragraph: { rich_text: [{ type: 'text', text: { content: 'Delegated paragraph' } }] },
        },
      ]);
    });
  });

  describe('_stripHtml', () => {
    it('should handle null or undefined input', () => {
      expect(NextJsExtractor._stripHtml(null)).toBe('');
      expect(NextJsExtractor._stripHtml(undefined)).toBe('');
    });

    it('should remove script tags entirely', () => {
      const html = '<div>Content<script>console.log("bad")</script></div>';
      expect(NextJsExtractor._stripHtml(html)).toBe('Content');
    });
  });
});
