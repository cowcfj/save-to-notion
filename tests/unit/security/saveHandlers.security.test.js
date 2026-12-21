import { vi } from 'vitest';

let createSaveHandlers;
let getActiveNotionToken;
let validateInternalRequest;

// Mocks
const mockNotionService = {
  createPage: vi.fn(),
  checkPageExists: vi.fn(),
  updateHighlightsSection: vi.fn(),
  refreshPageContent: vi.fn(),
  buildPageData: vi.fn().mockReturnValue({ pageData: {}, validBlocks: [] }),
};

const mockStorageService = {
  getConfig: vi.fn(),
  setSavedPageData: vi.fn(),
  getSavedPageData: vi.fn(),
  clearPageState: vi.fn(),
};

const mockInjectionService = {
  injectHighlighter: vi.fn(),
  collectHighlights: vi.fn().mockResolvedValue([]),
  inject: vi.fn(),
};

const mockPageContentService = {
  extractContent: vi
    .fn()
    .mockResolvedValue({ extractionStatus: 'success', title: 'Test Page', blocks: [] }),
};

const mockTabService = {
  getPreloaderData: vi.fn().mockResolvedValue(null),
  confirmRemotePageMissing: vi
    .fn()
    .mockReturnValue({ shouldDelete: false, deletionPending: false }),
  resetRemotePageMissingState: vi
    .fn()
    .mockReturnValue({ shouldDelete: false, deletionPending: false }),
  consumeDeletionConfirmation: vi
    .fn()
    .mockReturnValue({ shouldDelete: false, deletionPending: false }),
  resolveTabUrl: vi.fn().mockImplementation((_tabId, url) => ({
    stableUrl: url,
    originalUrl: url,
    migrated: false,
  })),
};

const mockMigrationService = {
  migrateStorageKey: vi.fn().mockResolvedValue(false),
};
const mockLogger = {
  log: vi.fn(),
  debug: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
  start: vi.fn(),
  ready: vi.fn(),
};

const securityUtilsMock = {
  validateInternalRequest: vi.fn(),
  validateContentScriptRequest: vi.fn(),
  isValidNotionUrl: vi.fn().mockReturnValue(true),
  sanitizeUrlForLogging: vi.fn(url => url),
  normalizeUrl: vi.fn(url => url),
};

const apiErrorSanitizerMock = {
  sanitizeApiError: vi.fn(err => err),
};

const notionAuthMock = {
  getActiveNotionToken: vi.fn(),
  ensureNotionApiKey: vi.fn(),
};

vi.doMock('../../../scripts/utils/securityUtils.js', () => securityUtilsMock);
vi.doMock('../../../scripts/utils/ApiErrorSanitizer.js', () => apiErrorSanitizerMock);
vi.doMock('../../../scripts/utils/notionAuth.js', () => notionAuthMock);

beforeAll(async () => {
  ({ createSaveHandlers } = await import('../../../scripts/background/handlers/saveHandlers.js'));
  ({ getActiveNotionToken } = await import('../../../scripts/utils/notionAuth.js'));
  ({ validateInternalRequest } = await import('../../../scripts/utils/securityUtils.js'));
});

describe('saveHandlers Security Verification', () => {
  let handlers;
  let originalChrome;
  let originalLogger;

  beforeEach(() => {
    originalChrome = globalThis.chrome;
    originalLogger = globalThis.Logger;
    globalThis.Logger = mockLogger;
    mockNotionService.createPage.mockResolvedValue({
      success: true,
      pageId: 'test-page-id',
      url: 'https://notion.so/test-page-id',
    });
    mockNotionService.checkPageExists.mockResolvedValue(false);
    handlers = createSaveHandlers({
      notionService: mockNotionService,
      storageService: mockStorageService,
      injectionService: mockInjectionService,
      pageContentService: mockPageContentService,
      tabService: mockTabService,
      migrationService: mockMigrationService,
    });

    vi.clearAllMocks();
    getActiveNotionToken.mockResolvedValue({ token: 'TRUSTED_STORAGE_KEY', mode: 'manual' });

    // Default trusted internal request
    validateInternalRequest.mockReturnValue(null);
  });

  afterEach(() => {
    globalThis.chrome = originalChrome;
    globalThis.Logger = originalLogger;
  });

  describe('savePage', () => {
    it('should reject requests that fail internal validation', async () => {
      // Setup validation failure
      const mockError = { success: false, error: 'Unauthorized' };
      validateInternalRequest.mockReturnValue(mockError);

      const sendResponse = vi.fn();
      const sender = { id: 'untrusted-sender' };
      const request = { action: 'savePage' };

      await handlers.savePage(request, sender, sendResponse);

      expect(validateInternalRequest).toHaveBeenCalledWith(sender);
      expect(sendResponse).toHaveBeenCalledWith(mockError);
      expect(mockNotionService.createPage).not.toHaveBeenCalled();
    });

    it('should use API Key from Storage, NOT from request params', async () => {
      // Trusted request
      validateInternalRequest.mockReturnValue(null);

      // Setup Storage to return a specific trusted key
      mockStorageService.getConfig.mockResolvedValue({
        notionApiKey: 'TRUSTED_STORAGE_KEY',
        notionDataSourceId: 'test-db',
      });

      // Setup Page Data to trigger a create
      mockStorageService.getSavedPageData.mockResolvedValue(null); // New page
      mockNotionService.createPage.mockResolvedValue({ success: true, pageId: 'new-page' });

      // Request attempts to inject a malicious key
      const request = {
        action: 'savePage',
        apiKey: 'MALICIOUS_INJECTED_KEY',
      };
      const sender = { id: 'trusted-extension-id' };
      const sendResponse = vi.fn();

      // Mock active tab logic (omitted for brevity, assume getActiveTab handled or mocked globally if needed)
      // Since getActiveTab is local inner function using chrome.tabs.query, we need to mock global chrome
      globalThis.chrome = {
        tabs: {
          query: vi.fn().mockResolvedValue([{ id: 123, url: 'https://example.com' }]),
          sendMessage: vi.fn(),
        },
        storage: {
          sync: {
            // _runSaveFlow 需要讀取 highlightContentStyle 設定
            get: vi.fn().mockResolvedValue({ highlightContentStyle: 'COLOR_SYNC' }),
          },
        },
        runtime: {
          id: 'trusted-extension-id',
          lastError: null,
        },
      };

      await handlers.savePage(request, sender, sendResponse);

      expect(mockNotionService.createPage).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          apiKey: 'TRUSTED_STORAGE_KEY',
        })
      );
    });
  });
});
