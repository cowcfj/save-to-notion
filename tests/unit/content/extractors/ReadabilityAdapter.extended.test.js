/**
 * @vitest-environment jsdom
 */

/**
 * ReadabilityAdapter - 額外函數測試
 *
 * 補充測試覆蓋以下函數：
 * - safeQueryElements
 * - expandCollapsibleElements
 * - cachedQuery
 * - findContentCmsFallback
 * - extractLargestListFallback
 * - parseArticleWithReadability
 * - detectCMS
 *
 * Note: performSmartCleaning is tested in ReadabilityAdapter.smartCleaning.test.js
 */

import { vi } from 'vitest';

// Mock Logger
const Logger = {
  log: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  debug: vi.fn(),
};
globalThis.Logger = Logger;
if (typeof CSS === 'undefined') {
  /**
   * 簡化版的 CSS.escape polyfill (僅供測試使用)
   * 限制：未處理 null 字元、控制字元或以數字開頭的字串。
   * 對於目前測試中使用的簡單標識符（如 "generator"）已足夠。
   */
  globalThis.CSS = {
    escape: s => s.replaceAll(/([!"#$%&'()*+,./:;<=>?@[\\\]^`{|}~])/g, String.raw`\$1`),
  };
}

// Mock PerformanceOptimizer（可選依賴）
// Mock Readability（用於 parseArticleWithReadability）
const mockReadabilityParse = vi.fn();
const mockReadabilityConstructor = vi.fn(
  class {
    parse = mockReadabilityParse;
  }
);

vi.doMock('@mozilla/readability', () => ({
  Readability: mockReadabilityConstructor,
}));

let safeQueryElements;
let expandCollapsibleElements;
let cachedQuery;
let findContentCmsFallback;
let extractLargestListFallback;
let parseArticleWithReadability;
let detectCMS;

beforeAll(async () => {
  ({
    safeQueryElements,
    expandCollapsibleElements,
    cachedQuery,
    findContentCmsFallback,
    extractLargestListFallback,
    parseArticleWithReadability,
    detectCMS,
  } = await import('../../../../scripts/content/extractors/ReadabilityAdapter.js'));
});

async function withFailingDocumentQuerySelectorAll(action) {
  const originalQuerySelectorAll = document.querySelectorAll;
  document.querySelectorAll = vi.fn().mockImplementation(() => {
    throw new Error('Query failed');
  });

  try {
    return await action();
  } finally {
    document.querySelectorAll = originalQuerySelectorAll;
  }
}

describe('ReadabilityAdapter - 額外函數測試', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
  });

  describe('safeQueryElements', () => {
    test('應該在正常情況下返回查詢結果', () => {
      document.body.innerHTML = '<div><p>1</p><p>2</p></div>';
      const result = safeQueryElements(document.body, 'p');
      expect(result).toHaveLength(2);
    });

    test('當 container 為 null 時應該返回空數組', () => {
      const result = safeQueryElements(null, 'p');
      expect(result).toEqual([]);
    });

    test('當 selector 為空時應該返回空數組', () => {
      const result = safeQueryElements(document.body, '');
      expect(result).toEqual([]);
    });

    test('當 selector 無效時應該返回空數組並記錄警告', () => {
      const result = safeQueryElements(document.body, '[[invalid');
      expect(result).toEqual([]);
      expect(Logger.warn).toHaveBeenCalled();
    });
  });

  describe('cachedQuery', () => {
    test('應該在無 PerformanceOptimizer 時使用原生 querySelector', () => {
      document.body.innerHTML = '<div id="test">content</div>';
      const result = cachedQuery('#test', document, { single: true });
      expect(result).toBeTruthy();
      expect(result.id).toBe('test');
    });

    test('應該在無 PerformanceOptimizer 時使用原生 querySelectorAll', () => {
      document.body.innerHTML = '<p>1</p><p>2</p>';
      const result = cachedQuery('p', document);
      expect(result).toHaveLength(2);
    });

    test('當 PerformanceOptimizer 可用時應該使用緩存查詢', () => {
      const mockCachedQuery = vi.fn().mockReturnValue(['mock result']);
      globalThis.performanceOptimizer = { cachedQuery: mockCachedQuery };
      globalThis.PerformanceOptimizer = {};

      const result = cachedQuery('.test', document, { single: true });

      expect(mockCachedQuery).toHaveBeenCalledWith('.test', document, { single: true });
      expect(result).toEqual(['mock result']);

      // 清理
      delete globalThis.performanceOptimizer;
      delete globalThis.PerformanceOptimizer;
    });
  });

  describe('expandCollapsibleElements', () => {
    test('應該展開 <details> 元素', async () => {
      document.body.innerHTML = '<details><summary>Title</summary><p>Content</p></details>';

      await expandCollapsibleElements(50);

      const details = document.querySelector('details');
      expect(details.hasAttribute('open')).toBe(true);
    });

    test('應該處理 aria-expanded 控制的元素', async () => {
      document.body.innerHTML = `
        <button aria-expanded="false" aria-controls="content">Toggle</button>
        <div id="content" aria-hidden="true" class="collapsed">Hidden content</div>
      `;

      await expandCollapsibleElements(50);

      const button = document.querySelector('button');
      const content = document.querySelector('#content');

      expect(button.getAttribute('aria-expanded')).toBe('true');
      expect(content.hasAttribute('aria-hidden')).toBe(false);
    });

    test('應該移除 collapsed 類別', async () => {
      document.body.innerHTML = '<div class="collapsed">Content</div>';

      await expandCollapsibleElements(50);

      const div = document.querySelector('div');
      expect(div.classList.contains('collapsed')).toBe(false);
      expect(div.classList.contains('expanded-by-clipper')).toBe(true);
    });

    test('應該處理帶 hidden 屬性的元素', async () => {
      document.body.innerHTML = '<div hidden>This is a lot of content that should be shown</div>';

      await expandCollapsibleElements(50);

      const div = document.querySelector('div');
      expect(div.hasAttribute('hidden')).toBe(false);
    });

    test('應該展開帶有空格變體 display none inline style 的元素', async () => {
      document.body.innerHTML =
        '<div style="display: none;">This is a lot of content that should be shown</div>';

      await expandCollapsibleElements(50);

      const div = document.querySelector('div');
      expect(div.style.display).toBe('');
    });

    test('只記錄文字超過門檻且確實隱藏的元素', async () => {
      document.body.innerHTML = `
        <details id="details"><summary>Summary</summary>Content</details>
        <div id="hidden" hidden>${'a'.repeat(21)}</div>
        <div id="short-hidden" hidden>12345678901234567890</div>
        <div id="visible" style="display: block">${'b'.repeat(21)}</div>
      `;

      const expanded = await expandCollapsibleElements(0);

      expect(expanded.map(element => element.id)).toEqual(['details', 'hidden']);
      expect(document.querySelector('#short-hidden').hasAttribute('hidden')).toBe(true);
      expect(document.querySelector('#visible').style.display).toBe('block');
    });

    test('隱藏元素處理失敗時應記錄警告並繼續處理後續元素', async () => {
      document.body.innerHTML = `
        <div id="broken" hidden>${'a'.repeat(21)}</div>
        <div id="valid" hidden>${'b'.repeat(21)}</div>
      `;
      const broken = document.querySelector('#broken');
      vi.spyOn(broken, 'removeAttribute').mockImplementation(() => {
        throw new Error('Remove hidden failed');
      });

      const expanded = await expandCollapsibleElements(0);

      expect(expanded).toEqual([document.querySelector('#valid')]);
      expect(document.querySelector('#valid').hasAttribute('hidden')).toBe(false);
      expect(Logger.warn).toHaveBeenCalledWith(
        '展開隱藏元素失敗',
        expect.objectContaining({
          action: 'expandCollapsibleElements',
          error: 'Remove hidden failed',
        })
      );
    });

    test('安全查詢失敗時保留先前成功展開的元素', async () => {
      document.body.innerHTML = `
        <details id="details"><summary>Summary</summary>Content</details>
        <div hidden>${'a'.repeat(21)}</div>
      `;
      const originalQuerySelectorAll = document.querySelectorAll.bind(document);
      vi.spyOn(document, 'querySelectorAll').mockImplementation(selector => {
        if (selector === '[style*="display" i], [hidden]') {
          throw new Error('Hidden selector failed');
        }
        return originalQuerySelectorAll(selector);
      });

      const expanded = await expandCollapsibleElements(0);

      expect(expanded).toEqual([document.querySelector('#details')]);
      expect(document.querySelector('#details').hasAttribute('open')).toBe(true);
      expect(Logger.warn).toHaveBeenCalledWith(
        '查詢選擇器失敗',
        expect.objectContaining({
          action: 'safeQueryElements',
          selector: '[style*="display" i], [hidden]',
          error: 'Hidden selector failed',
        })
      );
    });

    test('當發生錯誤時應該返回空數組', async () => {
      const result = await withFailingDocumentQuerySelectorAll(() => expandCollapsibleElements(50));

      expect(result).toEqual([]);
      expect(Logger.warn).toHaveBeenCalled();
    });
  });

  describe('findContentCmsFallback', () => {
    test('應該找到 Drupal 結構的內容', () => {
      document.body.innerHTML = `
        <div class="node__content">
          <div class="field--name-field-image"><img src="test.jpg"></div>
          <div class="field--name-field-body"><p>${'a'.repeat(300)}</p></div>
        </div>
      `;

      const result = findContentCmsFallback();

      expect(result).toBeTruthy();
      expect(result).toContain('img');
    });

    test('應該找到常見 CMS 選擇器的內容', () => {
      document.body.innerHTML = `
        <article class="post-content"><p>${'a'.repeat(300)}</p></article>
      `;

      const result = findContentCmsFallback();

      expect(result).toBeTruthy();
    });

    test('應該找到最大的內容區塊', () => {
      document.body.innerHTML = `
        <main>
          <article>
            <p>${'a'.repeat(400)}</p>
            <p>${'b'.repeat(400)}</p>
          </article>
        </main>
      `;

      const result = findContentCmsFallback();

      expect(result).toBeTruthy();
    });

    test('當無內容時應該返回 null', () => {
      document.body.innerHTML = '<div>short</div>';

      const result = findContentCmsFallback();

      expect(result).toBeNull();
    });
  });

  describe('extractLargestListFallback', () => {
    test.each([
      {
        name: '應該找到最大的列表',
        html: `
          <ul>
            <li>Item 1</li>
            <li>Item 2</li>
            <li>Item 3</li>
            <li>Item 4</li>
            <li>Item 5</li>
          </ul>
        `,
        expectedContent: 'Item 1',
      },
      {
        name: '應該包含前面的標題',
        html: `
          <h2>List Title</h2>
          <ul>
            <li>Item 1</li>
            <li>Item 2</li>
            <li>Item 3</li>
            <li>Item 4</li>
          </ul>
        `,
        expectedContent: 'List Title',
      },
    ])('$name', ({ html, expectedContent }) => {
      document.body.innerHTML = html;

      const result = extractLargestListFallback();

      expect(result).toBeTruthy();
      expect(result).toContain(expectedContent);
    });

    test.each([
      {
        name: '當無列表時應該返回 null',
        html: '<p>No lists here</p>',
      },
      {
        name: '應該過濾太短的列表',
        html: `
          <ul>
            <li>Item 1</li>
            <li>Item 2</li>
          </ul>
        `,
      },
    ])('$name', ({ html }) => {
      document.body.innerHTML = html;

      const result = extractLargestListFallback();

      expect(result).toBeNull();
    });

    test('應該擷取以換行項目符號呈現的類列表容器', () => {
      document.body.innerHTML = `
        <section>
          - Install the extension\r\n
          - Pin the extension\r\n
          - Open the side panel\r\n
          - Save the current page\r\n
          Additional reference text for scoring.
        </section>
      `;

      const result = extractLargestListFallback();

      expect(result).toBeTruthy();
      expect(result).toContain('Install the extension');
      expect(result).toContain('Save the current page');
    });

    test('不應將 list fallback 的 NodeList 候選項目轉成中介陣列', () => {
      document.body.innerHTML = `
        <section>
          - Install the extension
          - Pin the extension
          - Open the side panel
          - Save the current page
        </section>
      `;
      const arrayFromSpy = vi.spyOn(Array, 'from');

      try {
        const result = extractLargestListFallback();

        expect(result).toBeTruthy();
        expect(arrayFromSpy).not.toHaveBeenCalled();
      } finally {
        arrayFromSpy.mockRestore();
      }
    });

    test('當發生錯誤時應該返回 null', async () => {
      const result = await withFailingDocumentQuerySelectorAll(() => extractLargestListFallback());

      expect(result).toBeNull();
      expect(Logger.warn).toHaveBeenCalled();
    });
  });

  describe('parseArticleWithReadability', () => {
    test('應該成功解析文章', () => {
      mockReadabilityParse.mockReturnValue({
        title: 'Test Article',
        content: '<p>Article content here</p>',
      });

      document.body.innerHTML = '<article><p>Content</p></article>';

      const result = parseArticleWithReadability();

      expect(result).toBeTruthy();
      expect(result.title).toBe('Test Article');
      expect(result.content).toContain('Article content');
    });

    test('當 Readability 返回 null 時應該拋出錯誤', () => {
      mockReadabilityParse.mockReturnValue(null);

      expect(() => parseArticleWithReadability()).toThrow('Readability parsing returned no result');
    });

    test('當解析結果無 content 時應該拋出錯誤', () => {
      mockReadabilityParse.mockReturnValue({
        title: 'Title',
        content: null,
      });

      expect(() => parseArticleWithReadability()).toThrow('Parsed article has no valid content');
    });

    test('當解析結果無 title 時應該使用 document.title', () => {
      Object.defineProperty(document, 'title', {
        value: 'Document Title',
        writable: true,
        configurable: true,
      });

      mockReadabilityParse.mockReturnValue({
        title: null,
        content: '<p>Content</p>',
      });

      const result = parseArticleWithReadability();

      expect(result.title).toBe('Document Title');
    });

    test('當 Readability.parse 拋出錯誤時應該重新拋出', () => {
      mockReadabilityParse.mockImplementation(() => {
        throw new Error('Parse error');
      });

      expect(() => parseArticleWithReadability()).toThrow('Readability parsing error: Parse error');
    });
  });

  describe('detectCMS', () => {
    afterEach(() => {
      document.head.innerHTML = '';
      document.body.className = '';
    });

    test('應該檢測到 WordPress (Meta Generator)', () => {
      const meta = document.createElement('meta');
      meta.name = 'generator';
      meta.content = 'WordPress 6.0';
      document.head.append(meta);

      const type = detectCMS();
      expect(type).toBe('wordpress');
    });

    test('應該檢測到 WordPress (Body Class)', () => {
      document.body.className = 'home blog wordpress-site';
      const type = detectCMS();
      expect(type).toBe('wordpress');
    });

    test('當無匹配時應該返回 null', () => {
      const type = detectCMS();
      expect(type).toBeNull();
    });
  });

  describe('parseArticleWithReadability - Error Handling', () => {
    test('當智慧清洗失敗時應該記錄警告並返回原始內容', () => {
      mockReadabilityParse.mockReturnValue({
        title: 'Original Title',
        content: '<p>Original Content</p>',
      });

      // Mock DOMParser to throw error during cleaning phase
      // This requires mocking DOMParser which is global.
      // Since ReadabilityAdapter uses new DOMParser(), we can spy on prototype.
      const parserSpy = vi.spyOn(DOMParser.prototype, 'parseFromString');
      parserSpy.mockImplementation(() => {
        throw new Error('Cleaning Failed');
      });

      const result = parseArticleWithReadability();

      expect(result.content).toBe('<p>Original Content</p>');
      expect(Logger.warn).toHaveBeenCalledWith(
        '智慧清洗過程中發生錯誤，將使用原始解析結果',
        expect.objectContaining({ error: 'Cleaning Failed' })
      );

      parserSpy.mockRestore();
    });
  });
});
