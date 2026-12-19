import fs from 'node:fs';
import path from 'node:path';
import { expect } from '@playwright/test';
import { BUILD_ENV } from '../../../scripts/config/env/build.js';
import { launchExtensionContext, waitForExtensionServiceWorker, test } from '../fixtures.js';
import { inspectLoadedAccountCapability, runE2EPreflight } from '../preflight.js';

const manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'manifest.json'), 'utf8'));
const expectedServiceWorkerPath = manifest?.background?.service_worker;

async function launchOfflinePreflightContext() {
  const context = await launchExtensionContext();
  // 阻擋非本機外部 HTTP/HTTPS 請求，確保 preflight 啟動與 artifact 檢查全程不依賴外部網路
  await context.route(/^https?:\/\/(?!127\.0\.0\.1(?:\/|:|$))/, route => route.abort());
  return context;
}

test('extension browser, Service Worker, and loaded artifact capability match before functional E2E', async () => {
  const serviceWorkerUrl = await runE2EPreflight({
    buildEnv: BUILD_ENV,
    launchExtensionContext: launchOfflinePreflightContext,
    waitForExtensionServiceWorker,
    inspectLoadedAccountCapability,
    expectedServiceWorkerPath,
  });

  const normalizedExpectedPath = expectedServiceWorkerPath.startsWith('/')
    ? expectedServiceWorkerPath
    : `/${expectedServiceWorkerPath}`;
  const parsedUrl = new URL(serviceWorkerUrl);

  expect(parsedUrl.protocol).toBe('chrome-extension:');
  expect(parsedUrl.hostname).toBeTruthy();
  expect(parsedUrl.pathname).toBe(normalizedExpectedPath);
});
