import { afterEach, describe, expect, vi, test } from 'vitest';

const clientMock = vi.fn(function MockNotionClient(options) {
  this.options = options;
});
const loggerMock = {
  debug: vi.fn(),
  error: vi.fn(),
  start: vi.fn(),
  success: vi.fn(),
  warn: vi.fn(),
};

await vi.doMock('@notionhq/client', () => ({
  Client: clientMock,
}));

await vi.doMock('../../../../scripts/utils/Logger.js', () => ({
  default: loggerMock,
}));

await vi.doMock('../../../../scripts/utils/LogSanitizer.js', () => ({
  sanitizeUrlForLogging: vi.fn(url => `[safe]${url}`),
}));

await vi.doMock('../../../../scripts/utils/ApiErrorSanitizer.js', () => ({
  sanitizeApiError: vi.fn(error => error?.message || error || 'UNKNOWN_ERROR'),
}));

await vi.doMock('../../../../scripts/utils/temporaryImageUrl.js', () => ({
  isTemporaryImageUrl: vi.fn(() => false),
}));

await vi.doMock('../../../../scripts/utils/RetryManager.js', () => ({
  RetryManager: vi.fn(function MockRetryManager() {
    return {
      execute: vi.fn(async operation => operation()),
    };
  }),
}));

await vi.doMock('../../../../scripts/utils/notionAuth.js', () => ({
  getActiveNotionToken: vi.fn(async () => ({ token: null })),
  refreshOAuthToken: vi.fn(async () => null),
}));

await vi.doMock('../../../../scripts/utils/keyOrdering.js', () => ({
  compareKeysAlphabetically: (left, right) => String(left).localeCompare(String(right)),
}));

await vi.doMock('../../../../scripts/utils/urlUtils.js', () => ({
  TRACKING_PARAMS: new Set(['utm_source']),
  computeStableUrl: url => `${url}#stable`,
  isRootUrl: url => url === 'https://example.com/',
  normalizeUrl: url => String(url || '').replace(/#.*$/, ''),
  resolveStorageUrl: vi.fn(async ({ url }) => ({ normalizedUrl: url, resolvedUrl: url })),
}));

await vi.doMock('../../../../scripts/highlighter/core/HighlightLookupResolver.js', () => ({
  KEY_PREFIX: {
    HIGHLIGHTS: 'highlights_',
    PAGE: 'page_',
  },
  getAliasLookupKeys: (normalizedUrl, rawUrl) =>
    rawUrl && rawUrl !== normalizedUrl ? [`url_alias_${normalizedUrl}`] : [],
  pickAliasCandidate: result => Object.values(result || {})[0] || null,
  pickHighlightsFromStorage: (_contract, storageData) => ({
    highlights: storageData.highlights || null,
  }),
  resolveKeys: (normalizedUrl, aliasCandidate) => ({
    legacyCleanupKeys: [`saved_${normalizedUrl}`],
    mutationTargetKey: `page_${aliasCandidate || normalizedUrl}`,
  }),
}));

const {
  InjectionService,
  getRuntimeErrorMessage,
  isRecoverableInjectionError,
  isRestrictedInjectionUrl,
} = await import('../../../../scripts/background/services/InjectionService.js');
const { NotionService } = await import('../../../../scripts/background/services/NotionService.js');
const { StorageService } =
  await import('../../../../scripts/background/services/StorageService.js');
const { TabService } = await import('../../../../scripts/background/services/TabService.js');

afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.useRealTimers();
  delete globalThis.HighlighterV2;
  delete globalThis.__NOTION_RAIL_READY__;
  if (globalThis.chrome?.runtime) {
    globalThis.chrome.runtime.lastError = null;
  }
});

