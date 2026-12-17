/**
 * @vitest-environment jsdom
 */

/**
 * 測試 initHighlighter 的 skipRestore 參數傳遞
 *
 * 驗證 options.skipRestore 是否正確傳遞給 HighlightManager.initialize()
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

// Mock HighlightManager with initialize spy
const mockInitialize = vi.fn().mockResolvedValue();
const mockManager = {
  initialize: mockInitialize,
  setDependencies: vi.fn(),
  initializationComplete: Promise.resolve(),
};

// Mock HighlightStorage
const mockStorage = {
  restore: vi.fn(),
};

describe('initHighlighter skipRestore 參數傳遞', () => {
  let initHighlighter;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.resetModules();

    // 重新設置 mock
    globalThis.Logger = mockLogger;
    globalThis.chrome = mockChrome;
    registerHighlighterMocks({ vi, mockManager, mockStorage });

    // 載入模組
    const highlighterModule = await import('../../../scripts/highlighter/index.js');
    initHighlighter = highlighterModule.initHighlighter;
  });

  test('當 skipRestore=true 時，應傳遞 true 給 manager.initialize()', async () => {
    await initHighlighter({ skipRestore: true });

    expect(mockInitialize).toHaveBeenCalledWith(true);
  });

  test('當 skipRestore=false 時，應傳遞 false 給 manager.initialize()', async () => {
    await initHighlighter({ skipRestore: false });

    expect(mockInitialize).toHaveBeenCalledWith(false);
  });

  test('當未提供 skipRestore 時，應傳遞 undefined 給 manager.initialize()（依賴預設值）', async () => {
    await initHighlighter({});

    expect(mockInitialize).toHaveBeenCalledWith(undefined);
  });

  test('當未提供 options 時，應傳遞 undefined 給 manager.initialize()（依賴預設值）', async () => {
    await initHighlighter();

    expect(mockInitialize).toHaveBeenCalledWith(undefined);
  });
});
