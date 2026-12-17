import { vi } from 'vitest';

import { createLoggerMock, setupHighlightHandlersMocks } from './highlightHandlers.shared.js';
import {
  expectMessageBusResponseContract,
  getLastResponse,
} from './messageBusContractTestUtils.js';

let createHighlightHandlers;
let ERROR_MESSAGES;
let RUNTIME_ACTIONS;

const TEST_EXTENSION_ID = 'test-id';
const TEST_TAB_ID = 1;
const TEST_URL = 'https://example.com';
const TEST_NOTION_PAGE_ID = 'page1';

const SYNC_HIGHLIGHTS_CONTRACT_FIELDS = ['success', 'count', 'errorCode', 'error'];
const SYNC_HIGHLIGHTS_SUCCESS_FIELDS = ['success', 'count'];
const SYNC_HIGHLIGHTS_ERROR_FIELDS = ['success', 'errorCode', 'error'];
const UPDATE_HIGHLIGHTS_CONTRACT_FIELDS = [
  'success',
  'highlightsUpdated',
  'highlightCount',
  'error',
];
const UPDATE_HIGHLIGHTS_SUCCESS_FIELDS = ['success', 'highlightsUpdated', 'highlightCount'];
const UPDATE_HIGHLIGHTS_ERROR_FIELDS = ['success', 'error'];

const {
  mockInjectionService,
  mockSecurityUtils,
  mockApiErrorSanitizer,
  mockErrorHandler,
  mockUrlUtils,
  mockNotionAuth,
  mockLogSanitizer,
} = setupHighlightHandlersMocks();

beforeAll(async () => {
  ({ createHighlightHandlers } =
    await import('../../../../scripts/background/handlers/highlightHandlers.js'));
  ({ ERROR_MESSAGES } = await import('../../../../scripts/config/shared/messages.js'));
  ({ RUNTIME_ACTIONS } = await import('../../../../scripts/config/shared/runtimeActions.js'));
});

function createSender({
  id = TEST_EXTENSION_ID,
  tabId = TEST_TAB_ID,
  url = TEST_URL,
  tab = { id: tabId, url },
} = {}) {
  return { id, tab };
}

function resetHighlightContractMocks() {
  vi.resetAllMocks();
}

function configureDefaultHighlightContractMocks() {
  mockSecurityUtils.validateContentScriptRequest.mockReturnValue(null);
  mockSecurityUtils.validateInternalRequest.mockReturnValue(null);
  mockInjectionService.isRestrictedInjectionUrl.mockReturnValue(false);
  mockUrlUtils.normalizeUrl.mockImplementation(url => url);
  mockUrlUtils.resolveStorageUrl.mockImplementation(url => url);
  mockNotionAuth.ensureNotionApiKey.mockResolvedValue('key1');
  mockApiErrorSanitizer.sanitizeApiError.mockImplementation(err =>
    typeof err === 'string' ? err : err.message || 'unknown_error'
  );
  mockErrorHandler.ErrorHandler.formatUserMessage.mockImplementation(error => {
    const key = error?.message ?? error;
    return ERROR_MESSAGES.PATTERNS[key] ?? ERROR_MESSAGES.USER_MESSAGES[key] ?? key;
  });
  mockLogSanitizer.sanitizeUrlForLogging.mockImplementation(url => {
    try {
      return new URL(url).toString();
    } catch {
      return url;
    }
  });
}

function createHighlightContractMockServices() {
  return {
    notionService: {
      updateHighlightsSection: vi.fn(),
    },
    storageService: {
      getSavedPageData: vi.fn(),
      getConfig: vi.fn(),
      clearNotionStateWithRetry: vi.fn().mockResolvedValue({ cleared: true, attempts: 1 }),
    },
    tabService: {
      resolveTabUrl: vi.fn().mockImplementation((_tabId, url) =>
        Promise.resolve({
          stableUrl: url,
          originalUrl: url,
          migrated: false,
        })
      ),
      confirmRemotePageMissing: vi
        .fn()
        .mockReturnValue({ shouldDelete: false, deletionPending: true }),
      resetRemotePageMissingState: vi
        .fn()
        .mockReturnValue({ shouldDelete: false, deletionPending: false }),
    },
    migrationService: {
      migrateStorageKey: vi.fn().mockResolvedValue(false),
    },
    injectionService: {
      collectHighlights: vi.fn().mockResolvedValue([{ text: 'hi' }]),
    },
  };
}

function installHighlightContractChromeMock() {
  globalThis.chrome = {
    runtime: { id: TEST_EXTENSION_ID, lastError: null },
    tabs: {
      query: vi.fn().mockResolvedValue([{ id: TEST_TAB_ID, url: TEST_URL }]),
      sendMessage: vi.fn(),
    },
  };
}

function installHighlightContractLoggerMock() {
  globalThis.Logger = createLoggerMock();
}

function expectHighlightResponseContract(actionName, declaredFields, response, actualFields) {
  expectMessageBusResponseContract({
    group: 'highlight',
    actionName,
    declaredFields,
    response,
    actualFields,
  });
}

