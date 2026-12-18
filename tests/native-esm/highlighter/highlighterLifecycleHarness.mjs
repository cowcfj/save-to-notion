import { vi } from 'vitest';

export const loggerMock = {
  debug: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  log: vi.fn(),
  success: vi.fn(),
  warn: vi.fn(),
};

export function cleanupHighlighterGlobals() {
  delete globalThis.HighlighterV2;
  delete globalThis.notionHighlighter;
  delete globalThis.initHighlighter;
  delete globalThis.collectHighlights;
  delete globalThis.clearPageHighlights;
  delete globalThis.__NOTION_RAIL_READY__;
  delete globalThis.__NOTION_STABLE_URL__;
  delete globalThis.chrome;
  delete globalThis.normalizeUrl;
}

export function createListenerTarget() {
  return {
    addListener: vi.fn(),
    removeListener: vi.fn(),
  };
}

export function createChromeMock() {
  return {
    runtime: {
      id: 'native-esm-test',
      lastError: null,
      onMessage: createListenerTarget(),
      sendMessage: vi.fn().mockResolvedValue({ success: true }),
    },
    storage: {
      local: {
        get: vi.fn().mockResolvedValue({}),
        remove: vi.fn().mockResolvedValue(undefined),
        set: vi.fn().mockResolvedValue(undefined),
      },
      sync: {
        get: vi.fn().mockResolvedValue({}),
        onChanged: createListenerTarget(),
      },
      onChanged: createListenerTarget(),
    },
  };
}

export function createManagerMock() {
  return {
    clearAll: vi.fn(),
    collectHighlightsForNotion: vi.fn(() => [{ id: 'h1', text: 'Native ESM' }]),
    getCount: vi.fn(() => 1),
    initialize: vi.fn().mockResolvedValue(undefined),
    setDependencies: vi.fn(),
    toast: null,
  };
}

export function createStorageMock() {
  return {
    restore: vi.fn().mockResolvedValue(undefined),
    save: vi.fn().mockResolvedValue(undefined),
  };
}

export function createRailMock({ currentState = 'expanded', display = 'block' } = {}) {
  return {
    collapse: vi.fn(),
    hide: vi.fn(),
    host: { style: { display } },
    minimize: vi.fn(),
    show: vi.fn(),
    stateManager: { currentState },
  };
}

export async function flushAsyncLifecycle() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}
