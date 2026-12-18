import { describe, expect, vi, test } from 'vitest';

class MockAppError extends Error {
  toResponse() {
    return {
      success: false,
      error: this.message,
      errorType: 'MOCK_APP_ERROR',
      errorCode: 'MOCK_APP_ERROR',
    };
  }
}

const loggerMock = {
  debug: vi.fn(),
  error: vi.fn(),
  warn: vi.fn(),
};

const validateInternalRequestMock = vi.fn(() => null);
const validateContentScriptRequestMock = vi.fn(() => null);
const getActiveNotionTokenMock = vi.fn(async () => ({ token: 'oauth-token' }));
const mergeHighlightsWithStyleMock = vi.fn((blocks, _highlights, style) => [
  ...blocks,
  { type: 'merged-style', style },
]);
const buildHighlightBlocksMock = vi.fn(highlights =>
  highlights.map(highlight => ({ type: 'highlight', text: highlight.text }))
);

await vi.doMock('../../../../scripts/utils/ErrorHandler.js', () => ({
  AppError: MockAppError,
  ErrorHandler: {
    formatUserMessage: vi.fn(error => error?.message || String(error || 'Unknown error')),
  },
  ErrorTypes: {
    INTERNAL: 'internal',
  },
}));

await vi.doMock('../../../../scripts/utils/securityUtils.js', () => ({
  isValidNotionUrl: vi.fn(() => true),
  validateContentScriptRequest: validateContentScriptRequestMock,
  validateInternalRequest: validateInternalRequestMock,
}));

await vi.doMock('../../../../scripts/utils/ApiErrorSanitizer.js', () => ({
  sanitizeApiError: vi.fn(error => error?.message || error || 'UNKNOWN_ERROR'),
}));

await vi.doMock('../../../../scripts/utils/LogSanitizer.js', () => ({
  sanitizeUrlForLogging: vi.fn(url => url),
}));

await vi.doMock('../../../../scripts/utils/Logger.js', () => ({
  default: loggerMock,
  parseArgsToContext: vi.fn(() => ({ action: 'native-esm' })),
}));

await vi.doMock('../../../../scripts/utils/notionAuth.js', () => ({
  ensureNotionApiKey: vi.fn(async token => token || 'manual-token'),
  getActiveNotionToken: getActiveNotionTokenMock,
  refreshOAuthToken: vi.fn(async () => 'refreshed-token'),
}));

await vi.doMock('../../../../scripts/background/utils/BlockBuilder.js', () => ({
  buildHighlightBlocks: buildHighlightBlocksMock,
}));

await vi.doMock('../../../../scripts/background/utils/highlightStyleMerger.js', () => ({
  HIGHLIGHT_STYLE_OPTIONS: {
    COLOR_SYNC: 'COLOR_SYNC',
    BOLD: 'BOLD',
  },
  mergeHighlightsWithStyle: mergeHighlightsWithStyleMock,
}));

await vi.doMock('../../../../scripts/background/services/InjectionService.js', () => ({
  isRestrictedInjectionUrl: vi.fn(() => false),
}));

await vi.doMock('../../../../scripts/background/services/SaveStatusCoordinator.js', () => ({
  resolveSaveStatus: vi.fn(() => ({ success: true, isSaved: false })),
}));

await vi.doMock('../../../../scripts/destinations/ProfileStore.js', () => ({
  AccountGatedDestinationEntitlementProvider: vi.fn(),
  DEFAULT_PROFILE_ID: 'default',
  LocalDestinationProfileRepository: vi.fn(),
}));

await vi.doMock('../../../../scripts/destinations/ProfileResolver.js', () => ({
  ProfileResolver: vi.fn().mockImplementation(() => ({
    resolve: vi.fn(async () => ({ id: 'default' })),
  })),
}));

await vi.doMock('../../../../scripts/background/handlers/handlerUtils.js', () => ({
  getActiveTab: vi.fn(async () => ({ id: 7, url: 'https://example.com/article' })),
}));

await vi.doMock('../../../../scripts/background/handlers/toastUtils.js', () => ({
  classifyErrorForToast: vi.fn(() => null),
  sendToastToTab: vi.fn(),
}));

const { RUNTIME_ACTIONS } = await import('../../../../scripts/config/shared/runtimeActions.js');
const { MessageHandler } =
  await import('../../../../scripts/background/handlers/MessageHandler.js');
const { processContentResult } =
  await import('../../../../scripts/background/handlers/saveHandlers.js');
const { createNotionHandlers } =
  await import('../../../../scripts/background/handlers/notionHandlers.js');

describe('background handlers native ESM diagnostics', () => {
  test('MessageHandler dispatches async results and rejects unknown actions', async () => {
    const sendResponse = vi.fn();
    const handler = new MessageHandler({
      logger: loggerMock,
      handlers: {
        PING: vi.fn(async () => ({ success: true, value: 'pong' })),
      },
    });

    expect(handler.getRegisteredActions()).toEqual(['PING']);
    expect(handler.handle({ action: 'PING' }, {}, sendResponse)).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(sendResponse).toHaveBeenCalledWith({ success: true, value: 'pong' });

    const unknownResponse = vi.fn();
    expect(handler.handle({ action: 'UNKNOWN' }, {}, unknownResponse)).toBe(false);
    expect(unknownResponse).toHaveBeenCalledWith({
      success: false,
      error: '未知動作：UNKNOWN',
    });
  });

  test('saveHandlers processContentResult merges source blocks and highlight blocks', () => {
    const rawResult = {
      title: 'Native ESM page',
      siteIcon: 'https://example.com/favicon.ico',
      blocks: [{ type: 'paragraph', text: 'body' }],
    };
    const highlights = [{ text: 'important' }];

    const result = processContentResult(rawResult, highlights, 'BOLD');

    expect(mergeHighlightsWithStyleMock).toHaveBeenCalledWith(
      [{ type: 'paragraph', text: 'body' }],
      highlights,
      'BOLD'
    );
    expect(buildHighlightBlocksMock).toHaveBeenCalledWith(highlights);
    expect(result).toEqual({
      title: 'Native ESM page',
      blocks: [
        { type: 'paragraph', text: 'body' },
        { type: 'merged-style', style: 'BOLD' },
        { type: 'highlight', text: 'important' },
      ],
      siteIcon: 'https://example.com/favicon.ico',
      coverImage: null,
      highlightContentStyle: 'BOLD',
    });
  });

  test('notionHandlers search uses active OAuth token when request omits apiKey', async () => {
    const notionService = {
      search: vi.fn(async () => [{ id: 'page-1' }]),
    };
    const handlers = createNotionHandlers({ notionService });
    const sendResponse = vi.fn();

    await handlers[RUNTIME_ACTIONS.SEARCH_NOTION](
      { searchParams: { query: 'Roadmap' } },
      { id: 'options-page' },
      sendResponse
    );

    expect(validateInternalRequestMock).toHaveBeenCalledWith({ id: 'options-page' });
    expect(getActiveNotionTokenMock).toHaveBeenCalled();
    expect(notionService.search).toHaveBeenCalledWith(
      { query: 'Roadmap' },
      { apiKey: 'oauth-token' }
    );
    expect(sendResponse).toHaveBeenCalledWith({
      success: true,
      data: [{ id: 'page-1' }],
    });
  });
});
