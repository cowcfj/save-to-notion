import { test as base, chromium } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';

export const SERVICE_WORKER_BOOTSTRAP_URL = 'http://127.0.0.1/__e2e_service_worker_bootstrap__';

// 啟動前即套用於 Chromium 網路層，確保頁面與 MV3 Service Worker 的外部請求皆無法連線，僅放行 127.0.0.1 本機 bootstrap
export const OFFLINE_EXTERNAL_NETWORK_PROXY = Object.freeze({
  server: 'http://127.0.0.1:0',
  bypass: '127.0.0.1',
});

const SERVICE_WORKER_BOOTSTRAP_HTML =
  '<!doctype html><html><head><meta charset="utf-8"><title>E2E Service Worker Bootstrap</title></head><body></body></html>';

export async function launchExtensionContext({ blockExternalNetwork = false } = {}) {
  const pathToExtension = process.cwd();

  if (!fs.existsSync(path.join(pathToExtension, 'manifest.json'))) {
    throw new Error(
      `Extension manifest not found at ${pathToExtension}. Please check the extension structure.`
    );
  }

  const ciArgs = process.env.CI
    ? [
        '--headless=new',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-software-rasterizer',
      ]
    : [];

  return chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: false,
    timeout: 60_000,
    ...(blockExternalNetwork ? { proxy: { ...OFFLINE_EXTERNAL_NETWORK_PROXY } } : {}),
    args: [
      ...ciArgs,
      `--disable-extensions-except=${pathToExtension}`,
      `--load-extension=${pathToExtension}`,
    ],
  });
}

function resolveTimedOutServiceWorker(context) {
  const pages = context.pages();
  const workers = context.serviceWorkers();
  console.error(
    `[E2E Debug] 等待 Service Worker 超時。當前頁面數: ${pages.length}, Service Workers: ${workers.length}`
  );
  pages.forEach((page, idx) => {
    console.error(`[E2E Debug] 頁面 ${idx}: ${page.url()}`);
  });

  const [background] = workers;
  if (!background) {
    throw new Error('Extension Service Worker 未能啟動。請確認 Extension 構建正確。');
  }
  return background;
}

async function cleanupBootstrapPage({
  tempPage,
  routeRegistered,
  bootstrapRouteHandler,
  primaryFailure,
}) {
  let failure = primaryFailure;

  if (routeRegistered) {
    try {
      await tempPage.unroute?.(SERVICE_WORKER_BOOTSTRAP_URL, bootstrapRouteHandler);
    } catch (unrouteError) {
      failure ??= unrouteError;
    }
  }

  try {
    await tempPage.close();
  } catch (closeError) {
    failure ??= closeError;
  }

  return failure;
}

export async function waitForExtensionServiceWorker(context) {
  const [existingWorker] = context.serviceWorkers();
  if (existingWorker) {
    return existingWorker;
  }

  const serviceWorkerPromise = context.waitForEvent('serviceworker', {
    timeout: 30_000,
  });
  serviceWorkerPromise.catch(() => {});
  const tempPage = await context.newPage();
  // 使用本機離線回應觸發 http://*/* content script 與 extension 載入，避免依賴外部網路
  const bootstrapRouteHandler = route =>
    route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: SERVICE_WORKER_BOOTSTRAP_HTML,
    });

  let background;
  let routeRegistered = false;
  let failure;

  try {
    await tempPage.route(SERVICE_WORKER_BOOTSTRAP_URL, bootstrapRouteHandler);
    routeRegistered = true;

    await tempPage.goto(SERVICE_WORKER_BOOTSTRAP_URL, {
      waitUntil: 'domcontentloaded',
      timeout: 30_000,
    });

    background = await serviceWorkerPromise.catch(() => resolveTimedOutServiceWorker(context));
  } catch (error) {
    failure = error;
  }

  failure = await cleanupBootstrapPage({
    tempPage,
    routeRegistered,
    bootstrapRouteHandler,
    primaryFailure: failure,
  });

  if (failure) {
    throw failure;
  }

  return background;
}

export const test = base.extend({
  context: async ({ browserName: _ }, use) => {
    const context = await launchExtensionContext();

    try {
      await use(context);
    } finally {
      await context.close();
    }
  },

  extensionId: async ({ context }, use) => {
    const background = await waitForExtensionServiceWorker(context);
    const extensionId = background.url().split('/')[2];
    await use(extensionId);
  },
});

export const expect = base.expect;
