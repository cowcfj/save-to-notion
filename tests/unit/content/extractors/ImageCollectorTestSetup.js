import { vi } from 'vitest';
import { registerImageCollectorMocks } from './ImageCollectorCjsMocks.js';

let isInitialized = false;
export const imageCollectorTestModules = {};

async function importEsmModules() {
  return Promise.all([
    import('../../../../scripts/content/extractors/ImageCollector.js'),
    import('../../../../scripts/content/extractors/ReadabilityAdapter.js'),
    import('../../../../scripts/performance/PerformanceOptimizer.js'),
    import('../../../../scripts/content/extractors/NextJsExtractor.js'),
    import('../../../../scripts/utils/Logger.js'),
    import('../../../../scripts/utils/imageUtils.js'),
    import('../../../../scripts/utils/temporaryImageUrl.js'),
    import('../../../../scripts/content/extractors/temporaryImagePlaceholder.js'),
    import('../../../../scripts/utils/ErrorHandler.js'),
  ]);
}

function buildImageCollectorTestModules([
  ImageCollectorMod,
  ReadabilityAdapterMod,
  PerformanceOptimizerMod,
  NextJsExtractorMod,
  LoggerMod,
  ImageUtilsMod,
  TemporaryImageUrlMod,
  TemporaryImagePlaceholderMod,
  ErrorHandlerMod,
]) {
  return {
    ImageCollector: ImageCollectorMod.ImageCollector,
    cachedQuery: ReadabilityAdapterMod.cachedQuery,
    batchProcessWithRetry: PerformanceOptimizerMod.batchProcessWithRetry,
    NextJsExtractor: NextJsExtractorMod.NextJsExtractor,
    Logger: LoggerMod.default || LoggerMod,
    extractImageSrc: ImageUtilsMod.extractImageSrc,
    cleanImageUrl: ImageUtilsMod.cleanImageUrl,
    isValidImageUrl: ImageUtilsMod.isValidImageUrl,
    isValidCleanedImageUrl: ImageUtilsMod.isValidCleanedImageUrl,
    isTemporaryImageUrl: TemporaryImageUrlMod.isTemporaryImageUrl,
    buildTemporaryImagePlaceholderBlock:
      TemporaryImagePlaceholderMod.buildTemporaryImagePlaceholderBlock,
    ErrorHandler: ErrorHandlerMod.ErrorHandler,
  };
}

function installImageCollectorGlobals() {
  globalThis.Logger = imageCollectorTestModules.Logger;
  globalThis.ImageUtils = {
    extractImageSrc: imageCollectorTestModules.extractImageSrc,
    cleanImageUrl: imageCollectorTestModules.cleanImageUrl,
    isValidImageUrl: imageCollectorTestModules.isValidImageUrl,
    isValidCleanedImageUrl: imageCollectorTestModules.isValidCleanedImageUrl,
  };
  globalThis.ErrorHandler = imageCollectorTestModules.ErrorHandler;
}

export async function importImageCollectorTestModules() {
  if (isInitialized) {
    return imageCollectorTestModules;
  }

  registerImageCollectorMocks();
  const importedModules = await importEsmModules();
  const populated = buildImageCollectorTestModules(importedModules);

  Object.assign(imageCollectorTestModules, populated);
  installImageCollectorGlobals();

  isInitialized = true;
  return imageCollectorTestModules;
}

const trackedSpies = [];

export const trackSpy = (...args) => {
  const spy = vi.spyOn(...args);
  trackedSpies.push(spy);
  return spy;
};

export function setupImageCollectorTestLifecycle() {
  beforeAll(async () => {
    await importImageCollectorTestModules();
  });

  beforeEach(() => {
    // Clear mocks before each test
    vi.resetAllMocks();
    document.body.innerHTML = '';

    // Standard Logger overrides
    imageCollectorTestModules.Logger.log.mockImplementation(() => undefined);
    imageCollectorTestModules.Logger.warn.mockImplementation(() => undefined);
    imageCollectorTestModules.Logger.error.mockImplementation(() => undefined);

    // Default return values/implementations for helper functions
    imageCollectorTestModules.extractImageSrc.mockReturnValue(null);
    imageCollectorTestModules.cleanImageUrl.mockImplementation(url => url);
    imageCollectorTestModules.isValidImageUrl.mockReturnValue(true);
    imageCollectorTestModules.isValidCleanedImageUrl.mockReturnValue(true);
    imageCollectorTestModules.isTemporaryImageUrl.mockReturnValue(false);
    imageCollectorTestModules.buildTemporaryImagePlaceholderBlock.mockImplementation(
      (url, opts = {}) => ({
        object: 'block',
        type: 'paragraph',
        paragraph: {
          rich_text: [
            { type: 'text', text: { content: 'Patreon temp:' } },
            { type: 'text', text: { content: 'link', link: { url } } },
          ],
        },
        _meta: {
          placeholder: true,
          placeholderReason: 'temporary_image_url',
          originalSrc: url,
          alt: opts.alt || '',
        },
      })
    );

    // Default cachedQuery mock
    imageCollectorTestModules.cachedQuery.mockImplementation((selector, context, options) => {
      if (options?.all) {
        return [];
      }
      return null;
    });

    // Default batchProcessWithRetry mock
    imageCollectorTestModules.batchProcessWithRetry.mockResolvedValue({
      results: [],
      meta: {},
    });

    // Spy on _resolveImageSize to bypass actual 3s timeout
    trackSpy(imageCollectorTestModules.ImageCollector, '_resolveImageSize').mockResolvedValue({
      width: 800,
      height: 600,
    });
  });

  afterEach(() => {
    while (trackedSpies.length > 0) {
      trackedSpies.pop().mockRestore();
    }
    vi.clearAllMocks();
  });
}
