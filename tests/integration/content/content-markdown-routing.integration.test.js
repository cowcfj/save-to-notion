import { vi } from 'vitest';
import { TECHNICAL_CONTENT_SELECTORS } from '../../../scripts/config/shared/content.js';
import { ContentExtractor } from '../../../scripts/content/extractors/ContentExtractor.js';
import { MarkdownExtractor } from '../../../scripts/content/extractors/MarkdownExtractor.js';
import { parseArticleWithReadability } from '../../../scripts/content/extractors/ReadabilityAdapter.js';

vi.mock('../../../scripts/content/extractors/ReadabilityAdapter.js', async () => {
  const adapter = await vi.importActual(
    '../../../scripts/content/extractors/ReadabilityAdapter.js'
  );
  return {
    ...adapter,
    parseArticleWithReadability: vi.fn(adapter.parseArticleWithReadability),
  };
});

const markdownGroup = TECHNICAL_CONTENT_SELECTORS.join(', ');
const articleText = '海岸步道經過潮間帶與觀景台，沿途設有解說牌介紹當地生態。';

beforeEach(() => {
  parseArticleWithReadability.mockClear();
  document.head.replaceChildren();
  document.body.replaceChildren();
  document.title = '海岸步道';
});

afterEach(() => vi.restoreAllMocks());

describe.each(['extract', 'extractAsync'])('ContentExtractor.%s', method => {
  let querySelectorAll;
  let querySelector;

  beforeEach(() => {
    querySelectorAll = vi.spyOn(document, 'querySelectorAll');
    querySelector = vi.spyOn(document, 'querySelector');
  });

  function expectMarkdownQueries(groupCount, individualSelectors) {
    const groupedQueries = querySelectorAll.mock.calls.filter(
      ([selector]) => selector === markdownGroup
    );
    const individualQueries = querySelector.mock.calls
      .map(([selector]) => selector)
      .filter(selector => TECHNICAL_CONTENT_SELECTORS.includes(selector));

    expect(groupedQueries).toHaveLength(groupCount);
    expect(individualQueries).toEqual(individualSelectors);
  }

  test('依 selector 優先順序取正文，並清除工具列及事件屬性', async () => {
    document.body.innerHTML = `
      <div class="docs-content"><p>較早的內容</p></div>
      <div class="markdown-body docs-content">
        <p onclick="void 0">應截取的正文</p>
        <div class="zeroclipboard-container"><button>Copy</button></div>
      </div>
    `;

    const result = await ContentExtractor[method](document);

    expect(result).toMatchObject({
      type: 'html',
      metadata: { title: '海岸步道' },
      rawArticle: { byline: 'MarkdownExtractor' },
      debug: {
        selection: { extractor: 'markdown' },
        complexity: { metrics: { markdownContainers: 2 } },
      },
    });
    expect(result.content.trim()).toBe('<p>應截取的正文</p>');
    expect(result.rawArticle.content).toBe(result.content);
    expectMarkdownQueries(1, []);
  });

  test('同一 selector 命中多個容器時選 DOM 第一個', async () => {
    document.body.innerHTML = `
      <div class="markdown-body"><p>第一個同優先序的容器</p></div>
      <div class="markdown-body"><p>第二個同優先序的容器</p></div>
    `;

    const result = await ContentExtractor[method](document);

    expect(result.content).toBe('<p>第一個同優先序的容器</p>');
    expectMarkdownQueries(1, []);
  });

  test('表單具名欄位遮蔽 matches 時仍依 selector 優先順序選正文', async () => {
    document.body.innerHTML = `
      <form class="docs-content"><input name="matches"></form>
      <div class="markdown-body"><p>應截取的正文</p></div>
    `;
    const form = document.forms[0];
    // jsdom 未實作瀏覽器的表單具名屬性，補上被遮蔽的 matches 屬性。
    Object.defineProperty(form, 'matches', { value: form.elements.namedItem('matches') });

    const result = await ContentExtractor[method](document);

    expect(result.content).toBe('<p>應截取的正文</p>');
    expectMarkdownQueries(1, []);
  });

  test('短文章找不到 Markdown 容器時回退到 Readability', async () => {
    document.body.innerHTML = `<article><p>${articleText.repeat(24)}</p></article>`;

    const result = await ContentExtractor[method](document);

    expect(result.debug.selection.extractor).toBe('markdown');
    expect(result.debug.complexity.metrics.markdownContainers).toBe(0);
    expect(result.rawArticle.textContent).toContain(articleText);
    expect(result.content).toContain(articleText);
    expect(parseArticleWithReadability).toHaveBeenCalledWith(document);
    expectMarkdownQueries(1, []);
  });

  test('群組查詢失敗時仍以個別 selector 找到 Markdown 正文', async () => {
    document.body.innerHTML = '<div class="markdown-body"><p>由個別查詢找回的正文</p></div>';
    const originalQuerySelectorAll = querySelectorAll.getMockImplementation();
    querySelectorAll.mockImplementation(selector => {
      if (selector === markdownGroup) {
        throw new Error('Markdown 群組查詢失敗');
      }
      return originalQuerySelectorAll.call(document, selector);
    });

    const result = await ContentExtractor[method](document);

    expect(result.debug.complexity.metrics.markdownContainers).toBe(0);
    expect(result.content).toBe('<p>由個別查詢找回的正文</p>');
    expect(result.rawArticle.byline).toBe('MarkdownExtractor');
    expectMarkdownQueries(1, ['.markdown-body']);
  });

  test('長文章直接選擇 Readability', async () => {
    document.body.innerHTML = `<article><p>${articleText.repeat(200)}</p></article>`;

    const result = await ContentExtractor[method](document);

    expect(result.debug.selection.extractor).toBe('readability');
    expect(result.rawArticle.textContent).toContain(articleText);
    expect(result.content).toContain(articleText);
    expect(parseArticleWithReadability).toHaveBeenCalledWith(document);
    expectMarkdownQueries(1, []);
  });

  test('Next.js 結構化結果優先於 Markdown，並略過容器查詢', async () => {
    document.body.innerHTML = '<div class="markdown-body"><p>頁面中的 Markdown 正文</p></div>';
    const paragraphs = ['結構化第一段', '結構化第二段', '結構化第三段', '結構化第四段'];
    const article = {
      title: 'Next.js 文章',
      blocks: paragraphs.map(text => ({ blockType: 'paragraph', text })),
    };
    document.title = article.title;
    const script = document.createElement('script');
    script.id = '__NEXT_DATA__';
    script.type = 'application/json';
    script.textContent = JSON.stringify({ props: { initialProps: { pageProps: { article } } } });
    document.body.append(script);

    const result = await ContentExtractor[method](document);

    expect(result.type).toBe('nextjs');
    expect(result.blocks.map(block => block.paragraph.rich_text[0].text.content)).toEqual(
      paragraphs
    );
    expectMarkdownQueries(0, []);
  });
});

test('MarkdownExtractor 可直接從 document 查找容器', () => {
  document.body.innerHTML = '<div class="markdown-body"><p>直接查找的正文</p></div>';

  expect(MarkdownExtractor.extract(document).content).toBe('<p>直接查找的正文</p>');
});
