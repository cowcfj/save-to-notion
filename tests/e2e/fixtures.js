import { test as base, chromium } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';

export async function launchExtensionContext() {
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
    args: [
      ...ciArgs,
      `--disable-extensions-except=${pathToExtension}`,
      `--load-extension=${pathToExtension}`,
    ],
  });
}

export async function waitForExtensionServiceWorker(context) {
  let [background] = context.serviceWorkers();

  if (!background) {
    const serviceWorkerPromise = context.waitForEvent('serviceworker', {
      timeout: 30_000,
    });
    serviceWorkerPromise.catch(() => {});
    const tempPage = await context.newPage();

    try {
      await tempPage.goto('https://example.com', {
        waitUntil: 'domcontentloaded',
        timeout: 30_000,
      });

      try {
        background = await serviceWorkerPromise;
      } catch {
        const pages = context.pages();
        const workers = context.serviceWorkers();
        console.error(
          `[E2E Debug] 等待 Service Worker 超時。當前頁面數: ${pages.length}, Service Workers: ${workers.length}`
        );
        pages.forEach((page, idx) => {
          console.error(`[E2E Debug] 頁面 ${idx}: ${page.url()}`);
        });

        [background] = workers;
        if (!background) {
          throw new Error('Extension Service Worker 未能啟動。請確認 Extension 構建正確。');
        }
      }
    } finally {
      await tempPage.close();
    }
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
