import { beforeEach, describe, expect, vi, test } from 'vitest';
import { makeDefaultChrome } from './backgroundLifecycleHarness.mjs';

await vi.doMock('../../../scripts/utils/urlUtils.js', () => ({
  normalizeUrl: vi.fn(url => url),
  computeStableUrl: vi.fn(url => url),
  resolveStorageUrl: vi.fn(url => url),
  isRootUrl: vi.fn(() => false),
  isSafeStableUrl: vi.fn(() => true),
}));

function buildPageRecord({
  notion = {
    notionPageId: 'page-123',
    notionUrl: 'https://www.notion.so/page-123',
    title: 'Test Page',
    savedAt: 12_345,
    lastVerifiedAt: 12_345,
  },
  highlights = [],
  metadata = {},
} = {}) {
  const notionRecord = notion
    ? {
        pageId: notion.notionPageId ?? notion.pageId ?? null,
        url: notion.notionUrl ?? notion.url ?? null,
        title: notion.title ?? null,
        savedAt: notion.savedAt ?? null,
        lastVerifiedAt: notion.lastVerifiedAt ?? null,
      }
    : null;

  return {
    notion: notionRecord,
    highlights,
    metadata: {
      createdAt: 12_345,
      lastUpdated: 12_345,
      ...metadata,
    },
  };
}

function buildHighlight(overrides = {}) {
  return {
    id: 'highlight-1',
    text: 'Test highlight',
    color: 'yellow',
    rangeInfo: {},
    timestamp: 12_345,
    ...overrides,
  };
}

await vi.doMock('../../../scripts/background/services/InjectionService.js', () => ({
  InjectionService: class {
    injectHighlighter = vi.fn(async () => undefined);
    injectWithResponse = vi.fn(async () => ({ migrated: false }));
    injectHighlightRestore = vi.fn(async () => undefined);
    ensureBundleInjected = vi.fn(async () => true);
  },
}));

let tabService;

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.chrome = {
    ...makeDefaultChrome(),
    tabs: {
      ...makeDefaultChrome().tabs,
      get: vi.fn(async () => ({ status: 'complete', url: 'https://example.com/page' })),
    },
    action: { setBadgeText: vi.fn(), setBadgeBackgroundColor: vi.fn() },
    storage: {
      local: {
        get: vi.fn().mockResolvedValue({}),
      },
      sync: { get: vi.fn().mockResolvedValue({}) },
    },
    scripting: { executeScript: vi.fn() },
    runtime: {
      lastError: null,
      onMessage: { addListener: vi.fn() },
      onInstalled: { addListener: vi.fn() },
      onStartup: { addListener: vi.fn() },
      getManifest: () => ({ version: '2.13.0' }),
    },
  };
  globalThis.ImageUtils = { cleanImageUrl: vi.fn(), isValidImageUrl: vi.fn() };
});

describe('background state native ESM', () => {
  test('updates tab state badge based on highlights presence', async () => {
    const { TabService } = await import('../../../scripts/background/services/TabService.js');

    const mockGetSavedPageData = vi.fn(async () => ({
      notionPageId: 'page-id',
      savedAt: Date.now(),
      notionUrl: 'https://notion.so/page-id',
    }));
    const injectionService = {
      ensureBundleInjected: vi.fn().mockResolvedValue(true),
      injectWithResponse: vi.fn(async () => ({ migrated: false })),
      injectHighlightRestore: vi.fn(async () => undefined),
    };

    const service = new TabService({
      logger: {
        debug: vi.fn(),
        error: vi.fn(),
        warn: vi.fn(),
        success: vi.fn(),
        start: vi.fn(),
        log: vi.fn(),
        info: vi.fn(),
      },
      injectionService,
      normalizeUrl: vi.fn(url => url),
      computeStableUrl: vi.fn(url => url),
      getSavedPageData: mockGetSavedPageData,
      isRestrictedUrl: vi.fn(() => false),
      isRecoverableError: vi.fn(() => false),
      checkPageExists: vi.fn(async () => true),
      getApiKey: async () => 'token',
      clearPageState: vi.fn(async () => ({})),
      clearNotionState: vi.fn(async () => ({})),
      clearNotionStateWithRetry: vi.fn(async () => ({})),
      setSavedPageData: vi.fn(async () => ({})),
    });

    chrome.storage.local.get.mockImplementation(async keys => {
      const key = Array.isArray(keys) ? keys[0] : keys;
      if (key === 'highlights_https://example.com/page') {
        return { 'highlights_https://example.com/page': [buildHighlight()] };
      }
      if (key === 'page_https://example.com/page') {
        return {
          'page_https://example.com/page': buildPageRecord({
            notion: { title: 'Page', pageId: 'page-id' },
            highlights: [buildHighlight()],
            highlightsKey: 'highlights_https://example.com/page',
          }),
        };
      }
      return {};
    });

    await service.updateTabStatus(123, 'https://example.com/page');

    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ text: '✓', tabId: 123 });
    expect(injectionService.ensureBundleInjected).toHaveBeenCalledWith(123);
  });

  test('clears badge when no saved page', async () => {
    const { TabService } = await import('../../../scripts/background/services/TabService.js');

    const service = new TabService({
      logger: {
        debug: vi.fn(),
        error: vi.fn(),
        warn: vi.fn(),
        success: vi.fn(),
        start: vi.fn(),
        log: vi.fn(),
        info: vi.fn(),
      },
      injectionService: { ensureBundleInjected: vi.fn() },
      normalizeUrl: vi.fn(url => url),
      computeStableUrl: vi.fn(url => url),
      getSavedPageData: vi.fn(async () => null),
      isRestrictedUrl: vi.fn(() => false),
      isRecoverableError: vi.fn(() => false),
      checkPageExists: vi.fn(async () => true),
      getApiKey: async () => 'token',
      clearPageState: vi.fn(async () => ({})),
      clearNotionState: vi.fn(async () => ({})),
      clearNotionStateWithRetry: vi.fn(async () => ({})),
      setSavedPageData: vi.fn(async () => ({})),
    });

    await service.updateTabStatus(123, 'https://example.com/unsaved');
    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ text: '', tabId: 123 });
  });
});
