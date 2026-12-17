/**
 * @vitest-environment jsdom
 */

import { afterEach, beforeEach, describe, expect, vi, test } from 'vitest';
import {
  cleanupHighlighterGlobals,
  createChromeMock,
  flushAsyncLifecycle,
  loggerMock,
} from './highlighterLifecycleHarness.mjs';

let createPersistentListenersCall;
let persistentListenersController;
let railInitializationController;
let setupHighlighter;
let fetchPageStatus;
let fetchHighlighterSettings;
let resolveStyleMode;
let resolveStableUrlForInit;
let applyResolvedStableUrl;
let withAvailableFloatingRailMock;

const createManager = () => ({
  getCount: vi.fn(() => 0),
  updateStyleMode: vi.fn(),
  clearAll: vi.fn(),
  collectHighlightsForNotion: vi.fn(() => []),
});

const createRestoreManager = () => ({
  restore: vi.fn().mockResolvedValue(undefined),
});

async function importEntryAutoInit() {
  await vi.doMock('../../../scripts/utils/Logger.js', () => ({
    default: loggerMock,
  }));

  await vi.doMock('../../../scripts/utils/LogSanitizer.js', () => ({
    sanitizeUrlForLogging: vi.fn(url => `sanitized:${url}`),
  }));

  await vi.doMock('../../../scripts/highlighter/index.js', () => ({
    setupHighlighter,
  }));

  await vi.doMock('../../../scripts/highlighter/autoInit/initializationInputs.js', () => ({
    fetchHighlighterSettings,
    fetchPageStatus,
    resolveStyleMode,
  }));

  await vi.doMock('../../../scripts/highlighter/autoInit/stableUrlResolution.js', () => ({
    waitForStableUrl: vi.fn().mockResolvedValue('https://runtime.example/stable'),
    resolveStableUrlForInit,
    applyResolvedStableUrl,
  }));

  await vi.doMock('../../../scripts/highlighter/autoInit/railInitialization.js', () => ({
    createRailInitializationController: () => railInitializationController,
  }));

  await vi.doMock('../../../scripts/highlighter/autoInit/persistentListeners.js', () => ({
    createPersistentListeners: options => {
      createPersistentListenersCall = options;
      persistentListenersController = {
        register: vi.fn(),
        unregister: vi.fn(),
      };
      return persistentListenersController;
    },
  }));

  withAvailableFloatingRailMock = vi.fn(async (sendResponse, onRailReady) => {
    if (typeof sendResponse === 'function') {
      sendResponse({ success: true });
    }

    if (typeof onRailReady === 'function') {
      await onRailReady({ isReady: true });
    }
  });

  await vi.doMock('../../../scripts/highlighter/utils/floatingRailAvailability.js', () => ({
    revealFloatingRail: vi.fn(),
    withAvailableFloatingRail: withAvailableFloatingRailMock,
  }));

  return import('../../../scripts/highlighter/entryAutoInit.js');
}

async function bootstrap({
  pageStatus = {
    isSaved: true,
    stableUrl: 'https://from-page-status.example',
  },
  settings = {
    highlightStyle: 'underline',
    floatingRailEnabled: true,
  },
} = {}) {
  const manager = createManager();
  const restoreManager = createRestoreManager();

  setupHighlighter = vi.fn(({ skipRestore, styleMode }) => {
    globalThis.HighlighterV2 = {
      manager,
      restoreManager,
      skipRestore: Boolean(skipRestore),
      wasDeleted: Boolean(skipRestore),
      restoreManagerReady: restoreManager,
      toast: null,
    };

    return { manager, restoreManager };
  });

  fetchPageStatus = vi.fn().mockResolvedValue(pageStatus);
  fetchHighlighterSettings = vi.fn().mockResolvedValue(settings);
  resolveStyleMode = vi.fn(() => pageStatus.styleMode || 'background');
  resolveStableUrlForInit = vi.fn(({ pageStatus: remote }) => ({
    resolvedStableUrl:
      pageStatus.stableUrl || remote?.stableUrl || 'https://runtime.example/stable',
    stableUrlSource: 'checkPageStatus',
  }));
  applyResolvedStableUrl = vi.fn(({ resolvedStableUrl }) => {
    if (resolvedStableUrl) {
      globalThis.__NOTION_STABLE_URL__ = resolvedStableUrl;
    }
  });

  railInitializationController = {
    initializeFloatingRail: vi.fn().mockResolvedValue({ success: true }),
    settleRailReady: vi.fn(),
  };

  createPersistentListenersCall = null;
  persistentListenersController = null;

  await importEntryAutoInit();
  await flushAsyncLifecycle();
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  cleanupHighlighterGlobals();
  globalThis.chrome = createChromeMock();
  globalThis.chrome.runtime.sendMessage = vi.fn().mockResolvedValue({});
});

