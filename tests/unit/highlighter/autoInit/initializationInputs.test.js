import { vi } from 'vitest';

const mockLogger = {
  debugEnabled: false,
  success: vi.fn(),
  start: vi.fn(),
  ready: vi.fn(),
  info: vi.fn(),
  debug: vi.fn(),
  log: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  getBuffer: vi.fn(() => []),
  addLogToBuffer: vi.fn(),
};
const Logger = mockLogger;

vi.doMock('../../../../scripts/utils/Logger.js', () => ({
  default: mockLogger,
  __esModule: true,
}));

let fetchHighlighterSettings;
let fetchPageStatus;
let resolveStyleMode;

beforeAll(async () => {
  ({ fetchHighlighterSettings, fetchPageStatus, resolveStyleMode } =
    await import('../../../../scripts/highlighter/autoInit/initializationInputs.js'));
});

describe('autoInit/initializationInputs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('resolveStyleMode 應接受有效 highlightStyle', () => {
    expect(resolveStyleMode({ highlightStyle: 'underline' })).toBe('underline');
    expect(Logger.warn).not.toHaveBeenCalled();
  });

  test('resolveStyleMode 應回退無效 highlightStyle 並記錄 warning', () => {
    expect(resolveStyleMode({ highlightStyle: 'invalid-style' })).toBe('background');

    expect(Logger.warn).toHaveBeenCalledWith(
      '[Highlighter] highlightStyle 設定值無效',
      expect.objectContaining({
        action: 'initializeExtension',
        value: 'invalid-style',
      })
    );
  });

  test('fetchPageStatus 應用 check page status action 呼叫 runtime', async () => {
    const pageStatus = { isSaved: true, stableUrl: 'https://example.com' };
    const sendMessage = vi.fn().mockResolvedValue(pageStatus);
    const globalScope = {
      chrome: {
        runtime: { sendMessage },
      },
    };

    await expect(fetchPageStatus({ globalScope })).resolves.toBe(pageStatus);
    expect(sendMessage).toHaveBeenCalledWith({ action: 'checkPageStatus' });
  });

  test('fetchPageStatus 應在 runtime 不可用或失敗時回傳 null', async () => {
    await expect(fetchPageStatus({ globalScope: {} })).resolves.toBeNull();

    const error = new Error('runtime unavailable');
    const globalScope = {
      chrome: {
        runtime: {
          sendMessage: vi.fn().mockRejectedValue(error),
        },
      },
    };

    await expect(fetchPageStatus({ globalScope })).resolves.toBeNull();
    expect(Logger.warn).toHaveBeenCalledWith(
      '[Highlighter] checkPageStatus 失敗',
      expect.objectContaining({
        action: 'checkPageStatus',
        error: error.message,
      })
    );
  });

  test('fetchHighlighterSettings 應讀取 style 與 rail 設定並在缺失時回傳空物件', async () => {
    const settings = { highlightStyle: 'background', floatingRailEnabled: false };
    const get = vi.fn().mockResolvedValue(settings);
    const globalScope = {
      chrome: {
        storage: {
          sync: { get },
        },
      },
    };

    await expect(fetchHighlighterSettings({ globalScope })).resolves.toBe(settings);
    expect(get).toHaveBeenCalledWith(['highlightStyle', 'floatingRailEnabled']);
    await expect(fetchHighlighterSettings({ globalScope: {} })).resolves.toEqual({});
  });

  test('fetchHighlighterSettings 應在讀取失敗時回傳空物件並記錄 warning', async () => {
    const error = new Error('sync unavailable');
    const globalScope = {
      chrome: {
        storage: {
          sync: {
            get: vi.fn().mockRejectedValue(error),
          },
        },
      },
    };

    await expect(fetchHighlighterSettings({ globalScope })).resolves.toEqual({});
    expect(Logger.warn).toHaveBeenCalledWith(
      '[Highlighter] 載入設定失敗',
      expect.objectContaining({
        action: 'initializeExtension',
        error: error.message,
      })
    );
  });
});
