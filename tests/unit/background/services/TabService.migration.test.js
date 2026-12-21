/**
 * TabService.migration.test.js
 *
 * 專門用於測試 TabService 中注入頁面的遷移腳本 (_migrationScript)。
 *
 * Vitest 相容性說明：
 * - 設置 vitest-environment-options url 讓 JSDOM 的 location.href 對應正確域名
 * - 在各測試中直接用 localStorage.setItem/clear 操作真實 JSDOM localStorage
 * - 不使用 delete globalThis.location（會破壞 JSDOM window，導致 localStorage 失效）
 *
 * @vitest-environment jsdom
 * @vitest-environment-options {"url": "https://example.com/page"}
 */

import {
  createTabService,
  loadedTabServiceModules,
  mockInjectionService,
  mockLogger,
  resetTabServiceTestState,
} from './tabServiceTestHarness.js';

const BASE_URL = 'https://example.com/page';

describe('TabService Migration Script', () => {
  let _migrationScript = null;

  beforeEach(() => {
    ({ _migrationScript } = loadedTabServiceModules);
    localStorage.clear();
    globalThis.history.pushState({}, 'Base', BASE_URL);

    globalThis.chrome = {
      runtime: {
        getManifest: vi.fn().mockReturnValue({ version_name: '1.0.0-prod' }),
      },
    };

    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    localStorage.clear();
    globalThis.history.pushState({}, 'Base', BASE_URL);
    vi.restoreAllMocks();
  });

  test('應該在無數據時返回 migrated: false', () => {
    const result = _migrationScript([]);
    expect(result).toEqual({ migrated: false });
  });

  test('應該能找到精確匹配的 key 並遷移數據', () => {
    const url = 'https://example.com/page';
    const key = `highlights_${url}`;
    const data = [{ text: 'test' }];
    localStorage.setItem(key, JSON.stringify(data));

    const result = _migrationScript([]);

    expect(result).toEqual({ migrated: true, data, foundKey: key });
    expect(localStorage.getItem(key)).toBeNull();
  });

  test('應該正確移除 tracking params 並匹配標準化 URL', () => {
    globalThis.history.pushState({}, 'Tracking', 'https://example.com/page?utm_source=fb&id=123');
    const key = 'highlights_https://example.com/page?id=123';
    const data = [{ text: 'tracking-test' }];
    localStorage.setItem(key, JSON.stringify(data));

    const result = _migrationScript(['utm_source']);

    expect(result).toEqual({ migrated: true, data, foundKey: key });
    expect(localStorage.getItem(key)).toBeNull();
  });

  test('應該能通過遍歷找到 highlights_ 開頭的 key (Fallback)', () => {
    const key = 'highlights_https://example.com/old-page';
    const data = [{ text: 'old-data' }];
    localStorage.setItem(key, JSON.stringify(data));

    const result = _migrationScript([]);

    expect(result).toEqual({ migrated: true, data, foundKey: key });
    expect(localStorage.getItem(key)).toBeNull();
  });

  test('當 malformed 與同源可解析 key 共存時，應優先遷移同源可解析 key', () => {
    globalThis.history.pushState({}, 'Same Origin', 'https://example.com/page');

    const malformedKey = 'highlights_not-a-valid-url%%';
    const malformedData = [{ text: 'legacy-malformed' }];
    localStorage.setItem(malformedKey, JSON.stringify(malformedData));

    const sameOriginKey = 'highlights_https://example.com/preferred';
    const sameOriginData = [{ text: 'preferred-same-origin' }];
    localStorage.setItem(sameOriginKey, JSON.stringify(sameOriginData));

    const result = _migrationScript([]);

    expect(result).toEqual({ migrated: true, data: sameOriginData, foundKey: sameOriginKey });
    expect(localStorage.getItem(sameOriginKey)).toBeNull();
    expect(localStorage.getItem(malformedKey)).toBe(JSON.stringify(malformedData));
  });

  test('後備方案不應遷移其他域名的 highlights（安全修復驗證）', () => {
    // 當前 location 是 example.com，key 屬於 other.com — 不應被遷移
    const key = 'highlights_https://other.com/page';
    const data = [{ text: 'wrong-site' }];
    localStorage.setItem(key, JSON.stringify(data));

    const result = _migrationScript([]);

    expect(result).toEqual({ migrated: false });
    expect(localStorage.getItem(key)).toBe(JSON.stringify(data));
  });

  test('後備方案應跳過非 highlights_ 開頭的 key', () => {
    localStorage.setItem('other_key', 'some-data');
    const legacyKey = 'highlights_old-page';
    const data = [{ text: 'legacy-data' }];
    localStorage.setItem(legacyKey, JSON.stringify(data));

    const result = _migrationScript([]);

    expect(result).toEqual({ migrated: true, data, foundKey: legacyKey });
    expect(localStorage.getItem(legacyKey)).toBeNull();
    // other_key 應該不被修改
    expect(localStorage.getItem('other_key')).toBe('some-data');
  });

  test('當 URL 解析失敗時 (getCurrentOrigin catch)，應安全回退到 legacy key', () => {
    const originalURL = globalThis.URL;
    globalThis.URL = vi.fn(
      class {
        constructor() {
          throw new TypeError('Invalid URL');
        }
      }
    );

    const legacyKey = 'highlights_legacy-key';
    const data = [{ text: 'legacy-data' }];
    localStorage.setItem(legacyKey, JSON.stringify(data));

    try {
      const result = _migrationScript([]);
      expect(result).toEqual({ migrated: true, data, foundKey: legacyKey });
    } finally {
      globalThis.URL = originalURL;
    }
  });

  test('應該能處理 JSON 解析錯誤', () => {
    const key = 'highlights_https://example.com/page';
    localStorage.setItem(key, 'invalid-json');

    const result = _migrationScript([]);

    expect(result).toEqual({ migrated: false });
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('Parse error'),
      expect.any(Object)
    );
  });

  test('應處理 trailing slash', () => {
    globalThis.history.pushState({}, 'Slash', 'https://example.com/test/');
    localStorage.setItem('highlights_https://example.com/test', '[{"text":"hi"}]');

    const result = _migrationScript([]);

    expect(result.migrated).toBe(true);
  });

  test('應處理 normalize 拋出例外', () => {
    globalThis.history.pushState({}, 'Test', 'https://example.com/test');
    localStorage.setItem('highlights_https://example.com/test', '[{"text":"hi"}]');

    const originalURL = globalThis.URL;
    try {
      globalThis.URL = vi.fn(
        class {
          constructor() {
            throw new Error('mock error');
          }
        }
      );

      const result = _migrationScript([]);

      expect(result.migrated).toBe(true);
    } finally {
      globalThis.URL = originalURL;
    }
  });

  test('應處理取得的 raw 資料為 falsy 的情況', () => {
    globalThis.history.pushState({}, 'Test', 'https://example.com/test');
    localStorage.setItem('highlights_https://example.com/test', '');

    const result = _migrationScript([]);

    expect(result.migrated).toBe(false);
  });

  test('應找不到 key 時返回 migrated: false', () => {
    const result = _migrationScript(['utm_source']);

    expect(result.migrated).toBe(false);
  });

  test('應成功遷移資料 (Highlights_ 開頭)', () => {
    localStorage.setItem('highlights_https://example.com/test', JSON.stringify([{ text: 'hi' }]));

    const result = _migrationScript(['utm_source']);

    expect(result.migrated).toBe(true);
    expect(result.data[0].text).toBe('hi');
    expect(localStorage.getItem('highlights_https://example.com/test')).toBeNull();
  });

  test('應成功遷移資料 (Fallback 遍歷)', () => {
    globalThis.history.pushState({}, 'Other', 'https://example.com/other');
    localStorage.setItem('highlights_some-old-key', JSON.stringify([{ text: 'hi2' }]));

    const result = _migrationScript([]);

    expect(result.migrated).toBe(true);
    expect(result.data[0].text).toBe('hi2');
  });

  test('解析錯誤應被捕捉並返回 false', () => {
    localStorage.setItem('highlights_https://example.com/test', 'invalid-json');

    const result = _migrationScript(['utm_source']);

    expect(result.migrated).toBe(false);
    expect(console.error).toHaveBeenCalled();
  });

  test('異常應被捕獲並返回 false', () => {
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('simulate error');
    });

    const result = _migrationScript(['utm_source']);

    expect(result.migrated).toBe(false);
    expect(result.error).toBeDefined();
    getItemSpy.mockRestore();
  });
});

