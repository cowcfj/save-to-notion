import { describe, expect, it, vi } from 'vitest';
import playwrightConfig from '../../../playwright.config.js';
import { waitForExtensionServiceWorker } from '../../../tests/e2e/fixtures.js';
import { runE2EPreflight } from '../../../tests/e2e/preflight.js';

describe('Playwright E2E preflight contract', () => {
  it('accepts account-enabled build config and closes the preflight context', async () => {
    const context = { close: vi.fn().mockResolvedValue(undefined) };
    const serviceWorker = { url: () => 'chrome-extension://extension-id/scripts/background.js' };
    const launchExtensionContext = vi.fn().mockResolvedValue(context);
    const waitForExtensionServiceWorker = vi.fn().mockResolvedValue(serviceWorker);

    const serviceWorkerUrl = await runE2EPreflight({
      buildEnv: { ENABLE_ACCOUNT: true },
      launchExtensionContext,
      waitForExtensionServiceWorker,
    });

    expect(serviceWorkerUrl).toBe('chrome-extension://extension-id/scripts/background.js');
    expect(launchExtensionContext).toHaveBeenCalledTimes(1);
    expect(waitForExtensionServiceWorker).toHaveBeenCalledWith(context);
    expect(context.close).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['false', { ENABLE_ACCOUNT: false }, 'false'],
    ['missing', {}, 'undefined'],
  ])('rejects %s account config before launching Chromium', async (_name, buildEnv, actual) => {
    const launchExtensionContext = vi.fn();

    await expect(
      runE2EPreflight({
        buildEnv,
        launchExtensionContext,
        waitForExtensionServiceWorker: vi.fn(),
      })
    ).rejects.toThrow(
      `E2E preflight failed [build configuration mismatch]: ENABLE_ACCOUNT must be true (received ${actual})`
    );

    expect(launchExtensionContext).not.toHaveBeenCalled();
  });

  it('classifies Chromium launch errors as environment startup failures', async () => {
    const launchError = new Error('Chromium launch denied');
    const launchExtensionContext = vi.fn().mockRejectedValue(launchError);

    await expect(
      runE2EPreflight({
        buildEnv: { ENABLE_ACCOUNT: true },
        launchExtensionContext,
        waitForExtensionServiceWorker: vi.fn(),
      })
    ).rejects.toMatchObject({
      message: expect.stringContaining('[環境啟動失敗]'),
      cause: launchError,
    });
  });

  it('classifies Service Worker failures and closes the launched context', async () => {
    const context = { close: vi.fn().mockResolvedValue(undefined) };
    const workerError = new Error('Service Worker timeout');

    await expect(
      runE2EPreflight({
        buildEnv: { ENABLE_ACCOUNT: true },
        launchExtensionContext: vi.fn().mockResolvedValue(context),
        waitForExtensionServiceWorker: vi.fn().mockRejectedValue(workerError),
      })
    ).rejects.toMatchObject({
      message: expect.stringContaining('[環境啟動失敗]'),
      cause: workerError,
    });

    expect(context.close).toHaveBeenCalledTimes(1);
  });

  it('preserves the startup failure when context cleanup also fails', async () => {
    const workerError = new Error('Service Worker timeout');
    const cleanupError = new Error('Context close failed');
    const context = { close: vi.fn().mockRejectedValue(cleanupError) };

    await expect(
      runE2EPreflight({
        buildEnv: { ENABLE_ACCOUNT: true },
        launchExtensionContext: vi.fn().mockResolvedValue(context),
        waitForExtensionServiceWorker: vi.fn().mockRejectedValue(workerError),
      })
    ).rejects.toMatchObject({
      message: expect.stringMatching(/\[環境啟動失敗\].*cleanup also failed/),
      cause: workerError,
      cleanupError,
    });
  });

  it('classifies a cleanup-only failure as an environment startup failure', async () => {
    const cleanupError = new Error('Context close failed');
    const context = { close: vi.fn().mockRejectedValue(cleanupError) };
    const serviceWorker = {
      url: () => 'chrome-extension://extension-id/dist/scripts/background.js',
    };

    await expect(
      runE2EPreflight({
        buildEnv: { ENABLE_ACCOUNT: true },
        launchExtensionContext: vi.fn().mockResolvedValue(context),
        waitForExtensionServiceWorker: vi.fn().mockResolvedValue(serviceWorker),
      })
    ).rejects.toMatchObject({
      message: expect.stringMatching(/\[環境啟動失敗\].*cleanup failed/),
      cause: cleanupError,
    });
  });

  it('handles a pending Service Worker rejection when page navigation fails', async () => {
    const navigationError = new Error('Temporary page navigation failed');
    const workerError = new Error('Service Worker event ended');
    let rejectWorkerEvent;
    const workerPromise = new Promise((_resolve, reject) => {
      rejectWorkerEvent = reject;
    });
    const catchSpy = vi.spyOn(workerPromise, 'catch');
    const tempPage = {
      goto: vi.fn().mockRejectedValue(navigationError),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const context = {
      serviceWorkers: () => [],
      waitForEvent: () => workerPromise,
      newPage: vi.fn().mockResolvedValue(tempPage),
    };

    await expect(waitForExtensionServiceWorker(context)).rejects.toBe(navigationError);
    expect(catchSpy).toHaveBeenCalledWith(expect.any(Function));
    expect(tempPage.close).toHaveBeenCalledTimes(1);

    rejectWorkerEvent(workerError);
    await expect(workerPromise).rejects.toBe(workerError);
  });

  it('runs the preflight dependency only for functional Chromium E2E', () => {
    const preflight = playwrightConfig.projects.find(project => project.name === 'preflight');
    const chromium = playwrightConfig.projects.find(project => project.name === 'chromium');
    const perf = playwrightConfig.projects.find(project => project.name === 'perf');

    expect(preflight?.testMatch).toContain('**/specs/preflight.spec.js');
    expect(preflight?.timeout).toBe(120_000);
    expect(chromium?.dependencies).toContain('preflight');
    expect(chromium?.testIgnore).toContain('**/preflight.spec.js');
    expect(perf?.dependencies).toBeUndefined();
  });
});
