import { describe, expect, it, vi } from 'vitest';
import playwrightConfig from '../../../playwright.config.js';
import {
  SERVICE_WORKER_BOOTSTRAP_URL,
  waitForExtensionServiceWorker,
} from '../../../tests/e2e/fixtures.js';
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

  it('returns an existing Service Worker without opening a bootstrap page', async () => {
    const existingWorker = {
      url: () => 'chrome-extension://extension-id/dist/scripts/background.js',
    };
    const context = {
      serviceWorkers: () => [existingWorker],
      waitForEvent: vi.fn(),
      newPage: vi.fn(),
    };

    const worker = await waitForExtensionServiceWorker(context);

    expect(worker).toBe(existingWorker);
    expect(context.waitForEvent).not.toHaveBeenCalled();
    expect(context.newPage).not.toHaveBeenCalled();
  });

  it('bootstraps the Service Worker via an offline local route instead of external network', async () => {
    const startedWorker = {
      url: () => 'chrome-extension://extension-id/dist/scripts/background.js',
    };
    let registeredPattern;
    let registeredHandler;
    let fulfillPayload;
    const tempPage = {
      route: vi.fn(async (pattern, handler) => {
        registeredPattern = pattern;
        registeredHandler = handler;
      }),
      unroute: vi.fn().mockResolvedValue(undefined),
      goto: vi.fn(async url => {
        await registeredHandler({
          fulfill: async payload => {
            fulfillPayload = payload;
          },
          request: () => ({ url: () => url }),
        });
      }),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const context = {
      serviceWorkers: () => [],
      waitForEvent: vi.fn().mockResolvedValue(startedWorker),
      newPage: vi.fn().mockResolvedValue(tempPage),
    };

    const worker = await waitForExtensionServiceWorker(context);

    expect(worker).toBe(startedWorker);
    expect(typeof SERVICE_WORKER_BOOTSTRAP_URL).toBe('string');
    const bootstrapUrl = new URL(SERVICE_WORKER_BOOTSTRAP_URL);
    expect(bootstrapUrl.protocol).toBe('http:');
    expect(bootstrapUrl.hostname).toBe('127.0.0.1');
    expect(SERVICE_WORKER_BOOTSTRAP_URL).not.toContain('example.com');
    expect(registeredPattern).toBe(SERVICE_WORKER_BOOTSTRAP_URL);
    expect(tempPage.goto).toHaveBeenCalledWith(SERVICE_WORKER_BOOTSTRAP_URL, {
      waitUntil: 'domcontentloaded',
      timeout: 30_000,
    });
    expect(fulfillPayload).toEqual({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: expect.stringContaining('<!doctype html>'),
    });
    expect(tempPage.unroute).toHaveBeenCalledWith(SERVICE_WORKER_BOOTSTRAP_URL, registeredHandler);
    expect(tempPage.close).toHaveBeenCalledTimes(1);
  });

  it('handles a pending Service Worker rejection when offline bootstrap route setup fails', async () => {
    const routeError = new Error('Route registration failed');
    const workerError = new Error('Service Worker event ended');
    let rejectWorkerEvent;
    const workerPromise = new Promise((_resolve, reject) => {
      rejectWorkerEvent = reject;
    });
    const catchSpy = vi.spyOn(workerPromise, 'catch');
    const tempPage = {
      route: vi.fn().mockRejectedValue(routeError),
      unroute: vi.fn().mockResolvedValue(undefined),
      goto: vi.fn(),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const context = {
      serviceWorkers: () => [],
      waitForEvent: () => workerPromise,
      newPage: vi.fn().mockResolvedValue(tempPage),
    };

    await expect(waitForExtensionServiceWorker(context)).rejects.toBe(routeError);
    expect(catchSpy).toHaveBeenCalledWith(expect.any(Function));
    expect(tempPage.goto).not.toHaveBeenCalled();
    expect(tempPage.close).toHaveBeenCalledTimes(1);

    rejectWorkerEvent(workerError);
    await expect(workerPromise).rejects.toBe(workerError);
  });

  it('handles a pending Service Worker rejection when page navigation fails and preserves the navigation error on cleanup failure', async () => {
    const navigationError = new Error('Temporary page navigation failed');
    const cleanupError = new Error('Temporary page close failed');
    const workerError = new Error('Service Worker event ended');
    let rejectWorkerEvent;
    const workerPromise = new Promise((_resolve, reject) => {
      rejectWorkerEvent = reject;
    });
    const catchSpy = vi.spyOn(workerPromise, 'catch');
    const tempPage = {
      route: vi.fn().mockResolvedValue(undefined),
      unroute: vi.fn().mockResolvedValue(undefined),
      goto: vi.fn().mockRejectedValue(navigationError),
      close: vi.fn().mockRejectedValue(cleanupError),
    };
    const context = {
      serviceWorkers: () => [],
      waitForEvent: () => workerPromise,
      newPage: vi.fn().mockResolvedValue(tempPage),
    };

    await expect(waitForExtensionServiceWorker(context)).rejects.toBe(navigationError);
    expect(catchSpy).toHaveBeenCalledWith(expect.any(Function));
    expect(tempPage.unroute).toHaveBeenCalledTimes(1);
    expect(tempPage.close).toHaveBeenCalledTimes(1);

    rejectWorkerEvent(workerError);
    await expect(workerPromise).rejects.toBe(workerError);
  });

  it('cleans up the bootstrap page and throws when Service Worker startup times out', async () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const tempPage = {
      route: vi.fn().mockResolvedValue(undefined),
      unroute: vi.fn().mockResolvedValue(undefined),
      goto: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const context = {
      serviceWorkers: () => [],
      pages: () => [{ url: () => SERVICE_WORKER_BOOTSTRAP_URL }],
      waitForEvent: vi.fn().mockRejectedValue(new Error('Timeout')),
      newPage: vi.fn().mockResolvedValue(tempPage),
    };

    try {
      await expect(waitForExtensionServiceWorker(context)).rejects.toThrow(
        'Extension Service Worker 未能啟動。請確認 Extension 構建正確。'
      );
      expect(tempPage.unroute).toHaveBeenCalledTimes(1);
      expect(tempPage.close).toHaveBeenCalledTimes(1);
    } finally {
      consoleErrorSpy.mockRestore();
    }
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
