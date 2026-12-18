/**
 * @vitest-environment jsdom
 * @vitest-environment-options {"url": "http://localhost/"}
 */

vi.mock('../../../scripts/content/extractors/ReadabilityAdapter.js', () => ({
  parseArticleWithReadability: vi.fn(),
  isContentGood: vi.fn(() => false),
  findContentCmsFallback: vi.fn(() => null),
  extractLargestListFallback: vi.fn(() => null),
}));

vi.mock('../../../scripts/content/extractors/MetadataExtractor.js', () => ({
  MetadataExtractor: {
    extract: vi.fn(() => ({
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

vi.mock('../../../scripts/content/extractors/MarkdownExtractor.js', () => ({
  MarkdownExtractor: {
    extract: vi.fn(() => null),
  },
}));

vi.mock('../../../scripts/utils/pageComplexityDetector.js', () => ({
  detectPageComplexity: vi.fn(() => ({})),
  selectExtractor: vi.fn(() => ({ extractor: 'readability', confidence: 0 })),
}));

vi.mock('../../../scripts/highlighter/utils/domStability.js', () => ({
  waitForDOMStability: vi.fn(() => Promise.resolve(true)),
}));

vi.mock('../../../scripts/utils/Logger.js', () => ({
  __esModule: true,
  default: {
    debug: vi.fn(),
    success: vi.fn(),
    start: vi.fn(),
    ready: vi.fn(),
    info: vi.fn(),
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { vi } from 'vitest';
import { ContentExtractor } from '../../../scripts/content/extractors/ContentExtractor.js';

describe('ContentExtractor Next.js router integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.title = 'Current Article | Site';
    globalThis.history.replaceState({}, '', '/news/current');
    delete globalThis.next;
    globalThis.fetch = vi.fn();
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
