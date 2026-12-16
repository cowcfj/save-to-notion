import { afterEach, beforeEach, vi } from 'vitest';
import { TextDecoder, TextEncoder } from 'node:util';
import { deserialize, serialize } from 'node:v8';
import cssEscapePolyfill from './helpers/cssEscapePolyfill.cjs';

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

if (IS_DOM_ENV) {
  const { default: sharedChromeMock } = await import('./mocks/chrome.mjs');
  cssEscapePolyfill.installCssEscapePolyfill(globalThis);

  globalThis.__FORCE_LOG__ = true;
  globalThis.__LOGGER_DEV__ = true;

  const sharedRuntimeSendMessage = sharedChromeMock.runtime.sendMessage;

  function restoreSharedChromeMock() {
    globalThis.chrome = sharedChromeMock;

    if (!globalThis.chrome?.runtime) {
      return;
    }

    globalThis.chrome.runtime.lastError = undefined;
    sharedRuntimeSendMessage.mockImplementation((payload, callback) => {
      if (typeof callback === 'function') {
        callback({ success: true });
      }
      return Promise.resolve({ success: true });
    });
    globalThis.chrome.runtime.sendMessage = sharedRuntimeSendMessage;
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
    log: vi.fn((message, ...args) => {
      if (globalThis.chrome?.runtime?.sendMessage) {
        globalThis.chrome.runtime.sendMessage(
          { action: 'devLogSink', level: 'log', message, args },
          () => {}
        );
      }
    }),
    debug: vi.fn((message, ...args) => {
      if (globalThis.chrome?.runtime?.sendMessage) {
        globalThis.chrome.runtime.sendMessage(
          { action: 'devLogSink', level: 'debug', message, args },
          () => {}
        );
      }
    }),
    info: vi.fn((message, ...args) => {
      if (globalThis.chrome?.runtime?.sendMessage) {
        globalThis.chrome.runtime.sendMessage(
          { action: 'devLogSink', level: 'info', message, args },
          () => {}
        );
      }
    }),
    warn: vi.fn((message, ...args) => {
      if (globalThis.chrome?.runtime?.sendMessage) {
        try {
          globalThis.chrome.runtime.sendMessage(
            { action: 'devLogSink', level: 'warn', message, args },
            () => {}
          );
        } catch {
          // Ignore sendMessage errors in tests
        }
      }
    }),
    error: vi.fn((message, ...args) => {
      if (globalThis.chrome?.runtime?.sendMessage) {
        globalThis.chrome.runtime.sendMessage(
          { action: 'devLogSink', level: 'error', message, args },
          () => {}
        );
      }
    }),
    success: vi.fn(),
    start: vi.fn(),
    ready: vi.fn(),
    addLogToBuffer: vi.fn(),
  };
  globalThis.window.Logger = globalThis.Logger;

  globalThis.createMockResponse = (data, status = 200, ok = true) => ({
    ok,
    status,
    statusText: ok ? 'OK' : 'Error',
    json: vi.fn().mockResolvedValue(data),
    text: vi.fn().mockResolvedValue(typeof data === 'string' ? data : JSON.stringify(data)),
    headers: new Map(),
  });

  globalThis.flushPromises = () => new Promise(resolve => setImmediate(resolve));

  globalThis.createDOMElement = (tag, attributes = {}, textContent = '') => {
    const element = document.createElement(tag);
    Object.entries(attributes).forEach(([key, value]) => {
      if (key === 'className') {
        element.className = value;
      } else if (key === 'style' && typeof value === 'object') {
        Object.assign(element.style, value);
      } else {
        element.setAttribute(key, value);
      }
    });
    if (textContent) {
      element.textContent = textContent;
    }
    return element;
  };

  globalThis.createDOMFromHTML = htmlString => {
    const container = document.createElement('div');
    container.innerHTML = htmlString;
    return container;
  };

  globalThis.createMockImage = (src, attributes = {}) =>
    globalThis.createDOMElement('img', { src, ...attributes });

  beforeEach(() => {
    vi.clearAllMocks();
    restoreSharedChromeMock();

    if (typeof document !== 'undefined' && document.body) {
      document.body.innerHTML = '';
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
    if (globalThis.chrome && typeof globalThis.chrome._clearStorage === 'function') {
      globalThis.chrome._clearStorage();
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
