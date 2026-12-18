import { vi } from 'vitest';

export { buildHighlight, buildPageRecord } from './serviceTestSupport.js';

export const mockLoggerModule = {
  log: vi.fn(),
  start: vi.fn(),
  ready: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
  success: vi.fn(),
};

const mockCoreConfig = {
  TAB_SERVICE: {
    LOADING_TIMEOUT_MS: 1000,
    STATUS_UPDATE_DELAY_MS: 100,
    PRELOADER_PING_TIMEOUT_MS: 500,
  },
  HANDLER_CONSTANTS: {
    PAGE_STATUS_CACHE_TTL: 60_000,
  },
  RESTRICTED_PROTOCOLS: [
    'chrome:',
    'edge:',
    'about:',
    'data:',
    'chrome-extension:',
    'view-source:',
    'file:',
  ],
};

const mockContentConfig = {
  URL_NORMALIZATION: {
    TRACKING_PARAMS: ['utm_source'],
  },
};

export const mockUrlUtils = {
  resolveStorageUrl: vi.fn(url => url),
  buildStableUrlFromNextData: vi.fn(),
  hasSameOrigin: vi.fn(),
  normalizeUrl: vi.fn(url => url),
  isSafeStableUrl: vi.fn(url => {
    try {
      const parsedUrl = new URL(url);
      return parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:';
    } catch {
      return false;
    }
  }),
  isRootUrl: vi.fn(() => false),
};

vi.doMock('../../../../scripts/utils/Logger.js', () => ({
  default: mockLoggerModule,
  ...mockLoggerModule,
}));
vi.doMock('../../../../scripts/config/shared/core.js', () => mockCoreConfig);
vi.doMock('../../../../scripts/config/shared/content.js', () => mockContentConfig);
vi.doMock('../../../../scripts/utils/urlUtils.js', () => mockUrlUtils);

const applyLoggerMockDefaults = logger => {
  for (const mockFn of Object.values(logger)) {
    mockFn.mockReset();
  }
};

const applyUrlUtilsMockDefaults = () => {
  mockUrlUtils.resolveStorageUrl.mockReset();
  mockUrlUtils.resolveStorageUrl.mockImplementation(url => url);
  mockUrlUtils.buildStableUrlFromNextData.mockReset();
  mockUrlUtils.hasSameOrigin.mockReset();
  mockUrlUtils.normalizeUrl.mockReset();
  mockUrlUtils.normalizeUrl.mockImplementation(url => url);
  mockUrlUtils.isSafeStableUrl.mockReset();
  mockUrlUtils.isSafeStableUrl.mockImplementation(url => {
    try {
      const parsedUrl = new URL(url);
      return parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:';
    } catch {
      return false;
    }
  });
  mockUrlUtils.isRootUrl.mockReset();
  mockUrlUtils.isRootUrl.mockReturnValue(false);
};

export const loadedTabServiceModules = {
  TabService: null,
  _migrationScript: null,
  URL_ALIAS_PREFIX: null,
  PAGE_PREFIX: null,
  HIGHLIGHTS_PREFIX: null,
  sanitizeUrlForLogging: null,
  Logger: null,
  urlUtils: null,
};

beforeAll(async () => {
  const tabServiceModule = await import('../../../../scripts/background/services/TabService.js');
  const storageModule = await import('../../../../scripts/config/shared/storage.js');
  const logSanitizerModule = await import('../../../../scripts/utils/LogSanitizer.js');
  const loggerModule = await import('../../../../scripts/utils/Logger.js');

  loadedTabServiceModules.TabService = tabServiceModule.TabService;
  loadedTabServiceModules._migrationScript = tabServiceModule._migrationScript;
  loadedTabServiceModules.URL_ALIAS_PREFIX = storageModule.URL_ALIAS_PREFIX;
  loadedTabServiceModules.PAGE_PREFIX = storageModule.PAGE_PREFIX;
  loadedTabServiceModules.HIGHLIGHTS_PREFIX = storageModule.HIGHLIGHTS_PREFIX;
  loadedTabServiceModules.sanitizeUrlForLogging = logSanitizerModule.sanitizeUrlForLogging;
  loadedTabServiceModules.Logger = loggerModule.default;
  loadedTabServiceModules.urlUtils = await import('../../../../scripts/utils/urlUtils.js');
});

const buildChromeMock = () => ({
  action: {
    setBadgeText: vi.fn().mockResolvedValue(undefined),
    setBadgeBackgroundColor: vi.fn().mockResolvedValue(undefined),
  },
  storage: {
    local: {
      get: vi.fn().mockResolvedValue({}),
      set: vi.fn().mockResolvedValue(undefined),
    },
    sync: {
      get: vi.fn().mockResolvedValue({}),
    },
  },
  tabs: {
    onUpdated: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
    onActivated: {
      addListener: vi.fn(),
    },
    onRemoved: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
    get: vi.fn(),
    sendMessage: vi.fn().mockReturnValue(Promise.resolve()),
    query: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({}),
    remove: vi.fn().mockResolvedValue(undefined),
  },
});

globalThis.chrome = buildChromeMock();

export const mockLogger = {
  log: vi.fn(),
  start: vi.fn(),
  ready: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  debug: vi.fn(),
  info: vi.fn(),
  success: vi.fn(),
};

export const mockInjectionService = {
  ensureBundleInjected: vi.fn().mockResolvedValue(true),
  injectWithResponse: vi.fn().mockResolvedValue({ migrated: false }),
  injectHighlightRestore: vi.fn().mockResolvedValue(),
};

const applyInjectionServiceDefaults = () => {
  mockInjectionService.ensureBundleInjected.mockReset();
  mockInjectionService.ensureBundleInjected.mockResolvedValue(true);
  mockInjectionService.injectWithResponse.mockReset();
  mockInjectionService.injectWithResponse.mockResolvedValue({ migrated: false });
  mockInjectionService.injectHighlightRestore.mockReset();
  mockInjectionService.injectHighlightRestore.mockResolvedValue(undefined);
};

export const createTabService = (overrides = {}) =>
  new loadedTabServiceModules.TabService({
    logger: mockLogger,
    injectionService: mockInjectionService,
    normalizeUrl: url => url,
    getSavedPageData: vi.fn().mockResolvedValue(null),
    isRestrictedUrl: url => url.includes('chrome://'),
    isRecoverableError: err => {
      const msg = typeof err === 'string' ? err : err?.message || '';
      return msg.includes('Cannot access');
    },
    checkPageExists: vi.fn().mockResolvedValue(true),
    getApiKey: vi.fn().mockResolvedValue('test-api-key'),
    clearPageState: vi.fn().mockResolvedValue(),
    clearNotionState: vi.fn().mockResolvedValue(),
    clearNotionStateWithRetry: vi.fn().mockResolvedValue({ cleared: true, attempts: 1 }),
    setSavedPageData: vi.fn().mockResolvedValue(),
    ...overrides,
  });

export const resetTabServiceTestState = () => {
  vi.restoreAllMocks();
  globalThis.chrome = buildChromeMock();
  chrome.runtime = { lastError: null };
  applyLoggerMockDefaults(mockLoggerModule);
  applyLoggerMockDefaults(mockLogger);
  applyInjectionServiceDefaults();
  applyUrlUtilsMockDefaults();
};
