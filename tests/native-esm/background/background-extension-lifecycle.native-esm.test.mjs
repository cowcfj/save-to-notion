/**
 * @vitest-environment ./tests/native-esm/background/VitestBackgroundVmEnvironment.mjs
 */
import { afterEach, beforeEach, describe, expect, vi, test } from 'vitest';
import {
  cleanup,
  importBackgroundEntrypoint,
  makeDefaultChrome,
  makeLoggerMock,
  unwrapTestExports,
} from './backgroundLifecycleHarness.mjs';

const loggerMock = makeLoggerMock();

vi.mock('../../../scripts/utils/Logger.js', () => ({
  __esModule: true,
  default: loggerMock,
  ...loggerMock,
}));

await vi.doMock('../../../scripts/background/handlers/MessageHandler.js', () => ({
  MessageHandler: vi.fn(function MessageHandler() {
    return { registerAll: vi.fn(), setupListener: vi.fn() };
  }),
}));

await vi.doMock('../../../scripts/background/services/StorageService.js', () => ({
  StorageService: vi.fn(function StorageService() {
    return { setupListeners: vi.fn() };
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
await vi.doMock('../../../scripts/background/services/TabService.js', () => ({
  TabService: vi.fn(function TabService() {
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
await vi.doMock('../../../scripts/background/handlers/logHandlers.js', () => ({
  createLogHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/migrationHandlers.js', () => ({
  createMigrationHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/notionHandlers.js', () => ({
  createNotionHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/saveHandlers.js', () => ({
  createSaveHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/highlightHandlers.js', () => ({
  createHighlightHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/sidepanelHandlers.js', () => ({
  createSidepanelHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/driveSyncHandlers.js', () => ({
  createDriveSyncHandlers: vi.fn(() => ({})),
}));
await vi.doMock('../../../scripts/background/handlers/driveAutoSync.js', () => ({
  runAutoUpload: vi.fn(async () => undefined),
}));
await vi.doMock('../../../scripts/background/handlers/driveAlarmScheduler.js', () => ({
  DRIVE_AUTO_SYNC_ALARM: 'drive-auto-sync',
  FREQUENCY_PERIOD_MINUTES: { daily: 1440 },
  setupDriveAlarm: vi.fn(async () => undefined),
}));
await vi.doMock('../../../scripts/auth/driveClient.js', () => ({
  DRIVE_SYNC_FREQUENCIES: ['off', 'daily', 'weekly', 'monthly'],
  DRIVE_SYNC_STORAGE_KEYS: { FREQUENCY: 'frequency' },
  markDriveDirty: vi.fn(),
}));
await vi.doMock('../../../scripts/background/utils/updateNotificationVersion.js', () => ({
  shouldShowUpdateNotification: vi.fn(() => false),
  __esModule: true,
}));
await vi.doMock('../../../scripts/utils/Logger.js', () => ({
  default: loggerMock,
}));
await vi.doMock('../../../scripts/utils/urlUtils.js', () => ({
  computeStableUrl: vi.fn(url => url),
  normalizeUrl: vi.fn(url => url),
}));
await vi.doMock('../../../scripts/utils/notionAuth.js', () => ({
  getActiveNotionToken: vi.fn(async () => ({ token: 'token' })),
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

let background;

beforeEach(async () => {
  cleanup();
  const chrome = makeDefaultChrome();
  chrome.runtime.getManifest.mockReturnValue({ version: '2.8.1' });
  chrome.storage.local.get.mockResolvedValue({ frequency: 'off' });
  chrome.alarms.get.mockResolvedValue(undefined);
  globalThis.module = { exports: {} };
  globalThis.chrome = chrome;
  globalThis.Logger = loggerMock;
  background = unwrapTestExports(await importBackgroundEntrypoint());
});

afterEach(() => {
  cleanup();
  delete globalThis.chrome;
  delete globalThis.Logger;
});

describe('background extension lifecycle native ESM', () => {
  test('onInstalled handler runs update path when reason=update', async () => {
    const runtime = globalThis.chrome.runtime;
    const onInstalledListener = runtime.onInstalled.addListener.mock.calls[0]?.[0];
    expect(typeof onInstalledListener).toBe('function');

    await onInstalledListener({ reason: 'update', previousVersion: '1.0.0' });

    expect(loggerMock.ready).toHaveBeenCalledWith(
      '[Lifecycle] Notion Smart Clipper extension ready'
    );
    expect(loggerMock.success).toHaveBeenCalledWith(
      '[Lifecycle] 擴展已更新',
      expect.objectContaining({ previousVersion: '1.0.0', currentVersion: '2.8.1' })
    );
  });

  test('onInstalled handler runs install path when reason=install', async () => {
    const runtime = globalThis.chrome.runtime;
    const onInstalledListener = runtime.onInstalled.addListener.mock.calls[0]?.[0];
    runtime.getURL.mockReturnValue('chrome-extension://ext-id/pages/onboarding/onboarding.html');

    await onInstalledListener({ reason: 'install', previousVersion: undefined });

    expect(globalThis.chrome.tabs.create).toHaveBeenCalledWith({
      url: 'chrome-extension://ext-id/pages/onboarding/onboarding.html',
    });
  });

  test('onStartup listener invokes startup recovery', async () => {
    const onStartupListener = globalThis.chrome.runtime.onStartup.addListener.mock.calls[0]?.[0];
    expect(typeof onStartupListener).toBe('function');
    globalThis.chrome.storage.local.get.mockResolvedValue({ frequency: 'daily' });

    onStartupListener();
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(globalThis.chrome.alarms.get).toHaveBeenCalled();
  });

  test('onAlarm listener is registered', () => {
    expect(globalThis.chrome.alarms.onAlarm.addListener).toHaveBeenCalledTimes(1);
  });
});
