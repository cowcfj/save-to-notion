/**
 * @vitest-environment jsdom
 */

/**
 * Highlighter Index (scripts/highlighter/index.js) 單元測試
 *
 * 測試 Highlighter 入口點的各種功能：
 * - initHighlighter
 * - setupHighlighter
 * - 全局 API 設置
 * - Chrome runtime message 監聽
 */

import { registerHighlighterMocks } from './helpers/highlighterIndexMocks.cjs';

// Mock Logger
const mockLogger = {
  log: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  debug: vi.fn(),
};
globalThis.Logger = mockLogger;

// Mock Chrome API
const mockChrome = {
  runtime: {
    onMessage: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
    sendMessage: vi.fn((_msg, callback) => {
      if (callback) {
        callback({});
      }
    }),
    lastError: null,
  },
};
globalThis.chrome = mockChrome;

// Mock HighlightManager
const mockManager = {
  initialize: vi.fn().mockResolvedValue(),
  setDependencies: vi.fn(),
  enable: vi.fn(),
  disable: vi.fn(),
  toggle: vi.fn(),
  colorChange: vi.fn(),
  collect: vi.fn().mockReturnValue([]),
  collectHighlightsForNotion: vi.fn().mockReturnValue([]),
  clearAll: vi.fn(),
  getCount: vi.fn().mockReturnValue(5),
  exportHighlights: vi.fn().mockReturnValue([]),
  importHighlights: vi.fn(),
  isEnabled: false,
  initializationComplete: Promise.resolve(),
};

// Mock HighlightStorage
const mockStorage = {
  restore: vi.fn(),
};

const registerWindowAPIMock = mountWindowAPI => {
  const windowAPIModuleMock = {
    mountWindowAPI,
  };

  vi.doMock('../../../scripts/highlighter/windowAPI.js', () => windowAPIModuleMock);
};

describe('Highlighter Index', () => {
  let initHighlighter = null;
  let highlighterModule = null;

  beforeEach(async () => {
    vi.clearAllMocks();

    // 清除全局 HighlighterV2
    delete globalThis.HighlighterV2;
    delete globalThis.notionHighlighter;
    delete globalThis.initHighlighter;
    delete globalThis.collectHighlights;
    delete globalThis.clearPageHighlights;

    // 重新載入模組
    vi.resetModules();

    // 重新設置 mock
    globalThis.Logger = mockLogger;
    globalThis.chrome = mockChrome;
    registerHighlighterMocks({ vi, mockManager, mockStorage });

    // 載入模組
    highlighterModule = await import('../../../scripts/highlighter/index.js');
    initHighlighter = highlighterModule.initHighlighter;
  });

  afterEach(() => {
    delete globalThis.HighlighterV2;
    delete globalThis.notionHighlighter;
    delete globalThis.initHighlighter;
    delete globalThis.collectHighlights;
    delete globalThis.clearPageHighlights;
  });

  describe('initHighlighter', () => {
    test('應該創建 HighlightManager 並初始化', async () => {
      const manager = await initHighlighter();

      expect(manager).toBeDefined();
      expect(mockManager.initialize).toHaveBeenCalled();
    });
  });

  describe('setupHighlighter', () => {
    beforeEach(() => {
      highlighterModule.setupHighlighter();
    });

    test('應該設置 window.HighlighterV2', () => {
      expect(globalThis.HighlighterV2).toBeDefined();
    });

    test('window.HighlighterV2 應該包含所有必要的屬性', () => {
      expect(typeof globalThis.HighlighterV2.init).toBe('function');
      expect(typeof globalThis.HighlighterV2.getInstance).toBe('function');
      expect(globalThis.HighlighterV2.getToolbar).toBeUndefined();
    });

    test('應該設置 window.notionHighlighter 兼容層', () => {
      expect(globalThis.notionHighlighter).toBeDefined();
    });

    test('notionHighlighter 應該包含兼容方法', () => {
      expect(typeof globalThis.notionHighlighter.show).toBe('function');
      expect(typeof globalThis.notionHighlighter.hide).toBe('function');
      expect(typeof globalThis.notionHighlighter.toggle).toBe('function');
      expect(typeof globalThis.notionHighlighter.isActive).toBe('function');
      expect(typeof globalThis.notionHighlighter.collectHighlights).toBe('function');
      expect(typeof globalThis.notionHighlighter.clearAll).toBe('function');
      expect(typeof globalThis.notionHighlighter.getCount).toBe('function');
    });
  });

  describe('全局函數別名', () => {
    beforeEach(() => {
      highlighterModule.setupHighlighter();
    });

    test('window.initHighlighter 應該可用', () => {
      expect(typeof globalThis.initHighlighter).toBe('function');
    });

    test('window.collectHighlights 應該可用', () => {
      expect(typeof globalThis.collectHighlights).toBe('function');
    });

    test('window.clearPageHighlights 應該可用', () => {
      expect(typeof globalThis.clearPageHighlights).toBe('function');
    });
  });

  describe('notionHighlighter 兼容層方法', () => {
    beforeEach(() => {
      // 手動調用 setupHighlighter 以確保 notionHighlighter 被初始化
      highlighterModule.setupHighlighter();
    });

    test('collectHighlights() 應該調用 manager.collectHighlightsForNotion()', async () => {
      const result = await globalThis.notionHighlighter.collectHighlights();
      expect(mockManager.collectHighlightsForNotion).toHaveBeenCalled();
      expect(result).toEqual([]);
    });

    test('clearAll() 應該調用 manager.clearAll()', async () => {
      await globalThis.notionHighlighter.clearAll();
      expect(mockManager.clearAll).toHaveBeenCalled();
    });

    test('getCount() 應該調用 manager.getCount()', async () => {
      const count = await globalThis.notionHighlighter.getCount();
      expect(mockManager.getCount).toHaveBeenCalled();
      expect(count).toBe(5);
    });
  });

  describe('setupHighlighter Edge Cases', () => {
    test('能正常初始化並傳遞正確參數，包含掛載別名函數', async () => {
      vi.resetModules();
      try {
        const mountWindowAPI = vi.fn();
        registerHighlighterMocks({ vi, mockManager, mockStorage });
        registerWindowAPIMock(mountWindowAPI);
        const indexMock = await import('../../../scripts/highlighter/index.js');

        const { setupHighlighter } = indexMock;
        setupHighlighter({ skipRestore: true });

        expect(mountWindowAPI).toHaveBeenCalled();

        const mountOptions = mountWindowAPI.mock.calls[0][0];
        const funcs = mountOptions.fns;

        funcs.init();
        expect(mountWindowAPI).toHaveBeenCalledTimes(2);
      } finally {
        vi.doUnmock('../../../scripts/highlighter/windowAPI.js');
        vi.resetModules();
      }
    });
  });
});
