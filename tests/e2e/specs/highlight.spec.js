import { test, expect } from '../fixtures.js';
import {
  ensureHighlighterReadyInTab,
  getServiceWorker,
  SHOW_TOOLBAR_RETRY_COUNT,
  SHOW_TOOLBAR_RETRY_DELAY_MS,
} from '../toolbarRetryHelper.js';

const EXAMPLE_URL = 'https://example.com';
const EXAMPLE_URL_WITH_SLASH = 'https://example.com/';
const OPTIONS_PAGE_PATH = 'pages/options/options.html';
const FLOATING_RAIL_SELECTOR = '[id^="notion-floating-rail-host-"][data-rail-owner="true"]';

const getOptionsPageUrl = extensionId => `chrome-extension://${extensionId}/${OPTIONS_PAGE_PATH}`;

const seedHighlightStateAndResolveTabId = async ({ context, extensionId }) => {
  const optionsPage = await context.newPage();
  await optionsPage.goto(getOptionsPageUrl(extensionId));

  const targetTabId = await optionsPage.evaluate(async mockUrl => {
    const mockPageId = 'test-page-id';

    await chrome.storage.sync.set({
      notionApiKey: 'notion_test_key',
      notionDatabaseId: 'test_db_id',
    });

    await chrome.storage.local.set({
      [`saved_${mockUrl}`]: {
        notionPageId: mockPageId,
        notionUrl: 'https://notion.so/test-page',
        title: 'Example Domain',
        savedAt: Date.now(),
        lastVerifiedAt: Date.now(),
      },
    });

    const tabs = await chrome.tabs.query({});
    const target = tabs.find(tab => tab.url?.includes('example.com'));
    return target ? target.id : null;
  }, EXAMPLE_URL_WITH_SLASH);

  await optionsPage.close();
  return targetTabId;
};

const injectContentBundleAndShowToolbar = async (serviceWorker, targetTabId) => {
  try {
    return await serviceWorker.evaluate(ensureHighlighterReadyInTab, {
      tabId: targetTabId,
      retryCount: SHOW_TOOLBAR_RETRY_COUNT,
      retryDelayMs: SHOW_TOOLBAR_RETRY_DELAY_MS,
      bundleInjectionMode: 'always',
      throwOnFailure: true,
    });
  } catch (error) {
    return { success: false, error: error.message };
  }
};

const readToastWireState = async (serviceWorker, targetTabId) => {
  return serviceWorker.evaluate(async tabId => {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const v2 = globalThis.HighlighterV2;
        return {
          hasV2: Boolean(v2),
          hasToast: Boolean(v2?.toast),
          toastShowIsFn: typeof v2?.toast?.show === 'function',
          managerToastIsSameInstance: v2?.manager?.toast === v2?.toast,
        };
      },
    });
    return result.result;
  }, targetTabId);
};

const seedLocalHighlightAndResolveTabId = async ({ context, extensionId }) => {
  const optionsPage = await context.newPage();
  await optionsPage.goto(getOptionsPageUrl(extensionId));

  const targetPage = await context.newPage();
  await targetPage.goto(EXAMPLE_URL);
  const rangeInfo = await targetPage.evaluate(() => {
    document.body.innerHTML =
      '<main><p id="e2e-highlight-target">Offline restore target text.</p></main>';
    const textNode = document.querySelector('#e2e-highlight-target').firstChild;
    const range = document.createRange();
    range.setStart(textNode, 0);
    range.setEnd(textNode, textNode.textContent.length);

    const getNodePath = node => {
      const steps = [];
      let current = node;
      while (current && current !== document.body) {
        const parent = current.parentNode;
        const siblings = Array.from(parent.childNodes).filter(
          sibling => sibling.nodeType === current.nodeType && sibling.nodeName === current.nodeName
        );
        steps.unshift(
          `${current.nodeType === Node.TEXT_NODE ? 'text' : current.nodeName.toLowerCase()}[${siblings.indexOf(current)}]`
        );
        current = parent;
      }
      return steps.join('/');
    };

    return {
      startContainerPath: getNodePath(range.startContainer),
      startOffset: range.startOffset,
      endContainerPath: getNodePath(range.endContainer),
      endOffset: range.endOffset,
      prefix: '',
      suffix: '',
    };
  });
  const canonicalUrl = new URL(EXAMPLE_URL).toString();

  const targetTabId = await optionsPage.evaluate(
    async ({ url, savedRangeInfo }) => {
      const pageState = {
        url,
        highlights: [
          {
            id: 'h1',
            text: 'Offline restore target text.',
            color: 'yellow',
            timestamp: Date.now(),
            rangeInfo: savedRangeInfo,
          },
        ],
      };

      await chrome.storage.local.set({
        [`page_${url}`]: pageState,
      });

      const tabs = await chrome.tabs.query({});
      const target = tabs.find(tab => tab.url?.includes('example.com'));
      return target ? target.id : null;
    },
    { url: canonicalUrl, savedRangeInfo: rangeInfo }
  );

  await optionsPage.close();
  return { targetPage, targetTabId };
};

