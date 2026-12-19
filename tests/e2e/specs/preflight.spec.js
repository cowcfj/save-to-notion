import { expect } from '@playwright/test';
import { BUILD_ENV } from '../../../scripts/config/env/build.js';
import { launchExtensionContext, waitForExtensionServiceWorker, test } from '../fixtures.js';
import {
  DEFAULT_EXPECTED_SERVICE_WORKER_PATH,
  inspectLoadedAccountCapability,
  runE2EPreflight,
} from '../preflight.js';

async function waitForIsolatedExtensionServiceWorker(context) {
  const serviceWorker = await waitForExtensionServiceWorker(context);
  // 驗證啟動前套用的 Chromium proxy 網路隔離同時涵蓋 MV3 Service Worker 的外部請求
  const externalFetchBlocked = await serviceWorker.evaluate(async () => {
    try {
      await fetch('https://example.com');
      return false;
    } catch {
      return true;
    }
  });
  expect(externalFetchBlocked).toBe(true);
  return serviceWorker;
}

test('extension browser, Service Worker, and loaded artifact capability match before functional E2E', async () => {
  const serviceWorkerUrl = await runE2EPreflight({
    buildEnv: BUILD_ENV,
    launchExtensionContext: () => launchExtensionContext({ blockExternalNetwork: true }),
    waitForExtensionServiceWorker: waitForIsolatedExtensionServiceWorker,
    inspectLoadedAccountCapability,
    expectedServiceWorkerPath: DEFAULT_EXPECTED_SERVICE_WORKER_PATH,
  });

  const normalizedExpectedPath = DEFAULT_EXPECTED_SERVICE_WORKER_PATH.startsWith('/')
    ? DEFAULT_EXPECTED_SERVICE_WORKER_PATH
    : `/${DEFAULT_EXPECTED_SERVICE_WORKER_PATH}`;
  const parsedUrl = new URL(serviceWorkerUrl);

  expect(parsedUrl.protocol).toBe('chrome-extension:');
  expect(parsedUrl.hostname).toBeTruthy();
  expect(parsedUrl.pathname).toBe(normalizedExpectedPath);
});