afterEach(() => {
  cleanupHighlighterGlobals();
  delete globalThis.chrome;
});

describe('entryAutoInit lifecycle native ESM coverage', () => {
  test('正常初始化會走 setupHighlighter 並註冊持久監聽', async () => {
    await bootstrap();

    expect(resolveStyleMode).toHaveBeenCalled();
    expect(setupHighlighter).toHaveBeenCalledWith({
      skipRestore: false,
      styleMode: 'background',
    });
    expect(railInitializationController.initializeFloatingRail).toHaveBeenCalled();
    expect(persistentListenersController).toBeDefined();
    expect(persistentListenersController.register).toHaveBeenCalledTimes(1);
    expect(globalThis.__NOTION_STABLE_URL__).toBe('https://from-page-status.example');
  });

  test('頁面刪除時會走 skipRestore 並跳過 rail 初始化', async () => {
    await bootstrap({
      pageStatus: {
        isSaved: false,
        wasDeleted: true,
        stableUrl: 'https://deleted.example',
      },
    });

    expect(setupHighlighter).toHaveBeenCalledWith({
      skipRestore: true,
      styleMode: 'background',
    });
    expect(railInitializationController.settleRailReady).toHaveBeenCalledWith({
      success: false,
      error: '浮動側欄初始化已略過',
    });
    expect(railInitializationController.initializeFloatingRail).not.toHaveBeenCalled();
  });

  test('SET_STABLE_URL handler 會更新 __NOTION_STABLE_URL 與回報 restore', async () => {
    await bootstrap();

    const handler = createPersistentListenersCall.onSetStableUrl;
    const sendResponse = vi.fn();

    const result = handler(
      { action: 'SET_STABLE_URL', stableUrl: 'https://late.example/article' },
      sendResponse
    );

    expect(result).toBe(true);
    await Promise.resolve();

    expect(globalThis.__NOTION_STABLE_URL__).toBe('https://late.example/article');
    expect(globalThis.HighlighterV2.restoreManager.restore).toHaveBeenCalledTimes(1);
    expect(sendResponse).toHaveBeenCalledWith({ success: true });
  });

  test('SHOW_TOOLBAR handler 會透過 floating rail 可用性入口', async () => {
    await bootstrap();

    const handler = createPersistentListenersCall.onLegacyShowToolbar;
    const sendResponse = vi.fn();

    handler(sendResponse);
    await Promise.resolve();

    expect(withAvailableFloatingRailMock).toHaveBeenCalledWith(sendResponse, expect.any(Function));
  });

  test('初始化失敗會 fallback 並記錄 Logger.error', async () => {
    setupHighlighter = vi.fn(() => {
      throw new Error('bootstrap failed');
    });
    fetchPageStatus = vi
      .fn()
      .mockResolvedValue({ isSaved: true, stableUrl: 'https://error.example' });
    fetchHighlighterSettings = vi.fn().mockResolvedValue({
      highlightStyle: 'underline',
      floatingRailEnabled: false,
    });
    resolveStyleMode = vi.fn(() => 'background');
    resolveStableUrlForInit = vi.fn(() => ({
      resolvedStableUrl: 'https://error.example',
      stableUrlSource: 'checkPageStatus',
    }));
    applyResolvedStableUrl = vi.fn();

    await importEntryAutoInit();
    await flushAsyncLifecycle();

    expect(persistentListenersController.unregister).toHaveBeenCalled();
    expect(loggerMock.error).toHaveBeenCalledWith(
      '初始化失敗',
      expect.objectContaining({ action: 'initializeExtension' })
    );
  });
});
