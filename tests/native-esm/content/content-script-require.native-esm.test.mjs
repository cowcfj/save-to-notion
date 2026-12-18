/**
 * @vitest-environment jsdom
 */

import { afterEach, beforeEach, describe, expect, vi, test } from 'vitest';
import { cleanupGlobals, makeDefaultChrome, makeLoggerMock } from './contentLifecycleHarness.mjs';

const loggerMock = makeLoggerMock();

await vi.doMock('../../../scripts/highlighter/entryAutoInit.js', () => ({
  __esModule: true,
  default: vi.fn(),
}));

await vi.doMock('../../../scripts/highlighter/utils/floatingRailAvailability.js', () => ({
  formatRuntimeErrorMessage: vi.fn((_error, fallback) => fallback),
  revealFloatingRail: vi.fn(),
  withAvailableFloatingRail: vi.fn(),
}));

beforeEach(() => {
  vi.resetModules();
  cleanupGlobals();
  globalThis.chrome = makeDefaultChrome();
  globalThis.__UNIT_TESTING__ = true;
  globalThis.__NOTION_PRELOADER_CACHE__ = {
    article: {},
    timestamp: Date.now(),
  };

  vi.spyOn(document, 'querySelector').mockReturnValue(null);
  vi.doMock('../../../scripts/content/extractors/ContentExtractor.js', () => ({
    ContentExtractor: {
      extractAsync: vi.fn().mockResolvedValue({
        content: '<p>x</p>',
        type: 'readability',
        metadata: { title: 'Title' },
        blocks: [],
      }),
    },
  }));
  vi.doMock('../../../scripts/content/converters/ConverterFactory.js', () => ({
    ConverterFactory: {
      getConverter: vi.fn(() => ({
        convert: vi.fn(() => [{ object: 'block', type: 'paragraph' }]),
        imageCount: 0,
      })),
    },
  }));
  vi.doMock('../../../scripts/content/extractors/ImageCollector.js', () => ({
    ImageCollector: {
      collectAdditionalImages: vi.fn(async () => ({
        images: [],
        coverImage: null,
        metrics: null,
      })),
    },
  }));
  vi.doMock('../../../scripts/utils/imageUtils.js', () => ({
    mergeUniqueImages: vi.fn(() => []),
  }));

  vi.doMock('../../../scripts/utils/Logger.js', () => ({
    default: loggerMock,
  }));
});

afterEach(() => {
  cleanupGlobals();
  delete globalThis.chrome;
  delete globalThis.__UNIT_TESTING__;
  delete globalThis.__NOTION_PRELOADER_CACHE__;
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('content script require native ESM', () => {
  test('native ESM require-like import can run extraction auto-execution', async () => {
    const preloaderHandler = vi.fn();
    document.addEventListener('notion-preloader-response', preloaderHandler);

    const ContentExtractor =
      await import('../../../scripts/content/extractors/ContentExtractor.js');
    const ConverterFactory =
      await import('../../../scripts/content/converters/ConverterFactory.js');
    const ImageCollector = await import('../../../scripts/content/extractors/ImageCollector.js');

    ContentExtractor.ContentExtractor.extractAsync.mockResolvedValue({
      content: '<div>hello</div>',
      type: 'readability',
      metadata: { title: 'Hello' },
      blocks: [],
    });
    ConverterFactory.ConverterFactory.getConverter.mockReturnValue({
      convert: vi.fn(() => [{ object: 'block', type: 'paragraph' }]),
      imageCount: 0,
    });
    ImageCollector.ImageCollector.collectAdditionalImages.mockResolvedValue({
      images: [],
      coverImage: null,
      metrics: null,
    });

    const module = await import('../../../scripts/content/index.js');

    document.dispatchEvent(
      new CustomEvent('notion-preloader-response', {
        detail: {
          ...globalThis.__NOTION_PRELOADER_CACHE__,
          shortlink: 'https://x',
          nextRouteInfo: null,
        },
      })
    );

    const result = await globalThis.__notion_extraction_promise;
    expect(preloaderHandler.mock.calls[0]?.[0]?.detail).toEqual(
      expect.objectContaining({ shortlink: 'https://x' })
    );
    expect(result).toBeDefined();
    expect(module.extractPageContent).toBeDefined();
    expect(result).toEqual(expect.objectContaining({ extractionStatus: 'success' }));
  });
});
