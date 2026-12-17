/**
 * @vitest-environment ./tests/native-esm/background/VitestBackgroundVmEnvironment.mjs
 */
import { afterEach, beforeEach, describe, expect, vi, test } from 'vitest';
import path from 'node:path';
import {
  assertTrustedBackgroundEntrypointPath,
  assertTrustedBackgroundLifecycleTestSurfacePath,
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
  chrome.runtime.getURL.mockImplementation(path => `chrome-extension://ext-id/${path}`);
  chrome.storage.local.get.mockResolvedValue({ frequency: 'off' });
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

describe('background lifecycle harness source guard', () => {
  test('rejects non-background source paths before VM evaluation', async () => {
    const trustedPath = path.resolve(process.cwd(), 'scripts/background.js');
    const untrustedPath = path.resolve(process.cwd(), 'scripts/config/shared/content.js');

    await expect(assertTrustedBackgroundEntrypointPath(trustedPath)).resolves.toBeUndefined();
    await expect(assertTrustedBackgroundEntrypointPath(untrustedPath)).rejects.toThrow(
      'Refusing to evaluate untrusted background entrypoint'
    );
  });

  test('rejects non-lifecycle test surface paths before VM evaluation', async () => {
    const trustedPath = path.resolve(
      process.cwd(),
      'scripts/background/backgroundLifecycleTestSurface.js'
    );
    const untrustedPath = path.resolve(process.cwd(), 'scripts/config/shared/content.js');

    await expect(
      assertTrustedBackgroundLifecycleTestSurfacePath(trustedPath)
    ).resolves.toBeUndefined();
    await expect(assertTrustedBackgroundLifecycleTestSurfacePath(untrustedPath)).rejects.toThrow(
      'Refusing to evaluate untrusted background lifecycle test surface'
    );
  });
});

describe('background lifecycle native ESM', () => {
  test('registers and dispatches onInstalled update/install handlers', () => {
    const onInstalledListener =
      globalThis.chrome.runtime.onInstalled.addListener.mock.calls[0]?.[0];
    expect(typeof onInstalledListener).toBe('function');

    onInstalledListener({ reason: 'update', previousVersion: '1.0.0' });
    expect(loggerMock.ready).toHaveBeenCalledWith(
      '[Lifecycle] Notion Smart Clipper extension ready'
    );
    expect(loggerMock.success).toHaveBeenCalledWith(
      '[Lifecycle] 擴展已更新',
      expect.objectContaining({ previousVersion: '1.0.0', currentVersion: '2.8.1' })
    );

    onInstalledListener({ reason: 'install', previousVersion: undefined });
    expect(globalThis.chrome.tabs.create).toHaveBeenCalledWith({
      url: 'chrome-extension://ext-id/pages/onboarding/onboarding.html',
    });
  });

  test('registers onStartup and onAlarm listeners', () => {
    expect(globalThis.chrome.runtime.onStartup.addListener).toHaveBeenCalledTimes(1);
    expect(globalThis.chrome.runtime.onStartup.addListener.mock.calls[0]?.[0]).toEqual(
      expect.any(Function)
    );
    expect(globalThis.chrome.alarms.onAlarm.addListener).toHaveBeenCalledTimes(1);
  });

  test('exports lifecycle helpers for incumbent parity', () => {
    expect(background.handleExtensionUpdate).toBeDefined();
    expect(background.handleExtensionInstall).toBeDefined();
    expect(background.shouldShowUpdateNotification).toBeDefined();
    expect(background.showUpdateNotification).toBeDefined();
  });

  test('handleExtensionInstall handles non-promise chrome.tabs.create', async () => {
    const onInstalledListener =
      globalThis.chrome.runtime.onInstalled.addListener.mock.calls[0]?.[0];
    expect(typeof onInstalledListener).toBe('function');

    globalThis.chrome.tabs.create.mockResolvedValue({ id: 1 });
    await onInstalledListener({ reason: 'install', previousVersion: undefined });

    expect(globalThis.chrome.tabs.create).toHaveBeenCalledWith({
      url: 'chrome-extension://ext-id/pages/onboarding/onboarding.html',
    });
  });
});