test.describe('Highlighting Feature', () => {
  test('should inject highlighter script via direct Service Worker injection', async ({
    context,
    extensionId,
  }) => {
    const page = await context.newPage();
    await page.goto(EXAMPLE_URL);

    const targetTabId = await seedHighlightStateAndResolveTabId({ context, extensionId });
    expect(targetTabId).not.toBeNull();

    const serviceWorker = await getServiceWorker(context);
    const injectionResult = await injectContentBundleAndShowToolbar(serviceWorker, targetTabId);

    expect(injectionResult.success, `Injection failed: ${injectionResult.error}`).toBe(true);

    await page.waitForSelector(FLOATING_RAIL_SELECTOR, {
      timeout: 5000,
      state: 'attached',
    });

    const toastWireResult = await readToastWireState(serviceWorker, targetTabId);

    expect(toastWireResult.hasV2).toBe(true);
    expect(toastWireResult.hasToast).toBe(true);
    expect(toastWireResult.toastShowIsFn).toBe(true);
    expect(toastWireResult.managerToastIsSameInstance).toBe(true);
  });

  test('should restore local highlights after an offline page reopen', async ({
    context,
    extensionId,
  }) => {
    const fixtureHtml =
      '<!doctype html><html><body><main><p id="e2e-highlight-target">Offline restore target text.</p></main></body></html>';
    await context.route(EXAMPLE_URL, route =>
      route.fulfill({ contentType: 'text/html; charset=utf-8', body: fixtureHtml })
    );

    const { targetPage, targetTabId } = await seedLocalHighlightAndResolveTabId({
      context,
      extensionId,
    });
    expect(targetTabId).not.toBeNull();

    const serviceWorker = await getServiceWorker(context);
    await context.setOffline(true);
    await targetPage.reload();
    expect(await targetPage.evaluate(() => navigator.onLine)).toBe(false);
    const injectionResult = await injectContentBundleAndShowToolbar(serviceWorker, targetTabId);

    expect(injectionResult.success, `Injection failed: ${injectionResult.error}`).toBe(true);

    let restored = null;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      restored = await serviceWorker.evaluate(async tabId => {
        const [result] = await chrome.scripting.executeScript({
          target: { tabId },
          func: () => ({
            text: globalThis.HighlighterV2?.manager?.highlights?.get('h1')?.text,
            highlightCount: globalThis.HighlighterV2?.manager?.highlights?.size ?? 0,
            cssHighlightCount: globalThis.CSS?.highlights
              ? Array.from(globalThis.CSS.highlights).filter(([, highlight]) => highlight.size > 0)
                  .length
              : 0,
          }),
        });
        return result.result;
      }, targetTabId);

      if (restored.highlightCount === 1) {
        break;
      }
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    expect(restored.text).toBe('Offline restore target text.');
    expect(restored.highlightCount).toBe(1);
    expect(restored.cssHighlightCount).toBeGreaterThan(0);
  });
});
