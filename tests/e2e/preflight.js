const OPTIONS_PAGE_PATH = 'pages/options/options.html';
const ACCOUNT_CAPABILITY_TIMEOUT_MS = 30_000;

class BuildConfigurationMismatchError extends Error {}

function parseExtensionServiceWorkerUrl(serviceWorkerUrl, expectedServiceWorkerPath) {
  let parsedUrl;

  try {
    parsedUrl = new URL(serviceWorkerUrl);
  } catch (error) {
    throw new Error(`Invalid Service Worker URL: ${String(serviceWorkerUrl)}`, { cause: error });
  }

  if (parsedUrl.protocol !== 'chrome-extension:' || !parsedUrl.hostname) {
    throw new Error(`Unexpected Service Worker URL protocol or host: ${serviceWorkerUrl}`);
  }

  if (expectedServiceWorkerPath) {
    const normalizedExpectedPath = expectedServiceWorkerPath.startsWith('/')
      ? expectedServiceWorkerPath
      : `/${expectedServiceWorkerPath}`;
    if (parsedUrl.pathname !== normalizedExpectedPath) {
      throw new Error(
        `Loaded Service Worker path mismatch with manifest background.service_worker: expected ${normalizedExpectedPath}, received ${parsedUrl.pathname}`
      );
    }
  }

  return parsedUrl.hostname;
}

/**
 * 在瀏覽器頁面中評估 options 頁面的 account UI 初始化終態：
 * - HTML 初始態：#account-card 有 hidden，#tab-advanced / #section-advanced 無 hidden（回傳 null 繼續等待）
 * - 啟用帳號終態：三者皆無 hidden → { accountUiEnabled: true }
 * - 停用帳號終態：三者皆有 hidden → { accountUiEnabled: false }
 */
function readLoadedAccountUiCapability() {
  const accountCard = document.querySelector('#account-card');
  const advancedTab = document.querySelector('#tab-advanced');
  const advancedSection = document.querySelector('#section-advanced');

  if (!accountCard || !advancedTab || !advancedSection) {
    return null;
  }

  const cardHidden = accountCard.classList.contains('hidden');
  const tabHidden = advancedTab.classList.contains('hidden');
  const sectionHidden = advancedSection.classList.contains('hidden');

  if (!cardHidden && !tabHidden && !sectionHidden) {
    return { accountUiEnabled: true };
  }

  if (cardHidden && tabHidden && sectionHidden) {
    return { accountUiEnabled: false };
  }

  return null;
}

export async function inspectLoadedAccountCapability({
  context,
  serviceWorkerUrl,
  expectedServiceWorkerPath,
}) {
  const extensionId = parseExtensionServiceWorkerUrl(serviceWorkerUrl, expectedServiceWorkerPath);
  const optionsPage = await context.newPage();
  const pageErrors = [];
  const onPageError = error => {
    pageErrors.push(error instanceof Error ? error.message : String(error));
  };

  optionsPage.on?.('pageerror', onPageError);

  let capability;
  let failure;

  try {
    await optionsPage.goto(`chrome-extension://${extensionId}/${OPTIONS_PAGE_PATH}`, {
      waitUntil: 'domcontentloaded',
      timeout: ACCOUNT_CAPABILITY_TIMEOUT_MS,
    });

    const handle = await optionsPage.waitForFunction(readLoadedAccountUiCapability, undefined, {
      timeout: ACCOUNT_CAPABILITY_TIMEOUT_MS,
    });

    capability = await handle.jsonValue();
    if (typeof capability?.accountUiEnabled !== 'boolean') {
      throw new TypeError(
        `Unable to determine loaded options account UI capability (received ${String(capability?.accountUiEnabled)})`
      );
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    const pageErrorSummary =
      pageErrors.length > 0 ? ` (options pageerror: ${pageErrors.join('; ')})` : '';
    failure = new Error(
      `Failed to verify loaded options account UI capability: ${detail}${pageErrorSummary}`,
      { cause: error }
    );
  }

  optionsPage.off?.('pageerror', onPageError);

  try {
    await optionsPage.close();
  } catch (closeError) {
    if (!failure) {
      failure = closeError;
    }
  }

  if (failure) {
    throw failure;
  }

  return capability;
}

export async function runE2EPreflight({
  buildEnv,
  launchExtensionContext,
  waitForExtensionServiceWorker,
  inspectLoadedAccountCapability: inspectCapability,
  expectedServiceWorkerPath,
}) {
  if (buildEnv?.ENABLE_ACCOUNT !== true) {
    throw new BuildConfigurationMismatchError(
      `E2E preflight failed [build configuration mismatch]: ENABLE_ACCOUNT must be true (received ${String(buildEnv?.ENABLE_ACCOUNT)})`
    );
  }

  let context;
  let serviceWorkerUrl;
  let failure;

  try {
    context = await launchExtensionContext();
    const serviceWorker = await waitForExtensionServiceWorker(context);
    serviceWorkerUrl = serviceWorker.url();

    if (typeof inspectCapability === 'function') {
      const capability = await inspectCapability({
        context,
        serviceWorkerUrl,
        expectedServiceWorkerPath,
      });

      if (capability?.accountUiEnabled !== true) {
        throw new BuildConfigurationMismatchError(
          `E2E preflight failed [build configuration mismatch]: source ENABLE_ACCOUNT is true, but loaded artifact account UI capability is ${String(capability?.accountUiEnabled)}. Run "npm run build:prod" to sync dist/ with scripts/config/env/build.js.`
        );
      }
    }
  } catch (error) {
    if (error instanceof BuildConfigurationMismatchError) {
      failure = error;
    } else {
      const detail = error instanceof Error ? error.message : String(error);
      failure = new Error(`E2E preflight failed [環境啟動失敗]: ${detail}`, { cause: error });
    }
  }

  try {
    await context?.close();
  } catch (cleanupError) {
    const detail = cleanupError instanceof Error ? cleanupError.message : String(cleanupError);

    if (failure) {
      failure.message += ` (context cleanup also failed: ${detail})`;
      failure.cleanupError = cleanupError;
    } else {
      failure = new Error(
        `E2E preflight failed [環境啟動失敗]: context cleanup failed: ${detail}`,
        { cause: cleanupError }
      );
    }
  }

  if (failure) {
    throw failure;
  }

  return serviceWorkerUrl;
}
