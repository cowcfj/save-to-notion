/**
 * @vitest-environment jsdom
 */

import { vi } from 'vitest';

const CONTENT_INDEX_MODULE = '../../../scripts/content/index.js';
const CONTENT_EXTRACTOR_MODULE = '../../../scripts/content/extractors/ContentExtractor.js';
const CONVERTER_FACTORY_MODULE = '../../../scripts/content/converters/ConverterFactory.js';
const IMAGE_COLLECTOR_MODULE = '../../../scripts/content/extractors/ImageCollector.js';
const IMAGE_UTILS_MODULE = '../../../scripts/utils/imageUtils.js';
const LOGGER_MODULE = '../../../scripts/utils/Logger.js';
const HIGHLIGHTER_ENTRY_AUTO_INIT_MODULE = '../../../scripts/highlighter/entryAutoInit.js';

describe('Content Script PING Handler', () => {
  let preloaderHandler;

  const Logger = {
    log: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    success: vi.fn(),
    start: vi.fn(),
    ready: vi.fn(),
  };

  const registerContentEntrypointMocks = async () => {
    const contentExtractorFactory = () => ({
      ContentExtractor: {
        extractAsync: vi.fn(),
      },
    });
    const converterFactory = () => ({
      ConverterFactory: {
        getConverter: vi.fn(),
      },
    });
    const imageCollectorFactory = () => ({
      ImageCollector: {
        collectAdditionalImages: vi.fn(),
      },
    });
    const imageUtilsFactory = () => ({
      mergeUniqueImages: vi.fn(),
    });
    const loggerFactory = () => ({
      default: Logger,
      ...Logger,
      __esModule: true,
    });
    const highlighterEntryAutoInitFactory = () => ({});

    vi.doMock(CONTENT_EXTRACTOR_MODULE, contentExtractorFactory);
    vi.doMock(CONVERTER_FACTORY_MODULE, converterFactory);
    vi.doMock(IMAGE_COLLECTOR_MODULE, imageCollectorFactory);
    vi.doMock(IMAGE_UTILS_MODULE, imageUtilsFactory);
    vi.doMock(LOGGER_MODULE, loggerFactory);
    vi.doMock(HIGHLIGHTER_ENTRY_AUTO_INIT_MODULE, highlighterEntryAutoInitFactory);
  };

  const createPreloaderCache = () => ({
    article: {},
    timestamp: Date.now(),
  });

  const loadContentPingEntrypoint = async ({ preloaderCache = createPreloaderCache() } = {}) => {
    vi.resetModules();
    vi.clearAllMocks();
    await registerContentEntrypointMocks();

    // Mock chrome
    globalThis.chrome = {
      runtime: {
        onMessage: {
          addListener: vi.fn(),
        },
        sendMessage: vi.fn(),
      },
    };

    if (preloaderHandler) {
      document.removeEventListener('notion-preloader-request', preloaderHandler);
      preloaderHandler = null;
    }

    if (preloaderCache == null) {
      delete globalThis.__NOTION_PRELOADER_CACHE__;
    } else {
      // Preloader cache can be set on globalThis
      // globalThis.__NOTION_PRELOADER_CACHE__ needs to be set BEFORE import
      globalThis.__NOTION_PRELOADER_CACHE__ = preloaderCache;
    }

    // Respond to preloader requests with the global cache object
    // This perfectly emulates the decouple phase logic that sends the cache
    preloaderHandler = () => {
      document.dispatchEvent(
        new CustomEvent('notion-preloader-response', {
          detail: globalThis.__NOTION_PRELOADER_CACHE__,
        })
      );
    };
    document.addEventListener('notion-preloader-request', preloaderHandler);

    // Mock document methods
    if (vi.isMockFunction(document.querySelector)) {
      document.querySelector.mockImplementation(() => null);
    } else {
      vi.spyOn(document, 'querySelector').mockImplementation(() => null);
    }

    await import(CONTENT_INDEX_MODULE);
    return globalThis.chrome.runtime.onMessage.addListener.mock.calls.map(c => c[0]);
  };

  const dispatchPreloaderResponse = metadata => {
    document.dispatchEvent(
      new CustomEvent('notion-preloader-response', {
        detail: {
          ...globalThis.__NOTION_PRELOADER_CACHE__,
          ...metadata,
        },
      })
    );
  };

  const getRegisteredMessageHandlers = () =>
    globalThis.chrome.runtime.onMessage.addListener.mock.calls.map(c => c[0]);

  const sendRuntimeActionToHandlers = (handlers, action) => {
    const sendResponse = vi.fn();
    const results = handlers.map(h => h({ action }, {}, sendResponse));

    return { results, sendResponse };
  };

  const sendPingMessage = async ({ loadOptions, preloaderMetadata } = {}) => {
    await loadContentPingEntrypoint(loadOptions);

    if (preloaderMetadata) {
      dispatchPreloaderResponse(preloaderMetadata);
    }

    const handlers = getRegisteredMessageHandlers();
    const { results, sendResponse } = sendRuntimeActionToHandlers(handlers, 'PING');

    return { handlerCount: handlers.length, results, sendResponse };
  };

  const pingMetadataCases = [
    {
      name: 'PING 應該返回 shortlink 和 nextRouteInfo',
      preloaderMetadata: {
        nextRouteInfo: { page: '/test', query: { id: '1' } },
        shortlink: 'https://example.com/?p=7741',
      },
      expectedResponse: {
        status: 'bundle_ready',
        shortlink: 'https://example.com/?p=7741',
        nextRouteInfo: { page: '/test', query: { id: '1' } },
      },
    },
    {
      name: '當元數據部分缺失時，PING 應該正確返回',
      preloaderMetadata: {
        nextRouteInfo: null,
        shortlink: 'https://example.com/?p=123',
      },
      expectedResponse: {
        status: 'bundle_ready',
        shortlink: 'https://example.com/?p=123',
        nextRouteInfo: null,
      },
    },
  ];

  beforeEach(() => {
    preloaderHandler = null;
  });

  afterEach(() => {
    document.removeEventListener('notion-preloader-request', preloaderHandler);
    delete globalThis.__NOTION_PRELOADER_CACHE__;
    delete globalThis.__NOTION_BUNDLE_READY__;
    delete globalThis.chrome;
    vi.restoreAllMocks();
  });

  test.each(pingMetadataCases)('$name', async ({ preloaderMetadata, expectedResponse }) => {
    const { handlerCount, results, sendResponse } = await sendPingMessage({ preloaderMetadata });

    expect(handlerCount).toBeGreaterThan(0);
    expect(results).toContain(true);
    expect(sendResponse).toHaveBeenCalledWith(expect.objectContaining(expectedResponse));
  });

  test('當 Preloader Cache 缺失時，PING 應該返回 null 元數據', async () => {
    const { handlerCount, results, sendResponse } = await sendPingMessage({
      loadOptions: { preloaderCache: null },
    });

    expect(handlerCount).toBeGreaterThan(0);
    expect(results).toContain(true);
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'bundle_ready',
        hasPreloaderCache: false,
        shortlink: null,
        nextRouteInfo: null,
      })
    );
  });

  test('應該忽略非 PING 的未知 Action', async () => {
    await loadContentPingEntrypoint();

    const handlers = getRegisteredMessageHandlers();
    const { results, sendResponse } = sendRuntimeActionToHandlers(handlers, 'UNKNOWN_ACTION');

    // 所有 handlers 都應該返回 falsy (undefined, false, 等)
    results.forEach(result => {
      expect(Boolean(result)).toBe(false);
    });
    expect(sendResponse).not.toHaveBeenCalled();
  });
});