function expectSyncHighlightsContract(response, actualFields) {
  expectHighlightResponseContract(
    'syncHighlights',
    SYNC_HIGHLIGHTS_CONTRACT_FIELDS,
    response,
    actualFields
  );
}

function expectUpdateHighlightsContract(response, actualFields) {
  expectHighlightResponseContract(
    'updateHighlights',
    UPDATE_HIGHLIGHTS_CONTRACT_FIELDS,
    response,
    actualFields
  );
}

function expectSyncHighlightsSuccessResponse(response) {
  expect(response).toEqual(
    expect.objectContaining({
      success: true,
      count: 1,
    })
  );
}

function expectHighlightErrorResponse(response, errorCode) {
  expect(response).toEqual(
    expect.objectContaining({
      success: false,
      errorCode,
      error: expect.any(String),
    })
  );
}

function expectUpdateHighlightsSuccessResponse(response) {
  expect(response).toEqual(
    expect.objectContaining({
      success: true,
      highlightsUpdated: true,
      highlightCount: 1,
    })
  );
}

function expectStringErrorResponse(response) {
  expect(response).toEqual(
    expect.objectContaining({
      success: false,
      error: expect.any(String),
    })
  );
}

describe('highlightHandlers message_bus.json response contracts', () => {
  let handlers;
  let mockServices;

  beforeEach(() => {
    resetHighlightContractMocks();
    configureDefaultHighlightContractMocks();
    mockServices = createHighlightContractMockServices();
    installHighlightContractChromeMock();
    installHighlightContractLoggerMock();
    handlers = createHighlightHandlers(mockServices);
  });

  afterEach(() => {
    delete globalThis.chrome;
    delete globalThis.Logger;
  });

  function mockSavedPageData(notionPageId = TEST_NOTION_PAGE_ID) {
    mockServices.storageService.getSavedPageData.mockResolvedValue({ notionPageId });
  }

  function mockHighlightSectionResult(result) {
    mockServices.notionService.updateHighlightsSection.mockResolvedValue(result);
  }

  async function executeSyncHighlights({
    request = { highlights: [{ text: 'test' }] },
    sender = createSender(),
  } = {}) {
    const sendResponse = vi.fn();
    await handlers.syncHighlights(request, sender, sendResponse);
    return sendResponse;
  }

  async function executeUpdateHighlights() {
    const sendResponse = vi.fn();
    await handlers[RUNTIME_ACTIONS.UPDATE_REMOTE_HIGHLIGHTS](
      {},
      { id: TEST_EXTENSION_ID },
      sendResponse
    );
    return sendResponse;
  }

  test('syncHighlights success response matches contract fields', async () => {
    expect.hasAssertions();
    mockSavedPageData();
    mockHighlightSectionResult({ success: true });

    const sendResponse = await executeSyncHighlights();
    const response = getLastResponse(sendResponse);

    expectSyncHighlightsContract(response, SYNC_HIGHLIGHTS_SUCCESS_FIELDS);
    expectSyncHighlightsSuccessResponse(response);
  });

  test('syncHighlights PAGE_DELETION_PENDING keeps public error contract', async () => {
    mockSavedPageData();
    mockHighlightSectionResult({
      success: false,
      error: 'OBJECT_NOT_FOUND',
      details: { phase: 'fetch_blocks' },
    });

    const sendResponse = await executeSyncHighlights();
    const response = getLastResponse(sendResponse);

    expectSyncHighlightsContract(response, SYNC_HIGHLIGHTS_ERROR_FIELDS);
    expectHighlightErrorResponse(response, 'PAGE_DELETION_PENDING');
    expect(response).not.toHaveProperty('details');
  });

  test('syncHighlights PAGE_DELETED keeps public error contract', async () => {
    mockSavedPageData();
    mockServices.tabService.confirmRemotePageMissing.mockReturnValue({
      shouldDelete: true,
      deletionPending: false,
    });
    mockHighlightSectionResult({
      success: false,
      error: 'OBJECT_NOT_FOUND',
      details: { phase: 'fetch_blocks' },
    });

    const sendResponse = await executeSyncHighlights();
    const response = getLastResponse(sendResponse);

    expectSyncHighlightsContract(response, SYNC_HIGHLIGHTS_ERROR_FIELDS);
    expectHighlightErrorResponse(response, 'PAGE_DELETED');
    expect(response).not.toHaveProperty('details');
  });

  test('updateHighlights success response matches remote update contract fields', async () => {
    expect.hasAssertions();
    mockSavedPageData();
    mockHighlightSectionResult({ success: true });

    const sendResponse = await executeUpdateHighlights();
    const response = getLastResponse(sendResponse);

    expectUpdateHighlightsContract(response, UPDATE_HIGHLIGHTS_SUCCESS_FIELDS);
    expectUpdateHighlightsSuccessResponse(response);
  });

  test('updateHighlights missing saved page keeps error envelope contract', async () => {
    expect.hasAssertions();
    mockServices.storageService.getSavedPageData.mockResolvedValue(null);

    const sendResponse = await executeUpdateHighlights();
    const response = getLastResponse(sendResponse);

    expectUpdateHighlightsContract(response, UPDATE_HIGHLIGHTS_ERROR_FIELDS);
    expectStringErrorResponse(response);
  });
});
