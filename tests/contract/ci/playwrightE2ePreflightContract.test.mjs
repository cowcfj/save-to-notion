import { describe, expect, it, vi } from 'vitest';
import playwrightConfig from '../../../playwright.config.js';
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

  it('runs the preflight dependency only for functional Chromium E2E', () => {
    const preflight = playwrightConfig.projects.find(project => project.name === 'preflight');
    const chromium = playwrightConfig.projects.find(project => project.name === 'chromium');
    const perf = playwrightConfig.projects.find(project => project.name === 'perf');

    expect(preflight?.testMatch).toContain('**/specs/preflight.spec.js');
    expect(chromium?.dependencies).toContain('preflight');
    expect(chromium?.testIgnore).toContain('**/preflight.spec.js');
    expect(perf?.dependencies).toBeUndefined();
  });
});
