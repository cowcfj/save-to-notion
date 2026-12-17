/**
 * NotionService 並行請求隔離測試
 * 驗證不同 API Key 的請求不會互相干擾 (修復競態條件)
 */

import { vi } from 'vitest';

const mockGetActiveNotionToken = vi.fn();
const mockRefreshOAuthToken = vi.fn();
const mockClientImplementation = config => {
  return {
    auth: config.auth,
    request: vi.fn().mockResolvedValue({ success: true }),
    search: vi.fn().mockResolvedValue({ results: [], next_cursor: null }),
    pages: {
      retrieve: vi.fn().mockResolvedValue({ archived: false }),
    },
    blocks: {
      children: {
        list: vi.fn().mockResolvedValue({ results: [] }),
        append: vi.fn().mockResolvedValue({ results: [] }),
      },
    },
    databases: {
      retrieve: vi.fn().mockResolvedValue({ properties: {} }),
      query: vi.fn().mockResolvedValue({ results: [] }),
    },
  };
};
const mockClientConstructor = vi.fn(
  class {
    constructor(config) {
      return mockClientImplementation(config);
    }
  }
);

vi.doMock('../../../../scripts/utils/notionAuth.js', () => ({
  getActiveNotionToken: mockGetActiveNotionToken,
  refreshOAuthToken: mockRefreshOAuthToken,
}));

// Mock Notion SDK
vi.doMock('@notionhq/client', () => ({
  Client: mockClientConstructor,
}));

let NotionService;
let Client;
let getActiveNotionToken;
let refreshOAuthToken;

beforeAll(async () => {
  ({ NotionService } = await import('../../../../scripts/background/services/NotionService.js'));
  ({ Client } = await import('@notionhq/client'));
  ({ getActiveNotionToken, refreshOAuthToken } =
    await import('../../../../scripts/utils/notionAuth.js'));
});

describe('NotionService Race Condition Fix Verification', () => {
  let service;
  let mockLogger;

  beforeEach(() => {
    mockLogger = {
      log: vi.fn(),
      debug: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      success: vi.fn(),
    };

    // 建立服務實例（預設使用 Key A）
    service = new NotionService({
      apiKey: 'KEY_A',
      logger: mockLogger,
    });

    // 重置 Mock
    Client.mockClear();
  });

  it('並行請求應該使用各自獨立的 API Key (Scoped Client)', async () => {
    // 啟動兩個並行請求，使用不同的 API Key
    const p1 = service.search({ query: 'test1' }, { apiKey: 'KEY_B' });
    const p2 = service.checkPageExists('page-123', { apiKey: 'KEY_C' });
    const p3 = service.search({ query: 'test3' }); // 使用預設 KEY_A

    await Promise.all([p1, p2, p3]);

    // 驗證創建了多個 Client 實例
    // 1. KEY_B (search scoped)
    // 2. KEY_C (checkPageExists scoped)
    // 3. KEY_A (雖然在 constructor 建立過一次，但 search 可能會再建立一次，具體取決於實現)

    // 檢查 Client 實例的 auth
    const auths = Client.mock.calls.map(call => call[0].auth);

    expect(auths).toContain('KEY_B'); // p1 使用了 KEY_B
    expect(auths).toContain('KEY_C'); // p2 使用了 KEY_C

    // 獲取所有創建的 mock 實例
    const mockInstances = Client.mock.results.map(r => r.value);

    // 找到對應 KEY_B 的實例
    const instanceB = mockInstances.find(i => i.auth === 'KEY_B');
    expect(instanceB.search).toHaveBeenCalled();

    // 找到對應 KEY_C 的實例
    const instanceC = mockInstances.find(i => i.auth === 'KEY_C');
    expect(instanceC.pages.retrieve).toHaveBeenCalledWith(
      expect.objectContaining({
        page_id: 'page-123',
      })
    );

    // 驗證預設實例也被使用
    // 由於 NotionService 復用構造函數中創建的 client (KEY_A)，因此這裡不會有新的 Client 實例產生
    const newInstanceA = mockInstances.find(i => i.auth === 'KEY_A');
    expect(newInstanceA).toBeUndefined();

    // 直接驗證 service.client (預設實例) 是否被調用
    expect(service.client).toBeDefined();
    expect(service.client.auth).toBe('KEY_A');
    expect(service.client.search).toHaveBeenCalled();
  });

  it('refresh 流程不應該破壞既有 scoped client 隔離', async () => {
    // 預設全域 apiKey 為 KEY_A (在 beforeEach 初始化)
    expect(service.apiKey).toBe('KEY_A');

    const unauthorizedError = new Error('Unauthorized');
    unauthorizedError.status = 401;

    vi.spyOn(service, '_executeWithRetry')
      .mockRejectedValueOnce(unauthorizedError)
      .mockResolvedValueOnce({ ok: true });

    getActiveNotionToken.mockResolvedValueOnce({
      token: 'KEY_SCOPED_OLD',
      mode: 'oauth',
    });
    refreshOAuthToken.mockResolvedValueOnce('KEY_SCOPED_NEW');

    // 觸發使用 scoped client 的 retry
    await service._callNotionApiWithRetry(vi.fn(), {
      apiKey: 'KEY_SCOPED_OLD',
      label: 'ScopedClientTest',
    });

    // 驗證全域的 apiKey 皆不受影響
    expect(service.apiKey).toBe('KEY_A');
    // 如果 client 已經實例化，驗證其 auth 也不變
    if (service.client) {
      expect(service.client.auth).toBe('KEY_A');
    }
  });
});
