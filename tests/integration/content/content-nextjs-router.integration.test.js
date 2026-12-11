/**
 * @jest-environment jsdom
 */

jest.mock('../../../scripts/content/extractors/ReadabilityAdapter.js', () => ({
  parseArticleWithReadability: jest.fn(),
  isContentGood: jest.fn(() => false),
  findContentCmsFallback: jest.fn(() => null),
  extractLargestListFallback: jest.fn(() => null),
}));

jest.mock('../../../scripts/content/extractors/MetadataExtractor.js', () => ({
  MetadataExtractor: {
    extract: jest.fn(() => ({
      title: 'Document Title',
      url: 'https://example.com/news/current',
      author: null,
      description: null,
      favicon: null,
      siteIcon: null,
      featuredImage: null,
    })),
  },
}));

jest.mock('../../../scripts/content/extractors/MarkdownExtractor.js', () => ({
  MarkdownExtractor: {
    extract: jest.fn(() => null),
  },
}));

jest.mock('../../../scripts/utils/pageComplexityDetector.js', () => ({
  detectPageComplexity: jest.fn(() => ({})),
  selectExtractor: jest.fn(() => ({ extractor: 'readability', confidence: 0 })),
}));

jest.mock('../../../scripts/highlighter/utils/domStability.js', () => ({
  waitForDOMStability: jest.fn().mockResolvedValue(true),
}));

jest.mock('../../../scripts/utils/Logger.js', () => ({
  __esModule: true,
  default: {
    debug: jest.fn(),
    success: jest.fn(),
    start: jest.fn(),
    ready: jest.fn(),
    info: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

const { ContentExtractor } = require('../../../scripts/content/extractors/ContentExtractor.js');

describe('ContentExtractor Next.js router integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.title = 'Current Article | Site';
    globalThis.history.replaceState({}, '', '/news/current');
    delete globalThis.next;
    globalThis.fetch = jest.fn();
  });

  afterEach(() => {
    delete globalThis.next;
    delete globalThis.fetch;
  });

  test.each([
    ['物件', { toString: null }],
    ['圖片陣列', ['image']],
    ['標題陣列', ['heading1']],
  ])('JSON %s blockType 不應中斷提取或誤選轉換器', async (_name, blockType) => {
    document.title = '目前文章標題';
    const nextScript = document.createElement('script');
    nextScript.id = '__NEXT_DATA__';
    nextScript.type = 'application/json';
    nextScript.textContent = JSON.stringify({
      page: '/news/current',
      props: {
        pageProps: {
          article: {
            title: '目前文章標題',
            blocks: [
              {
                blockType,
                text: '第一段內容',
                image: { url: 'https://example.com/image.jpg' },
              },
              { blockType: 'paragraph', text: '第二段內容' },
              { blockType: 'paragraph', text: '第三段內容' },
            ],
          },
        },
      },
    });
    document.body.append(nextScript);

    const result = await ContentExtractor.extractAsync(document);

    expect(result.type).toBe('nextjs');
    expect(result.metadata.title).toBe('目前文章標題');
    expect(result.blocks).toEqual([
      {
        object: 'block',
        type: 'paragraph',
        paragraph: { rich_text: [{ type: 'text', text: { content: '第一段內容' } }] },
      },
      {
        object: 'block',
        type: 'paragraph',
        paragraph: { rich_text: [{ type: 'text', text: { content: '第二段內容' } }] },
      },
      {
        object: 'block',
        type: 'paragraph',
        paragraph: { rich_text: [{ type: 'text', text: { content: '第三段內容' } }] },
      },
    ]);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  test('extractAsync 在 stale next-data 情境下使用當前 router component', async () => {
    const nextScript = document.createElement('script');
    nextScript.id = '__NEXT_DATA__';
    nextScript.type = 'application/json';
    nextScript.textContent = JSON.stringify({
      page: '/',
      asPath: '/',
      buildId: 'build-1',
      props: {
        initialProps: {
          pageProps: {},
        },
      },
    });
    document.body.append(nextScript);

    globalThis.next = {
      router: {
        pathname: '/news/[slug]',
        components: {
          '/': {
            props: {
              initialProps: {
                pageProps: {
                  home: true,
                },
              },
            },
          },
          '/news/[slug]': {
            props: {
              initialProps: {
                pageProps: {
                  article: {
                    title: 'Current Article',
                    blocks: [
                      { blockType: 'paragraph', text: 'P1' },
                      { blockType: 'paragraph', text: 'P2' },
                      { blockType: 'paragraph', text: 'P3' },
                    ],
                  },
                },
              },
            },
          },
        },
      },
    };

    const result = await ContentExtractor.extractAsync(document);

    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(result).not.toBeNull();
    expect(result.type).toBe('nextjs');
    expect(result.metadata.title).toBe('Current Article');
    expect(result.blocks).toHaveLength(3);
  });

  test.each(['title mismatch', 'blocks quality'])(
    'router component 首個候選因 %s 失敗後改用 _next/data',
    async failure => {
      document.title = '目前文章標題';
      const nextScript = document.createElement('script');
      nextScript.id = '__NEXT_DATA__';
      nextScript.type = 'application/json';
      nextScript.textContent = JSON.stringify({
        page: '/',
        asPath: '/',
        buildId: 'build-1',
        props: { pageProps: {} },
      });
      document.body.append(nextScript);
      const blocks = [
        { blockType: 'paragraph', text: '第一段' },
        { blockType: 'paragraph', text: '第二段' },
        { blockType: 'paragraph', text: '第三段' },
      ];
      globalThis.next = {
        router: {
          pathname: '/news/[slug]',
          components: {
            '/news/[slug]': {
              props: {
                pageProps: {
                  pageData: {
                    title: failure === 'title mismatch' ? '完全不同的過期標題' : '目前文章標題',
                    blocks: failure === 'blocks quality' ? blocks.slice(0, 2) : blocks,
                  },
                  article: { title: '目前文章標題', blocks },
                },
              },
            },
          },
        },
      };
      globalThis.fetch.mockResolvedValue({
        ok: true,
        json: async () => ({ pageProps: { article: { title: '目前文章標題', blocks } } }),
      });

      const result = await ContentExtractor.extractAsync(document);

      expect(globalThis.fetch).toHaveBeenCalledWith(
        'http://localhost/_next/data/build-1/news/current.json',
        { credentials: 'same-origin', signal: expect.any(AbortSignal) }
      );
      expect(result.type).toBe('nextjs');
      expect(result.metadata.title).toBe('目前文章標題');
      expect(result.blocks).toHaveLength(3);
    }
  );
});
