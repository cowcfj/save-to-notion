/**
 * @vitest-environment ./tests/native-esm/background/VitestBackgroundVmEnvironment.mjs
 */
import { describe, expect, vi as vitest, test } from 'vitest';
import path from 'node:path';
import {
  importBackgroundEntrypoint,
  makeDefaultChrome,
  makeLoggerMock,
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

await vi.doMock('../../../scripts/utils/Logger.js', () => ({
  __esModule: true,
  default: loggerMock,
  ...loggerMock,
}));

await vi.doMock('../../../scripts/background/services/StorageService.js', () => ({
  StorageService: vi.fn(function StorageService() {
    return { setupListeners: vi.fn() };
  }),
}));

await vi.doMock('../../../scripts/background/services/TabService.js', () => ({
  TabService: tabServiceConstructor,
}));

await vi.doMock('../../../scripts/background/handlers/MessageHandler.js', () => ({
  MessageHandler: vi.fn(function MessageHandler() {
    return { registerAll: vi.fn(), setupListener: vi.fn() };
  }),
}));

await vi.doMock('../../../scripts/background/services/NotionService.js', () => ({
  NotionService: vi.fn(function NotionService() {
    return { setupListeners: vi.fn() };
  }),
}));

await vi.doMock('../../../scripts/background/services/InjectionService.js', () => ({
  InjectionService: vi.fn(function InjectionService() {
    return { setupListeners: vi.fn() };
  }),
  isRestrictedInjectionUrl: vi.fn(() => false),
  isRecoverableInjectionError: vi.fn(() => false),
}));

await vi.doMock('../../../scripts/background/services/PageContentService.js', () => ({
  PageContentService: vi.fn(function PageContentService() {
    return { setupListeners: vi.fn() };
  }),
}));

await vi.doMock('../../../scripts/background/services/MigrationService.js', () => ({
  MigrationService: vi.fn(function MigrationService() {}),
}));

await vi.doMock('../../../scripts/background/services/StorageMigrationScanner.js', () => ({
  StorageMigrationScanner: vi.fn(function StorageMigrationScanner() {}),
}));

await vi.doMock('../../../scripts/background/handlers/accountAuthHandler.js', () => ({
  createAccountAuthHandler: vi.fn(function createAccountAuthHandler() {
    return { setupListeners: vi.fn() };
  }),
}));

await vi.doMock('../../../scripts/background/handlers/saveHandlers.js', () => ({
  createSaveHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/highlightHandlers.js', () => ({
  createHighlightHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/migrationHandlers.js', () => ({
  createMigrationHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/logHandlers.js', () => ({
  createLogHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/notionHandlers.js', () => ({
  createNotionHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/sidepanelHandlers.js', () => ({
  createSidepanelHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/driveSyncHandlers.js', () => ({
  createDriveSyncHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/driveAutoSync.js', () => ({
  runAutoUpload: vi.fn(),
}));
await vi.doMock('../../../scripts/background/handlers/driveAlarmScheduler.js', () => ({
  DRIVE_AUTO_SYNC_ALARM: 'drive-auto-sync',
  FREQUENCY_PERIOD_MINUTES: { daily: 1440 },
  setupDriveAlarm: vi.fn(async () => {}),
}));

await vi.doMock('../../../scripts/background/utils/updateNotificationVersion.js', () => ({
  shouldShowUpdateNotification: vi.fn(() => false),
  __esModule: true,
}));

await vi.doMock('../../../scripts/destinations/ProfileStore.js', () => ({
  AccountGatedDestinationEntitlementProvider: vi.fn(
    function AccountGatedDestinationEntitlementProvider() {}
  ),
  LocalDestinationProfileRepository: vi.fn(function LocalDestinationProfileRepository() {}),
}));

await vi.doMock('../../../scripts/destinations/ProfileResolver.js', () => ({
  ProfileResolver: vi.fn(function ProfileResolver() {
    return { resolve: vi.fn(async () => ({ id: 'default' })) };
  }),
}));

await vi.doMock('../../../scripts/auth/driveClient.js', () => ({
  DRIVE_SYNC_FREQUENCIES: ['off', 'daily', 'weekly', 'monthly'],
  DRIVE_SYNC_STORAGE_KEYS: { FREQUENCY: 'frequency' },
  markDriveDirty: vi.fn(),
}));
await vi.doMock('../../../scripts/utils/urlUtils.js', () => ({
  normalizeUrl: vi.fn(url => url),
  computeStableUrl: vi.fn(url => url),
}));
await vi.doMock('../../../scripts/utils/notionAuth.js', () => ({
  getActiveNotionToken: vi.fn(async () => ({ token: 'token' })),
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