describe('background services native ESM diagnostics', () => {
  test('InjectionService helpers classify restricted URLs and cache bundle path', async () => {
    expect(isRestrictedInjectionUrl('chrome://extensions')).toBe(true);
    expect(isRestrictedInjectionUrl('https://www.notion.so/workspace/page')).toBe(true);
    expect(isRestrictedInjectionUrl('https://example.com/article')).toBe(false);
    expect(isRestrictedInjectionUrl('not a url')).toBe(true);
    expect(getRuntimeErrorMessage({ message: 'No tab with id 1' })).toBe('No tab with id 1');
    expect(isRecoverableInjectionError('No tab with id 1')).toBe(true);

    const service = new InjectionService({ logger: loggerMock });
    await expect(service._resolveHighlighterPath()).resolves.toBe('dist/content.bundle.js');
    await expect(service._resolveHighlighterPath()).resolves.toBe('dist/content.bundle.js');
  });

  test('InjectionService returns not-ready result when rail readiness times out', async () => {
    vi.useFakeTimers();
    globalThis.chrome = {
      runtime: { lastError: null },
      scripting: {
        executeScript: vi.fn(async (options, callback) => {
          if (options.files) {
            callback([]);
            return;
          }

          const resultPromise = options.func();
          await vi.advanceTimersByTimeAsync(2100);
          callback([{ result: await resultPromise }]);
        }),
      },
    };

    const service = new InjectionService({ logger: loggerMock });

    await expect(service.injectHighlighter(1)).resolves.toEqual({
      initialized: false,
      highlightCount: 0,
    });
  });

  test('StorageService builds page-state keys, legacy state, highlights, and retry windows', () => {
    const service = new StorageService({
      chromeStorage: { local: { get: vi.fn(async () => ({})) } },
      logger: loggerMock,
    });

    expect(service._buildPageStateKeys('https://example.com/article')).toEqual({
      aliasKey: 'url_alias:https://example.com/article',
      pageKey: 'page_https://example.com/article',
      savedKey: 'saved_https://example.com/article',
    });
    expect(
      service._buildLegacyPageState('saved_url', { title: 'Old' }, 'https://stable.test')
    ).toEqual({
      format: 'legacy',
      savedKey: 'saved_url',
      savedData: { title: 'Old' },
      resolvedUrl: 'https://stable.test',
    });
    expect(service._buildPageHighlights([{ id: 'h1' }])).toEqual([{ id: 'h1' }]);
    expect(service._buildPageHighlights({ highlights: [{ id: 'h2' }] })).toEqual([{ id: 'h2' }]);

    const pageObject = service._buildPageObject(
      {
        notionPageId: 'page-id',
        notionUrl: 'https://notion.so/page-id',
        destinationProfileId: 'local-profile',
        savedAt: 100,
        title: 'Saved title',
      },
      [{ id: 'h3' }],
      'https://example.com/article',
      'saved_https://example.com/article'
    );
    expect(pageObject).toEqual({
      highlights: [{ id: 'h3' }],
      metadata: {
        createdAt: 100,
        lastUpdated: expect.any(Number),
        migratedFrom: 'saved_https://example.com/article',
      },
      notion: {
        destinationProfileId: 'local-profile',
        lastVerifiedAt: null,
        pageId: 'page-id',
        savedAt: 100,
        title: 'Saved title',
        url: 'https://notion.so/page-id',
      },
    });

    service._failedUpgradeAttempts.set('https://example.com/article', {
      attempts: 5,
      firstFailureAt: 1_000,
      nextRetryAt: 3_000,
    });
    expect(service._canRetryUpgrade('https://example.com/article', 2_000)).toBe(false);
    expect(service._canRetryUpgrade('https://example.com/article', 3_000)).toBe(false);
  });

  test('TabService applies two-step remote deletion confirmation', () => {
    const service = new TabService({ logger: loggerMock });
    vi.spyOn(Date, 'now').mockReturnValue(10_000);

    expect(service.consumeDeletionConfirmation('', false)).toEqual({
      deletionPending: false,
      shouldDelete: false,
    });
    expect(service.confirmRemotePageMissing('notion-page-id')).toEqual({
      deletionPending: true,
      shouldDelete: false,
    });
    expect(service.confirmRemotePageMissing('notion-page-id')).toEqual({
      deletionPending: false,
      shouldDelete: true,
    });
    expect(service.resetRemotePageMissingState('notion-page-id')).toEqual({
      deletionPending: false,
      shouldDelete: false,
    });
  });

  test('NotionService initializes scoped clients and classifies retryable errors', () => {
    const service = new NotionService({ apiKey: 'secret_test' });

    expect(clientMock).toHaveBeenCalledWith(
      expect.objectContaining({
        auth: 'secret_test',
        retry: { retries: 0 },
      })
    );
    service.setApiKey('secret_next');
    expect(clientMock).toHaveBeenCalledWith(
      expect.objectContaining({
        auth: 'secret_next',
        retry: { retries: 0 },
      })
    );
    expect(service._getScopedClient({ client: { direct: true } })).toEqual({ direct: true });
    expect(service._getScopedClient({ apiKey: 'temporary_key' })).toEqual(
      expect.objectContaining({
        options: expect.objectContaining({ auth: 'temporary_key' }),
      })
    );

    expect(service._isNotionRetriableError(null)).toBe(false);
    expect(service._isNotionRetriableError({ status: 429 })).toBe(true);
    expect(service._isNotionRetriableError({ code: 'conflict_error' })).toBe(true);
    expect(service._isNotionRetriableError({ message: 'unsaved transactions' })).toBe(true);
    expect(service._isUnauthorizedError({ status: 401 })).toBe(true);
    expect(service._isUnauthorizedError({ code: 'unauthorized' })).toBe(true);
  });
});
