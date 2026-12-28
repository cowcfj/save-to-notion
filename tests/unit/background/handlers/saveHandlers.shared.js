/**
 * @vitest-environment jsdom
 */

import { vi } from 'vitest';

const SECURITY_ERROR_MESSAGES = {
  INTERNAL_ONLY: '拒絕訪問：此操作僅限擴充功能內部調用',
  CONTENT_SCRIPT_ONLY: '拒絕訪問：此操作僅限內容腳本調用',
  TAB_CONTEXT_REQUIRED: '拒絕訪問：此操作需要分頁上下文',
};

const mockInjectionService = {
  __esModule: true,
  isRestrictedInjectionUrl: vi.fn(),
};

function isExtensionSender(sender) {
  return sender?.id === chrome.runtime.id;
}

function isExtensionPageSender(sender) {
  return sender?.url?.startsWith(`chrome-extension://${chrome.runtime.id}/`);
}

function validateInternalRequestDefault(sender) {
  if (!isExtensionSender(sender)) {
    return { success: false, error: SECURITY_ERROR_MESSAGES.INTERNAL_ONLY };
  }

  if (sender.tab && !isExtensionPageSender(sender)) {
    return { success: false, error: SECURITY_ERROR_MESSAGES.INTERNAL_ONLY };
  }

  return null;
}

function validateContentScriptRequestDefault(sender) {
  if (!isExtensionSender(sender)) {
    return { success: false, error: SECURITY_ERROR_MESSAGES.CONTENT_SCRIPT_ONLY };
  }

  if (!sender.tab?.id) {
    return { success: false, error: SECURITY_ERROR_MESSAGES.TAB_CONTEXT_REQUIRED };
  }

  return null;
}

function isValidNotionUrlDefault(url) {
  try {
    const { hostname } = new URL(url);
    return (
      hostname === 'notion.so' || hostname === 'www.notion.so' || hostname.endsWith('.notion.so')
    );
  } catch {
    return false;
  }
}

const mockSecurityUtils = {
  __esModule: true,
  validateInternalRequest: vi.fn(validateInternalRequestDefault),
  validateContentScriptRequest: vi.fn(validateContentScriptRequestDefault),
  isValidNotionUrl: vi.fn(isValidNotionUrlDefault),
};

const mockUrlUtils = {
  __esModule: true,
  normalizeUrl: vi.fn(url => url),
  resolveStorageUrl: vi.fn(url => url),
};

const mockNotionAuth = {
  __esModule: true,
  getActiveNotionToken: vi.fn(),
  ensureNotionApiKey: vi.fn(),
};

vi.doMock(
  '../../../../scripts/background/services/InjectionService.js',
  () => mockInjectionService
);
vi.doMock('../../../../scripts/utils/securityUtils.js', () => mockSecurityUtils);
vi.doMock('../../../../scripts/utils/urlUtils.js', () => mockUrlUtils);
vi.doMock('../../../../scripts/utils/notionAuth.js', () => mockNotionAuth);

let createSaveHandlers;
let createSaveHandlersHarness;
let setCreateSaveHandlersFactory;
let sharedChromeMock;
export const ensureNotionApiKey = mockNotionAuth.ensureNotionApiKey;
export const getActiveNotionToken = mockNotionAuth.getActiveNotionToken;
export const isRestrictedInjectionUrl = mockInjectionService.isRestrictedInjectionUrl;
export const isValidNotionUrl = mockSecurityUtils.isValidNotionUrl;
export const normalizeUrl = mockUrlUtils.normalizeUrl;
export const resolveStorageUrl = mockUrlUtils.resolveStorageUrl;
export const validateInternalRequest = mockSecurityUtils.validateInternalRequest;

beforeAll(async () => {
  const chromeMockModule = await import('../../../mocks/chrome.mjs');
  sharedChromeMock = chromeMockModule.default ?? chromeMockModule;
  restoreChromeMock();
  restoreLoggerMock();
  ({ createSaveHandlers } =
    await import('../../../../scripts/background/handlers/saveHandlers.js'));
  ({ createSaveHandlersHarness, setCreateSaveHandlersFactory } =
    await import('./saveHandlersTestHarness.js'));
  setCreateSaveHandlersFactory(createSaveHandlers);
});

function restoreChromeMock() {
  globalThis.chrome = sharedChromeMock;

  if (globalThis.chrome?.runtime) {
    globalThis.chrome.runtime.lastError = undefined;
  }
}

function restoreLoggerMock() {
  globalThis.console = {
    ...console,
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  };
  globalThis.Logger = {
    log: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn((message, ...args) => {
      console.error(`[ERROR] ${message}`, ...args);
    }),
    success: vi.fn(),
    start: vi.fn(),
    ready: vi.fn(),
    addLogToBuffer: vi.fn(),
  };
}

export function createSaveHandlersTestContext() {
  const context = {
    handlers: null,
    mockServices: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    restoreChromeMock();
    restoreLoggerMock();
    getActiveNotionToken.mockResolvedValue({ token: 'valid-key', mode: 'manual' });
    ensureNotionApiKey.mockResolvedValue('valid-key');
    isRestrictedInjectionUrl.mockReturnValue(false);
    isValidNotionUrl.mockImplementation(isValidNotionUrlDefault);
    validateInternalRequest.mockImplementation(validateInternalRequestDefault);
    normalizeUrl.mockImplementation(url => url);
    resolveStorageUrl.mockImplementation(url => url);
    Object.assign(context, createSaveHandlersHarness());
  });

  return context;
}

export function setupDefaultActionMocks(mockServices) {
  chrome.tabs.query.mockResolvedValue([{ id: 1, url: 'https://example.com' }]);
  mockServices.notionProxyClient.reserveOperation.mockResolvedValue({
    operation_id: 'managed-operation-1',
    expires_at: '2026-12-29T00:00:00.000Z',
  });
  mockServices.storageService.getConfig.mockResolvedValue({
    notionApiKey: 'valid-key',
    notionDataSourceId: 'db-123',
  });
  mockServices.pageContentService.extractContent.mockResolvedValue({
    extractionStatus: 'success',
    title: 'Test Page',
    blocks: [],
  });
  mockServices.injectionService.collectHighlights.mockResolvedValue([]);
  mockServices.notionService.buildPageData.mockReturnValue({
    pageData: {},
    validBlocks: [],
  });
}

export function replaceSaveHandlers(context, services) {
  context.handlers = createSaveHandlers(services);
}
export const validSender = {
  id: 'mock-extension-id',
  origin: 'chrome-extension://mock-extension-id',
};

export const validContentScriptSender = {
  id: 'mock-extension-id',
  tab: { id: 1 },
  url: 'https://example.com',
};
