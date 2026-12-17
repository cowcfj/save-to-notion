import { afterEach, beforeEach, vi } from 'vitest';
import { TextDecoder, TextEncoder } from 'node:util';
import { deserialize, serialize } from 'node:v8';
import cssEscapePolyfill from './helpers/cssEscapePolyfill.cjs';

globalThis.__testMockFunction ??= vi.fn;

const IS_DOM_ENV = typeof window !== 'undefined' && typeof document !== 'undefined';

if (globalThis.TextEncoder === undefined) {
  globalThis.TextEncoder = TextEncoder;
}
if (globalThis.TextDecoder === undefined) {
  globalThis.TextDecoder = TextDecoder;
}
if (globalThis.structuredClone === undefined) {
  globalThis.structuredClone = value => deserialize(serialize(value));
}

function createDevLogSinkMethod(level, { swallowErrors = false } = {}) {
  return vi.fn((message, ...args) => {
    const sendMessage = globalThis.chrome?.runtime?.sendMessage;
    if (typeof sendMessage !== 'function') {
      return;
    }
    const payload = { action: 'devLogSink', level, message, args };
    if (!swallowErrors) {
      sendMessage(payload, () => {});
      return;
    }
    try {
      sendMessage(payload, () => {});
    } catch {
      // Ignore sendMessage errors in tests
    }
  });
}

if (IS_DOM_ENV) {
  const { default: sharedChromeMock } = await import('./mocks/chrome.mjs');
  cssEscapePolyfill.installCssEscapePolyfill(globalThis);

  globalThis.__FORCE_LOG__ = true;
  globalThis.__LOGGER_DEV__ = true;

  function restoreSharedChromeMock() {
    sharedChromeMock._reset();
    globalThis.chrome = sharedChromeMock;
  }

  globalThis.__restoreNativeDefaultChromeMock = restoreSharedChromeMock;
  restoreSharedChromeMock();

  globalThis.ImageUtils = {
    extractImageSrc: vi.fn(img => img?.getAttribute?.('src') || img?.src || null),
    cleanImageUrl: vi.fn(url => url),
    isValidImageUrl: vi.fn(() => true),
    isNotionCompatibleImageUrl: vi.fn(() => true),
    extractBestUrlFromSrcset: vi.fn(() => null),
    generateImageCacheKey: vi.fn(url => url),
    extractFromSrcset: vi.fn(() => null),
    extractFromAttributes: vi.fn(() => null),
    extractFromPicture: vi.fn(() => null),
    extractFromBackgroundImage: vi.fn(() => null),
    extractFromNoscript: vi.fn(() => null),
  };
  globalThis.window.ImageUtils = globalThis.ImageUtils;

  globalThis.Logger = {
    log: createDevLogSinkMethod('log'),
    debug: createDevLogSinkMethod('debug'),
    info: createDevLogSinkMethod('info'),
    warn: createDevLogSinkMethod('warn', { swallowErrors: true }),
    error: createDevLogSinkMethod('error'),
    success: vi.fn(),
    start: vi.fn(),
    ready: vi.fn(),
    addLogToBuffer: vi.fn(),
  };
  globalThis.window.Logger = globalThis.Logger;

  beforeEach(() => {
    vi.clearAllMocks();
    restoreSharedChromeMock();

    if (typeof document !== 'undefined' && document.body) {
      document.body.replaceChildren();
    }
    if (globalThis.Logger) {
      for (const method of Object.keys(globalThis.Logger)) {
        globalThis.Logger[method]?.mockClear?.();
      }
    }
    if (globalThis.fetch?.mockClear) {
      globalThis.fetch.mockClear();
    }
    if (globalThis.localStorage && typeof globalThis.localStorage._reset === 'function') {
      globalThis.localStorage._reset();
    }
  });

  afterEach(() => {
    vi.clearAllMocks();
    delete globalThis.chrome;
  });
} else {
  // Parity with tests/native-esm/native-runner.setup.mjs for scripts/utils/Logger.js (Boolean(chrome?.runtime?.id))
  // Keeps window, document, chrome.runtime, Logger, ImageUtils strictly undefined in Node env.
  globalThis.chrome ??= {};
}
