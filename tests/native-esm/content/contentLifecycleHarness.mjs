import { vi } from 'vitest';

function makeDefaultChrome() {
  return {
    runtime: {
      onMessage: { addListener: vi.fn(), removeListener: vi.fn() },
      sendMessage: vi.fn(),
      getManifest: vi.fn(() => ({ version_name: 'native-esm', version: '2.8.1' })),
      getURL: vi.fn(path => `chrome-extension://ext-id/${path}`),
      lastError: null,
    },
    action: {
      setBadgeText: vi.fn(),
      setBadgeBackgroundColor: vi.fn(),
    },
  };
}

function makeLoggerMock() {
  return {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    log: vi.fn(),
    success: vi.fn(),
    ready: vi.fn(),
    start: vi.fn(),
  };
}

function installNoOpDOMParser() {
  globalThis.DOMParser = vi.fn(() => ({
    parseFromString: (_input, _type) => ({
      body: {
        querySelector: vi.fn(() => null),
        querySelectorAll: vi.fn(() => []),
      },
    }),
  }));
}

function cleanupGlobals() {
  vi.clearAllMocks();
  delete globalThis.HighlighterV2;
  delete globalThis.__NOTION_PRELOADER_CACHE__;
  delete globalThis.__NOTION_BUNDLE_READY__;
  delete globalThis.__UNIT_TESTING__;
  delete globalThis.__notion_extraction_promise;
  delete globalThis.__notion_extraction_result;
  delete globalThis.__NOTION_STABLE_URL__;
  document.head.innerHTML = '';
  document.body.innerHTML = '';
}

const RUNTIME_MOCK_CLEAR_PATHS = [
  ['runtime', 'onMessage', 'addListener'],
  ['runtime', 'onMessage', 'removeListener'],
  ['runtime', 'sendMessage'],
];

function readPath(source, pathParts) {
  return pathParts.reduce((value, key) => value?.[key], source);
}

function clearMockByPath(source, pathParts) {
  readPath(source, pathParts)?.mockClear?.();
}

function resetRuntimeListeners(chromeLike = globalThis.chrome) {
  for (const pathParts of RUNTIME_MOCK_CLEAR_PATHS) {
    clearMockByPath(chromeLike, pathParts);
  }
}

function registerContentExtractionMocks() {
  vi.doMock('../../../scripts/content/extractors/ContentExtractor.js', () => ({
    ContentExtractor: { extractAsync: vi.fn() },
  }));
  vi.doMock('../../../scripts/content/converters/ConverterFactory.js', () => ({
    ConverterFactory: {
      getConverter: vi.fn(() => ({ convert: vi.fn(() => []), imageCount: 0 })),
    },
  }));
  vi.doMock('../../../scripts/content/extractors/ImageCollector.js', () => ({
    ImageCollector: {
      collectAdditionalImages: vi.fn(async () => ({ images: [], coverImage: null, metrics: null })),
    },
  }));
  vi.doMock('../../../scripts/utils/imageUtils.js', () => ({
    mergeUniqueImages: vi.fn(() => []),
  }));
}

export {
  cleanupGlobals,
  installNoOpDOMParser,
  makeDefaultChrome,
  makeLoggerMock,
  registerContentExtractionMocks,
  resetRuntimeListeners,
};
