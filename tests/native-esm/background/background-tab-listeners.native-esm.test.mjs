/**
 * @vitest-environment ./tests/native-esm/background/VitestBackgroundVmEnvironment.mjs
 */
import { describe, expect, vi as vitest, test } from 'vitest';
import path from 'node:path';
import {
  importBackgroundEntrypoint,
  makeDefaultChrome,
  makeLoggerMock,
  registerBackgroundEntrypointMocks,
  setupBackgroundEntrypointGlobals,
  unwrapTestExports,
} from './backgroundLifecycleHarness.mjs';

const moduleMocks = new Map();
const vi = new Proxy(vitest, {
  get(target, property) {
    if (property === 'doMock') {
      return async (specifier, factory) => {
        const modulePath = path.resolve('tests/native-esm/background', specifier);
        moduleMocks.set(modulePath, await factory());
      };
    }
    return Reflect.get(target, property, target);
  },
});

const loggerMock = makeLoggerMock();

const chrome = makeDefaultChrome();
const calls = {
  tabServiceConstructed: 0,
  setupListeners: 0,
  tabsUpdated: 0,
  tabsActivated: 0,
  tabsRemoved: 0,
  runtimeStartup: 0,
};
chrome.tabs.onUpdated.addListener = () => {
  calls.tabsUpdated += 1;
};
chrome.tabs.onActivated.addListener = () => {
  calls.tabsActivated += 1;
};
chrome.tabs.onRemoved.addListener = () => {
  calls.tabsRemoved += 1;
};
chrome.runtime.onStartup.addListener = () => {
  calls.runtimeStartup += 1;
};
chrome.storage.local.get.mockResolvedValue({ frequency: 'off' });
chrome.alarms.get.mockResolvedValue(undefined);
setupBackgroundEntrypointGlobals({ chrome, logger: loggerMock });
const setupTabListeners = () => {
  calls.setupListeners += 1;
  chrome.tabs.onUpdated.addListener(vi.fn());
  chrome.tabs.onActivated.addListener(vi.fn());
  chrome.tabs.onRemoved.addListener(vi.fn());
};
const tabServiceConstructor = function TabService() {
  calls.tabServiceConstructed += 1;
  return {
    setupListeners: setupTabListeners,
    consumeDeletionConfirmation: vi.fn(),
    confirmRemotePageMissing: vi.fn(),
    resetRemotePageMissingState: vi.fn(),
    _applyMigration: vi.fn(),
    _isHttpOrHttpsUrl: vi.fn(() => true),
    updateTabStatus: vi.fn(async () => undefined),
  };
};

registerBackgroundEntrypointMocks(
  {
    logger: loggerMock,
    createTabService: tabServiceConstructor,
    getActiveNotionToken: vi.fn(async () => ({ token: 'token' })),
  },
  vi
);
await vi.doMock('../../../scripts/background/utils/updateNotificationVersion.js', () => ({
  shouldShowUpdateNotification: vi.fn(() => false),
  __esModule: true,
}));
const background = unwrapTestExports(await importBackgroundEntrypoint({ moduleMocks }));

describe('background tab-listeners native ESM', () => {
  test('tabService constructor and setupListeners called on import', async () => {
    expect(calls).toMatchObject({
      tabServiceConstructed: 1,
      setupListeners: 1,
      tabsUpdated: 1,
      tabsActivated: 1,
      tabsRemoved: 1,
      runtimeStartup: 1,
    });
  });

  test('module is importable with mocks', async () => {
    expect(background).toHaveProperty('handleExtensionUpdate');
    await expect(background.handleExtensionUpdate('2.7.3')).resolves.toBeUndefined();
  });
});
