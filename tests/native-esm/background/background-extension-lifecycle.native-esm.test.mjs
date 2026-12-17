/**
 * @vitest-environment ./tests/native-esm/background/VitestBackgroundVmEnvironment.mjs
 */
import { afterEach, beforeEach, describe, expect, vi, test } from 'vitest';
import {
  cleanup,
  importBackgroundEntrypoint,
  makeDefaultChrome,
  makeLoggerMock,
  registerBackgroundEntrypointMocks,
  unwrapTestExports,
} from './backgroundLifecycleHarness.mjs';

const loggerMock = makeLoggerMock();

registerBackgroundEntrypointMocks({ logger: loggerMock });
await vi.doMock('../../../scripts/background/utils/updateNotificationVersion.js', () => ({
  shouldShowUpdateNotification: vi.fn(() => false),
  __esModule: true,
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