describe('TabService legacy migration wrapper', () => {
  let service = null;

  beforeEach(() => {
    resetTabServiceTestState();
    service = createTabService();
  });

  it('skips migration when normalized URL or storage key is missing', async () => {
    await service.migrateLegacyHighlights(1, '', 'highlights_https://example.com');
    await service.migrateLegacyHighlights(1, 'https://example.com', '');

    expect(mockLogger.warn).toHaveBeenCalledWith(
      'Skipping legacy migration: missing normalized URL or storage key'
    );
    expect(chrome.tabs.get).not.toHaveBeenCalled();
    expect(mockInjectionService.injectWithResponse).not.toHaveBeenCalled();
  });

  it('skips non-http URL migration with sanitized context', async () => {
    await service.migrateLegacyHighlights(1, 'file:///Users/me/private.html?token=secret', 'key');

    expect(mockLogger.warn).toHaveBeenCalledWith(
      'Skipping legacy migration for non-http URL:',
      expect.objectContaining({
        normUrl: 'file://[local-file]',
      })
    );
    expect(chrome.tabs.get).not.toHaveBeenCalled();
  });

  it.each([
    ['missing tab', null],
    ['chrome error tab', { id: 1, url: 'chrome-error://chromewebdata/' }],
  ])('skips injection for invalid migration target: %s', async (_name, tab) => {
    chrome.tabs.get.mockResolvedValue(tab);

    await service.migrateLegacyHighlights(
      1,
      'https://example.com',
      'highlights_https://example.com'
    );

    expect(mockLogger.info).toHaveBeenCalledWith(
      '[TabService] Skipping migration: tab is invalid or showing error page'
    );
    expect(mockInjectionService.injectWithResponse).not.toHaveBeenCalled();
  });

  it('persists migrated response and injects highlight restore', async () => {
    const migratedData = [{ id: 'migrated-highlight', text: 'hello' }];
    chrome.tabs.get.mockResolvedValue({ id: 1, url: 'https://example.com' });
    mockInjectionService.injectWithResponse.mockResolvedValue({
      migrated: true,
      data: migratedData,
    });

    await service.migrateLegacyHighlights(
      1,
      'https://example.com',
      'highlights_https://example.com'
    );

    expect(chrome.storage.local.set).toHaveBeenCalledWith({
      'highlights_https://example.com': migratedData,
    });
    expect(mockInjectionService.injectHighlightRestore).toHaveBeenCalledWith(1);
    expect(mockLogger.success).toHaveBeenCalledWith(
      '[TabService] Legacy highlights migrated successfully',
      expect.objectContaining({ action: 'injectRestoreScript' })
    );
  });

  it('logs warning when migration script reports an error response', async () => {
    chrome.tabs.get.mockResolvedValue({ id: 1, url: 'https://example.com' });
    mockInjectionService.injectWithResponse.mockResolvedValue({
      migrated: false,
      error: 'parse failed',
    });

    await service.migrateLegacyHighlights(
      1,
      'https://example.com',
      'highlights_https://example.com'
    );

    expect(mockLogger.warn).toHaveBeenCalledWith('[TabService] Migration script reported error:', {
      error: 'parse failed',
    });
  });

  it('logs recoverable injection errors as warnings', async () => {
    chrome.tabs.get.mockResolvedValue({ id: 1, url: 'https://example.com' });
    mockInjectionService.injectWithResponse.mockRejectedValue(new Error('Cannot access contents'));

    await service.migrateLegacyHighlights(
      1,
      'https://example.com',
      'highlights_https://example.com'
    );

    expect(mockLogger.warn).toHaveBeenCalledWith(
      '[TabService] Migration skipped due to recoverable error:',
      expect.objectContaining({ error: 'Cannot access contents' })
    );
  });

  it('logs fatal injection errors as errors', async () => {
    const fatalError = new Error('Unexpected injection failure');
    chrome.tabs.get.mockResolvedValue({ id: 1, url: 'https://example.com' });
    mockInjectionService.injectWithResponse.mockRejectedValue(fatalError);

    await service.migrateLegacyHighlights(
      1,
      'https://example.com',
      'highlights_https://example.com'
    );

    expect(mockLogger.error).toHaveBeenCalledWith('[TabService] Fatal migration error', {
      error: fatalError,
    });
  });
});
