import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import playwrightConfig from '../../../playwright.config.js';
import {
  OFFLINE_EXTERNAL_NETWORK_PROXY,
  SERVICE_WORKER_BOOTSTRAP_URL,
  launchExtensionContext,
  waitForExtensionServiceWorker,
} from '../../../tests/e2e/fixtures.js';
import {
  DEFAULT_EXPECTED_SERVICE_WORKER_PATH,
  inspectLoadedAccountCapability,
  runE2EPreflight,
} from '../../../tests/e2e/preflight.js';

const OPTIONS_HTML_SOURCE = fs.readFileSync('pages/options/options.html', 'utf8');

function mountHtmlIntoDocumentBody(html) {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const importedNodes = [...parsed.body.childNodes].map(node => document.importNode(node, true));
  document.body.replaceChildren(...importedNodes);
}

describe('Playwright E2E preflight contract', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });
  it('accepts account-enabled build config and loaded artifact capability, then closes the preflight context', async () => {
    const context = { close: vi.fn().mockResolvedValue(undefined) };
    const serviceWorker = {
      url: () => 'chrome-extension://extension-id/dist/scripts/background.js',
    };
    const launchExtensionContext = vi.fn().mockResolvedValue(context);
    const waitForExtensionServiceWorker = vi.fn().mockResolvedValue(serviceWorker);
    const inspectLoadedAccountCapabilityMock = vi.fn().mockResolvedValue({
      accountUiEnabled: true,
    });

    const serviceWorkerUrl = await runE2EPreflight({
      buildEnv: { ENABLE_ACCOUNT: true },
      launchExtensionContext,
      waitForExtensionServiceWorker,
      inspectLoadedAccountCapability: inspectLoadedAccountCapabilityMock,
      expectedServiceWorkerPath: 'dist/scripts/background.js',
    });

    expect(serviceWorkerUrl).toBe('chrome-extension://extension-id/dist/scripts/background.js');
    expect(launchExtensionContext).toHaveBeenCalledTimes(1);
    expect(waitForExtensionServiceWorker).toHaveBeenCalledWith(context);
    expect(inspectLoadedAccountCapabilityMock).toHaveBeenCalledWith({
      context,
      serviceWorkerUrl: 'chrome-extension://extension-id/dist/scripts/background.js',
      expectedServiceWorkerPath: 'dist/scripts/background.js',
    });
    expect(context.close).toHaveBeenCalledTimes(1);
  });

  it('rejects source-vs-bundle account capability mismatch as build configuration mismatch and closes the context', async () => {
    const context = { close: vi.fn().mockResolvedValue(undefined) };
    const serviceWorker = {
      url: () => 'chrome-extension://extension-id/dist/scripts/background.js',
    };

    await expect(
      runE2EPreflight({
        buildEnv: { ENABLE_ACCOUNT: true },
        launchExtensionContext: vi.fn().mockResolvedValue(context),
        waitForExtensionServiceWorker: vi.fn().mockResolvedValue(serviceWorker),
        inspectLoadedAccountCapability: vi.fn().mockResolvedValue({
          accountUiEnabled: false,
        }),
      })
    ).rejects.toThrow(
      /E2E preflight failed \[build configuration mismatch\]:.*source ENABLE_ACCOUNT is true.*loaded artifact.*false.*npm run build:prod/
    );

    expect(context.close).toHaveBeenCalledTimes(1);
  });

  it('preserves build configuration mismatch when context cleanup also fails', async () => {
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
        inspectLoadedAccountCapability: vi.fn().mockResolvedValue({
          accountUiEnabled: false,
        }),
      })
    ).rejects.toMatchObject({
      message: expect.stringMatching(/\[build configuration mismatch\].*cleanup also failed/),
      cleanupError,
    });
  });

  it('classifies loaded artifact inspection errors as environment startup failures', async () => {
    const inspectError = new Error('Options page failed to initialize');
    const context = { close: vi.fn().mockResolvedValue(undefined) };
    const serviceWorker = {
      url: () => 'chrome-extension://extension-id/dist/scripts/background.js',
    };

    await expect(
      runE2EPreflight({
        buildEnv: { ENABLE_ACCOUNT: true },
        launchExtensionContext: vi.fn().mockResolvedValue(context),
        waitForExtensionServiceWorker: vi.fn().mockResolvedValue(serviceWorker),
        inspectLoadedAccountCapability: vi.fn().mockRejectedValue(inspectError),
      })
    ).rejects.toMatchObject({
      message: expect.stringContaining('[環境啟動失敗]'),
      cause: inspectError,
    });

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

  it('does not skip artifact checks when inspectLoadedAccountCapability or expectedServiceWorkerPath are omitted or invalid', async () => {
    const launchExtensionContextMock = vi.fn();

    await expect(
      runE2EPreflight({
        buildEnv: { ENABLE_ACCOUNT: true },
        launchExtensionContext: launchExtensionContextMock,
        waitForExtensionServiceWorker: vi.fn(),
        inspectLoadedAccountCapability: null,
      })
    ).rejects.toThrow(/inspectLoadedAccountCapability/);

    await expect(
      runE2EPreflight({
        buildEnv: { ENABLE_ACCOUNT: true },
        launchExtensionContext: launchExtensionContextMock,
        waitForExtensionServiceWorker: vi.fn(),
        inspectLoadedAccountCapability: vi.fn(),
        expectedServiceWorkerPath: '   ',
      })
    ).rejects.toThrow(/background\.service_worker/);

    expect(launchExtensionContextMock).not.toHaveBeenCalled();
  });

  it('classifies Service Worker manifest path mismatch as build configuration mismatch and closes the context', async () => {
    const context = {
      newPage: vi.fn(),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const serviceWorker = {
      url: () => 'chrome-extension://extension-id/scripts/unexpected.js',
    };

    await expect(
      runE2EPreflight({
        buildEnv: { ENABLE_ACCOUNT: true },
        launchExtensionContext: vi.fn().mockResolvedValue(context),
        waitForExtensionServiceWorker: vi.fn().mockResolvedValue(serviceWorker),
      })
    ).rejects.toThrow(
      /E2E preflight failed \[build configuration mismatch\]:.*background\.service_worker.*npm run build:prod/
    );

    expect(context.newPage).not.toHaveBeenCalled();
    expect(context.close).toHaveBeenCalledTimes(1);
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
        inspectLoadedAccountCapability: vi.fn().mockResolvedValue({
          accountUiEnabled: true,
        }),
      })
    ).rejects.toMatchObject({
      message: expect.stringMatching(/\[環境啟動失敗\].*cleanup failed/),
      cause: cleanupError,
    });
  });

  it('configures launch-time proxy network isolation only when blockExternalNetwork is enabled', async () => {
    const fakeContext = { close: vi.fn() };
    const launchSpy = vi.spyOn(chromium, 'launchPersistentContext').mockResolvedValue(fakeContext);

    await launchExtensionContext({ blockExternalNetwork: true });
    await launchExtensionContext();

    expect(launchSpy).toHaveBeenCalledTimes(2);
    expect(launchSpy.mock.calls[0][1]).toMatchObject({
      proxy: OFFLINE_EXTERNAL_NETWORK_PROXY,
    });
    expect(launchSpy.mock.calls[0][1].proxy).toEqual({
      server: 'http://127.0.0.1:0',
      bypass: '127.0.0.1',
    });
    expect(launchSpy.mock.calls[1][1].proxy).toBeUndefined();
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
    expect(context.waitForEvent).toHaveBeenCalledWith('serviceworker', { timeout: 30_000 });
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
      expect(context.waitForEvent).toHaveBeenCalledWith('serviceworker', { timeout: 30_000 });
      expect(tempPage.unroute).toHaveBeenCalledTimes(1);
      expect(tempPage.close).toHaveBeenCalledTimes(1);
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it.each([
    ['enabled', true],
    ['disabled', false],
  ])(
    'evaluates the real options.html DOM predicate for account UI %s capability and closes the page',
    async (_label, expectedEnabled) => {
      mountHtmlIntoDocumentBody(OPTIONS_HTML_SOURCE);

      const optionsPage = {
        on: vi.fn(),
        off: vi.fn(),
        goto: vi.fn().mockResolvedValue(undefined),
        waitForFunction: vi.fn(async predicate => {
          // 1. 驗證未初始化的原生 options.html DOM 會回傳 null（等待 initAccountUI 執行）
          expect(predicate()).toBeNull();

          // 2. 模擬 initAccountUI() 根據 ENABLE_ACCOUNT 落地的互斥 DOM 終態
          if (expectedEnabled) {
            document.querySelector('#account-card').classList.remove('hidden');
          } else {
            document.querySelector('#tab-advanced').classList.add('hidden');
            document.querySelector('#section-advanced').classList.add('hidden');
          }

          const resolved = predicate();
          expect(resolved).toEqual({ accountUiEnabled: expectedEnabled });
          return { jsonValue: vi.fn().mockResolvedValue(resolved) };
        }),
        close: vi.fn().mockResolvedValue(undefined),
      };
      const context = {
        newPage: vi.fn().mockResolvedValue(optionsPage),
      };

      const result = await inspectLoadedAccountCapability({
        context,
        serviceWorkerUrl: `chrome-extension://abcdef123456/${DEFAULT_EXPECTED_SERVICE_WORKER_PATH}`,
      });

      expect(result).toEqual({ accountUiEnabled: expectedEnabled });
      expect(optionsPage.goto).toHaveBeenCalledWith(
        'chrome-extension://abcdef123456/pages/options/options.html',
        { waitUntil: 'domcontentloaded', timeout: 30_000 }
      );
      expect(optionsPage.waitForFunction).toHaveBeenCalledTimes(1);
      expect(optionsPage.close).toHaveBeenCalledTimes(1);
    }
  );

  it('returns null from the options DOM predicate when required account UI elements are missing', async () => {
    const partialCard = document.createElement('div');
    partialCard.id = 'account-card';
    document.body.replaceChildren(partialCard);
    let predicateResult;
    const optionsPage = {
      on: vi.fn(),
      off: vi.fn(),
      goto: vi.fn().mockResolvedValue(undefined),
      waitForFunction: vi.fn(async predicate => {
        predicateResult = predicate();
        throw new Error('Timeout waiting for account UI');
      }),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const context = {
      newPage: vi.fn().mockResolvedValue(optionsPage),
    };

    await expect(
      inspectLoadedAccountCapability({
        context,
        serviceWorkerUrl: `chrome-extension://abcdef123456/${DEFAULT_EXPECTED_SERVICE_WORKER_PATH}`,
      })
    ).rejects.toThrow(/Timeout waiting for account UI/);

    expect(predicateResult).toBeNull();
    expect(optionsPage.close).toHaveBeenCalledTimes(1);
  });

  it('rejects Service Worker URL whose path does not match manifest background.service_worker with build configuration mismatch', async () => {
    const context = { newPage: vi.fn() };

    await expect(
      inspectLoadedAccountCapability({
        context,
        serviceWorkerUrl: 'chrome-extension://abcdef123456/scripts/unexpected.js',
        expectedServiceWorkerPath: 'dist/scripts/background.js',
      })
    ).rejects.toThrow(
      /E2E preflight failed \[build configuration mismatch\]:.*background\.service_worker.*npm run build:prod/
    );

    expect(context.newPage).not.toHaveBeenCalled();
  });

  it('rejects with pageerror details and closes the options page when options initialization fails', async () => {
    const pageError = new Error('Failed to load dist/pages/options.js');
    let pageErrorListener;
    const optionsPage = {
      on: vi.fn((event, listener) => {
        if (event === 'pageerror') {
          pageErrorListener = listener;
        }
      }),
      off: vi.fn(),
      goto: vi.fn(async () => {
        pageErrorListener?.(pageError);
      }),
      waitForFunction: vi.fn().mockRejectedValue(new Error('Timeout waiting for account UI')),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const context = {
      newPage: vi.fn().mockResolvedValue(optionsPage),
    };

    await expect(
      inspectLoadedAccountCapability({
        context,
        serviceWorkerUrl: 'chrome-extension://abcdef123456/dist/scripts/background.js',
        expectedServiceWorkerPath: 'dist/scripts/background.js',
      })
    ).rejects.toThrow(/Failed to load dist\/pages\/options\.js/);

    expect(optionsPage.off).toHaveBeenCalledWith('pageerror', pageErrorListener);
    expect(optionsPage.close).toHaveBeenCalledTimes(1);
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
