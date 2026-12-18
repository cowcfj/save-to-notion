import { expect } from '@playwright/test';
import { BUILD_ENV } from '../../../scripts/config/env/build.js';
import { launchExtensionContext, waitForExtensionServiceWorker } from '../fixtures.js';
import { runE2EPreflight } from '../preflight.js';
import { test } from '../fixtures.js';

test('extension browser and Service Worker start before functional E2E', async () => {
  const serviceWorkerUrl = await runE2EPreflight({
    buildEnv: BUILD_ENV,
    launchExtensionContext,
    waitForExtensionServiceWorker,
  });

  expect(serviceWorkerUrl).toMatch(/^chrome-extension:\/\/[^/]+\/.+\.js$/);
});
