/**
 * @vitest-environment jsdom
 */

import { afterEach, beforeEach, describe, expect, vi, test } from 'vitest';
import { cleanupGlobals, makeDefaultChrome, makeLoggerMock } from './contentLifecycleHarness.mjs';

const loggerMock = makeLoggerMock();

await vi.doMock('../../../scripts/utils/Logger.js', () => ({
  default: loggerMock,
}));

await vi.doMock('../../../scripts/highlighter/entryAutoInit.js', () => ({
  __esModule: true,
  default: vi.fn(),
}));

await vi.doMock('../../../scripts/highlighter/utils/floatingRailAvailability.js', () => ({
  formatRuntimeErrorMessage: vi.fn((_error, fallback) => fallback),
  revealFloatingRail: vi.fn(),
  withAvailableFloatingRail: vi.fn((sendResponse = vi.fn()) => {
    sendResponse({ success: false, error: 'unavailable' });
    return true;
  }),
}));

await vi.doMock('../../../scripts/content/extractors/ContentExtractor.js', () => ({
  ContentExtractor: {
    extractAsync: vi.fn(),
  },
}));

await vi.doMock('../../../scripts/content/converters/ConverterFactory.js', () => ({
  ConverterFactory: {
    getConverter: vi.fn(() => ({
      convert: vi.fn(() => []),
      imageCount: 0,
    })),
  },
}));

await vi.doMock('../../../scripts/content/extractors/ImageCollector.js', () => ({
  ImageCollector: {
    collectAdditionalImages: vi.fn(async () => ({ images: [], coverImage: null, metrics: null })),
  },
}));

await vi.doMock('../../../scripts/utils/imageUtils.js', () => ({
  mergeUniqueImages: vi.fn(() => []),
}));

let preloaderHandler;

function findPingHandler() {
  const handlers = globalThis.chrome.runtime.onMessage.addListener.mock.calls.map(call => call[0]);
  return handlers.find(handler => {
    const sendResponse = vi.fn();
    const result = handler({ action: 'PING' }, {}, sendResponse);
    return result === true && sendResponse.mock.calls.length > 0;
  });
}

beforeEach(async () => {
  vi.resetModules();
  cleanupGlobals();

  globalThis.chrome = makeDefaultChrome();
  globalThis.__NOTION_PRELOADER_CACHE__ = {
    article: { title: 'X' },
    timestamp: Date.now(),
    shortlink: 'https://example.com/?p=12',
    nextRouteInfo: { page: '/test' },
  };

  preloaderHandler = () => {
    document.dispatchEvent(
      new CustomEvent('notion-preloader-response', {
        detail: globalThis.__NOTION_PRELOADER_CACHE__,
      })
    );
  };
  document.addEventListener('notion-preloader-request', preloaderHandler);

  await import('../../../scripts/content/index.js');
});

afterEach(() => {
  document.removeEventListener('notion-preloader-request', preloaderHandler);
  cleanupGlobals();
  delete globalThis.chrome;
  delete globalThis.__NOTION_PRELOADER_CACHE__;
  vi.restoreAllMocks();
});

describe('content ping native ESM', () => {
  test('returns bundle_ready and preloader cache fields', () => {
    const handler = findPingHandler();
    expect(typeof handler).toBe('function');

    const sendResponse = vi.fn();
    const result = handler({ action: 'PING' }, {}, sendResponse);

    expect(result).toBe(true);
    expect(sendResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'bundle_ready',
        shortlink: 'https://example.com/?p=12',
        nextRouteInfo: { page: '/test' },
      })
    );
  });

  test('returns false for unknown action', () => {
    const handler = findPingHandler();
    expect(typeof handler).toBe('function');

    const sendResponse = vi.fn();
    const result = handler({ action: 'UNKNOWN' }, {}, sendResponse);

    expect(result).toBe(false);
    expect(sendResponse).not.toHaveBeenCalled();
  });
});
