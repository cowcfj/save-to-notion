import fs from 'node:fs';
import { vi } from 'vitest';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import loggerMock from './loggerMock.cjs';

const { createLoggerMock } = loggerMock;
const helperDirectory = path.dirname(fileURLToPath(import.meta.url));
const performanceFixturePath = path.resolve(
  helperDirectory,
  '../mocks/performance/performance-html-fixture.html'
);

export const PERFORMANCE_HTML_FIXTURE = fs.readFileSync(performanceFixturePath, 'utf8');

export function createPerformanceLoggerMock(overrides = {}) {
  return createLoggerMock(overrides);
}

export function capturePerformanceGlobals() {
  return {
    globals: Object.fromEntries(
      [
        'Image',
        'performance',
        'requestIdleCallback',
        'requestAnimationFrame',
        'cancelIdleCallback',
        'Logger',
        'chrome',
        'window',
        'document',
      ].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)])
    ),
    documentBodyChildren: globalThis.document?.body
      ? [...globalThis.document.body.childNodes].map(node => node.cloneNode(true))
      : undefined,
  };
}

export function restorePerformanceGlobals(state) {
  const restoreDescriptor = (key, descriptor) => {
    if (descriptor === undefined) {
      delete globalThis[key];
      return;
    }
    Object.defineProperty(globalThis, key, descriptor);
  };

  for (const [key, descriptor] of Object.entries(state.globals)) {
    restoreDescriptor(key, descriptor);
  }
  if (globalThis.document?.body && state.documentBodyChildren !== undefined) {
    globalThis.document.body.replaceChildren(
      ...state.documentBodyChildren.map(node => node.cloneNode(true))
    );
  }
}

export function installPerformanceDom(bodyHtml = '') {
  document.body.innerHTML = bodyHtml;
  return document;
}

export function setupPerformanceEnvironment({
  bodyHtml = '',
  useFakeTimers = false,
  performance = undefined,
  requestIdleCallback = undefined,
  requestAnimationFrame = undefined,
  cancelIdleCallback = undefined,
  logger = undefined,
} = {}) {
  const state = capturePerformanceGlobals();
  if (useFakeTimers) {
    vi.useFakeTimers();
  }
  installPerformanceDom(bodyHtml);

  if (performance !== undefined) {
    globalThis.performance = performance;
  }
  if (requestIdleCallback !== undefined) {
    globalThis.requestIdleCallback = requestIdleCallback;
  }
  if (requestAnimationFrame !== undefined) {
    globalThis.requestAnimationFrame = requestAnimationFrame;
  }
  if (cancelIdleCallback !== undefined) {
    globalThis.cancelIdleCallback = cancelIdleCallback;
  }
  if (logger !== undefined) {
    globalThis.Logger = logger;
  }

  return state;
}
