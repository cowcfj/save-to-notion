/**
 * @vitest-environment jsdom
 */
import { vi } from 'vitest';
import Logger from '../../../scripts/utils/Logger.js';

const mockPopulateDataSources = vi.fn();
const mockConstructor = vi.fn(function () {
  this.populateDataSources = mockPopulateDataSources;
});

vi.doMock('../../../pages/options/SearchableDatabaseSelector.js', () => ({
  SearchableDatabaseSelector: mockConstructor,
}));

let DataSourceManager;
let UIManager;

// Mock chrome API
globalThis.chrome = {
  runtime: {
    sendMessage: vi.fn(),
    lastError: null,
  },
};

describe('DataSourceManager Messaging Error Handling', () => {
  let dataSourceManager;
  let mockUiManager;

  beforeAll(async () => {
    const dsmModule = await import('../../../pages/options/DataSourceManager.js');
    DataSourceManager = dsmModule.DataSourceManager;
    const uimModule = await import('../../../pages/options/UIManager.js');
    UIManager = uimModule.UIManager;
  });

  beforeEach(() => {
    vi.spyOn(Logger, 'info').mockImplementation(() => {});
    vi.spyOn(Logger, 'error').mockImplementation(() => {});
    vi.spyOn(Logger, 'warn').mockImplementation(() => {});
    vi.spyOn(Logger, 'debug').mockImplementation(() => {});
    vi.spyOn(Logger, 'start').mockImplementation(() => {});
    vi.spyOn(Logger, 'success').mockImplementation(() => {});
    vi.spyOn(Logger, 'ready').mockImplementation(() => {});

    globalThis.chrome.runtime.lastError = null;
    globalThis.chrome.runtime.sendMessage.mockReset();

    mockUiManager = new UIManager();
    mockUiManager.showStatus = vi.fn();
    dataSourceManager = new DataSourceManager(mockUiManager, () => 'test-api-key');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('_fetchFromNotion 應該正確處理 chrome.runtime.lastError', async () => {
    const mockError = { message: 'Background script not ready' };

    // 模擬 sendMessage 失敗並設置 lastError
    globalThis.chrome.runtime.sendMessage.mockImplementation((message, callback) => {
      globalThis.chrome.runtime.lastError = mockError;
      callback(undefined);
    });

    const apiKey = 'test-key';
    const params = { query: 'test' };

    const response = await dataSourceManager._fetchFromNotion(apiKey, params);

    expect(response).toEqual({
      success: false,
      error: 'Background script not ready',
    });
    expect(globalThis.chrome.runtime.sendMessage).toHaveBeenCalled();
  });

  test('_fetchFromNotion 在沒有錯誤時應該回傳正常回應', async () => {
    const mockResponse = { success: true, data: { results: [] } };

    globalThis.chrome.runtime.sendMessage.mockImplementation((message, callback) => {
      globalThis.chrome.runtime.lastError = null;
      callback(mockResponse);
    });

    const response = await dataSourceManager._fetchFromNotion('key', {});

    expect(response).toEqual(mockResponse);
    expect(globalThis.chrome.runtime.lastError).toBeNull();
  });

  describe('_handleLoadFailure Security', () => {
    test('不應該直接顯示原始的物件錯誤訊息 (防止資訊洩漏)', () => {
      const rawError = {
        code: 'unauthorized',
        message: 'Internal details with API key secret_123',
      };
      const response = { success: false, error: rawError };

      dataSourceManager._handleLoadFailure(response, null, false);

      // 驗證 showStatus 呼叫的內容不包含原始的敏感訊息
      expect(mockUiManager.showStatus).toHaveBeenCalledWith(
        expect.not.stringContaining('secret_123'),
        'error'
      );

      // 應該顯示經過翻譯或清理後的訊息
      expect(mockUiManager.showStatus).toHaveBeenCalledWith(
        expect.stringContaining('失敗'),
        'error'
      );
    });
  });
});
