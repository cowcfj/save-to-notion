import { test, expect } from '../fixtures.js';
import { rollup } from 'rollup';
import resolve from '@rollup/plugin-node-resolve';

const rendererBundle = await rollup({
  input: 'pages/popup/popupUI.js',
  plugins: [resolve({ browser: true })],
});
const rendererOutput = await rendererBundle.generate({ format: 'iife', name: 'PopupRenderer' });
const rendererSource = rendererOutput.output[0].code;
await rendererBundle.close();

async function renderScenario(page, scenario = {}) {
  await page.evaluate(`${rendererSource}\n((scenario) => {
    const ui = PopupRenderer;
    const elements = ui.getElements();
    ui.setAccountSectionVisible(elements, true);
    if (scenario.signedIn) {
      ui.updateUIForLoggedInAccount(elements, { displayName: '合成測試帳號', email: 'test@example.invalid' });
    } else { ui.updateUIForLoggedOutAccount(elements); }
    ui.updateUIForUnsavedPage(elements, {});
    if (scenario.saved) ui.updateUIForSavedPage(elements, { notionUrl: 'https://www.notion.so/test' });
    if (scenario.status) ui.setStatus(elements, scenario.status, scenario.color || '', scenario.tone);
    ui.renderDestinationSelector(elements, { profiles: scenario.profiles || [], selectedProfileId: 'selected' });
    ui.showLegacySaveRecovery(elements, scenario.recovery || null);
  })(${JSON.stringify(scenario)})`);
}

/**
 * Popup UI E2E 測試
 * 測試 Popup 的主要功能及 UI 響應
 */

async function setupStorage(context, extensionId) {
  const optionsPage = await context.newPage();
  try {
    await optionsPage.goto(`chrome-extension://${extensionId}/pages/options/options.html`);
    await optionsPage.evaluate(async () => {
      await chrome.storage.sync.set({
        notionApiKey: 'test-key',
        notionDataSourceId: 'test-db',
      });
    });

    // 驗證 storage 已經寫入
    const storageVerified = await optionsPage.evaluate(async () => {
      const data = await chrome.storage.sync.get(['notionApiKey', 'notionDataSourceId']);
      return data.notionApiKey === 'test-key' && data.notionDataSourceId === 'test-db';
    });
    expect(storageVerified).toBe(true);
  } finally {
    await optionsPage.close();
  }
}

test.describe('Popup UI', () => {
  test.beforeEach(async ({ page, extensionId }) => {
    // 每個測試前導航到 Popup 頁面
    await page.goto(`chrome-extension://${extensionId}/pages/popup/popup.html`);
  });

  test('應該顯示初始狀態（提示設置）', async ({ page }) => {
    // 模擬未設置 API Key 的情況 (預設 storage 可能為空)
    await expect(page.locator('#status')).toHaveText(/設定|API Key|資料庫/i);
  });

  test('當設置完成後應該顯示保存按鈕', async ({ page, context, extensionId }) => {
    // 透過 options 頁面設置 storage (確保 extension 實例一致)
    await setupStorage(context, extensionId);

    // 重新載入 popup
    await page.reload();

    // 檢查保存按鈕是否可見
    const saveButton = page.locator('#save-button');
    await expect(saveButton).toBeVisible();

    await expect(page.locator('#status')).toHaveText(/標註/);
  });

  test('production renderer 呈現已保存狀態', async ({ page, context, extensionId }) => {
    // 1. 設置基本 storage
    await setupStorage(context, extensionId);

    // 2. 受控資料交由 production renderer 更新 UI
    await page.reload();
    // 儲存按鈕在靜態 HTML 已可見，等待頁面狀態回應後才模擬已儲存狀態。
    await expect(page.locator('#save-button')).toBeVisible();
    await expect(page.locator('#status')).toHaveText('開始標註');
    await renderScenario(page, { saved: true });

    // 檢查 UI 元素切換
    await expect(page.locator('#save-button')).not.toBeVisible();
    await expect(page.locator('#highlight-button')).toBeVisible();
    const openNotionButton = page.locator('#open-notion-button');
    await expect(openNotionButton).toBeVisible();
    await expect(openNotionButton).toHaveAccessibleName('開啟 Notion');

    const statusText = await page.textContent('#status');
    expect(statusText).toMatch(/頁面已儲存/);
  });
});

for (const colorScheme of ['light', 'dark']) {
  for (const zoom of [1, 1.1]) {
    test(`Popup bounds 與完整目標 ${colorScheme} zoom=${zoom}`, async ({
      page,
      context,
      extensionId,
    }, testInfo) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.setViewportSize({ width: Math.round(320 * zoom), height: 720 });
      await setupStorage(context, extensionId);
      await page.goto(`chrome-extension://${extensionId}/pages/popup/popup.html`);
      await page.reload();
      await expect(page.locator('#status')).toHaveText('開始標註');
      await page.evaluate(zoom => {
        document.body.style.zoom = zoom;
      }, zoom);
      await renderScenario(page, {
        signedIn: true,
        profiles: [
          { id: 'selected', name: '研究Research'.repeat(20) },
          { id: 'other', name: 'A'.repeat(100) },
        ],
      });
      await page.locator('#account-button').evaluate(async el => {
        await Promise.all(el.getAnimations().map(animation => animation.finished));
      });
      const contrast = await page.evaluate(() => {
        const luminance = color => {
          const channels = color
            .match(/[0-9.]+/g)
            .slice(0, 3)
            .map(Number)
            .map(value => {
              const channel = value / 255;
              return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
            });
          return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
        };
        return [
          '#save-button',
          '#manage-button',
          '#highlight-button',
          '#account-button',
          '.destination-menu-item[aria-pressed="true"]',
        ].map(selector => {
          const style = globalThis.getComputedStyle(document.querySelector(selector));
          const values = [luminance(style.color), luminance(style.backgroundColor)].toSorted(
            (a, b) => a - b
          );
          return {
            selector,
            background: style.backgroundColor,
            ratio: (values[1] + 0.05) / (values[0] + 0.05),
          };
        });
      });
      for (const { ratio } of contrast) {
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      }
      await page.locator('#save-button').hover();
      await expect(page.locator('#save-button')).toHaveCSS('background-color', 'rgb(0, 91, 189)');
      await page.mouse.move(0, 0);
      if (colorScheme === 'dark') {
        expect(contrast.find(item => item.selector === '#account-button').background).toBe(
          'rgb(40, 44, 52)'
        );
      }
      const geometry = await page.evaluate(() => {
        const body = document.body.getBoundingClientRect();
        return {
          width: body.width,
          overflow: document.body.scrollWidth > document.body.clientWidth,
          outside: [...document.querySelectorAll('button, a, h2')]
            .filter(el => {
              const rect = el.getBoundingClientRect();
              return rect.width && (rect.left < body.left || rect.right > body.right + 1);
            })
            .map(el => el.id),
        };
      });
      expect(geometry.width).toBeCloseTo(320 * zoom, 0);
      expect(geometry.overflow).toBe(false);
      expect(geometry.outside).toEqual([]);
      await page.locator('#destination-toggle').click();
      await expect(page.locator('.destination-menu-item[aria-pressed="true"]')).toHaveText(
        /研究Research/
      );
      expect(
        await page
          .locator('.destination-menu-item[aria-pressed="true"]')
          .evaluate(el => getComputedStyle(el, '::before').content)
      ).toContain('✓');
      await page.locator('.destination-menu-item').last().focus();
      await expect(page.locator('.destination-menu-item').last()).toBeFocused();
      await page.screenshot({ path: testInfo.outputPath('destinations.png'), fullPage: true });
      await renderScenario(page, {
        profiles: [{ id: 'selected', name: 'A'.repeat(100) }],
        status: '儲存失敗：'.repeat(30),
        color: '#d63384',
      });
      const current = page.locator('#destination-current');
      expect(
        await current.evaluate(
          el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight
        )
      ).toBe(true);
      await expect(current).toContainText('A'.repeat(100));
      await expect(page.locator('#status')).toHaveAttribute('data-tone', 'error');
      await expect(page.locator('#status')).toHaveCSS(
        'color',
        colorScheme === 'light' ? 'rgb(153, 27, 27)' : 'rgb(252, 165, 165)'
      );
      await page.screenshot({ path: testInfo.outputPath('single-error.png'), fullPage: true });
      await renderScenario(page, { status: '儲存失敗：自訂', color: 'purple' });
      await expect(page.locator('#status')).toHaveAttribute('data-tone', 'neutral');
      await expect(page.locator('#status')).toHaveCSS('color', 'rgb(128, 0, 128)');
    });
  }

  for (const saved of [false, true]) {
    test(`Popup legacy recovery ${colorScheme} saved=${saved}`, async ({
      page,
      context,
      extensionId,
    }, testInfo) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.setViewportSize({ width: 320, height: 900 });
      await setupStorage(context, extensionId);
      await page.goto(`chrome-extension://${extensionId}/pages/popup/popup.html`);
      await expect(page.locator('#status')).toHaveText('開始標註');
      await renderScenario(page, {
        saved,
        profiles: [{ id: 'selected', name: '本機保存目的地' }],
        recovery: {
          operationId: 'legacy-operation',
          targetProfileId: 'legacy-target',
          stableUrl: 'https://example.invalid/article',
          hasPreviousPage: saved,
        },
      });

      const panel = page.locator('#legacy-save-recovery');
      await expect(panel).toBeVisible();
      await expect(panel.locator('h2')).not.toBeEmpty();
      await expect(panel.locator('input[type="url"]')).toHaveAccessibleName(/Notion/);
      await expect(page.locator('#legacy-save-recovery-bind')).toBeVisible();
      await expect(page.locator('#legacy-save-recovery-create')).toBeDisabled();
      await expect(panel.locator('input[type="checkbox"]')).not.toBeChecked();
      const bounds = await panel.evaluate(el => {
        const controls = [...el.querySelectorAll('h2, p, label, input, button')];
        const rects = controls.map(control => control.getBoundingClientRect());
        const panelRect = el.getBoundingClientRect();
        return {
          noHorizontalOverflow: document.documentElement.scrollWidth <= window.innerWidth,
          controlsContained: rects.every(
            rect => rect.left >= panelRect.left && rect.right <= panelRect.right
          ),
          textFits: controls
            .filter(control => control.tagName !== 'INPUT')
            .every(control => control.scrollWidth <= control.clientWidth),
        };
      });
      expect(bounds).toEqual({
        noHorizontalOverflow: true,
        controlsContained: true,
        textFits: true,
      });
      await page.screenshot({ path: testInfo.outputPath('legacy-recovery.png'), fullPage: true });
      await renderScenario(page);
      await expect(panel).toBeHidden();
    });
  }

  test(`Popup semantic status 與 legacy color ${colorScheme}`, async ({
    page,
    context,
    extensionId,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await setupStorage(context, extensionId);
    await page.goto(`chrome-extension://${extensionId}/pages/popup/popup.html`);
    await expect(page.locator('#status')).toHaveText('開始標註');
    const status = page.locator('#status');
    const errorColor = colorScheme === 'light' ? 'rgb(153, 27, 27)' : 'rgb(252, 165, 165)';
    for (const content of [
      '資料驗證失敗',
      ['資料驗證失敗', { type: 'svg', content: '<svg></svg>' }],
    ]) {
      await renderScenario(page, { status: content, tone: 'error' });
      await expect(status).toHaveAttribute('data-tone', 'error');
      await expect(status).toHaveCSS('color', errorColor);
    }
    await renderScenario(page, { status: '舊版錯誤', color: '#d63384' });
    expect(await status.evaluate(el => el.style.color)).toBe('');
    await expect(status).toHaveCSS('color', errorColor);
    await renderScenario(page, { status: '自訂錯誤', color: 'purple', tone: 'error' });
    await expect(status).toHaveAttribute('data-tone', 'error');
    await expect(status).toHaveCSS('color', 'rgb(128, 0, 128)');
    await renderScenario(page, { status: ['一般結構化訊息'] });
    await expect(status).toHaveAttribute('data-tone', 'neutral');
    await expect(status).toHaveCSS(
      'color',
      colorScheme === 'light' ? 'rgb(30, 41, 59)' : 'rgb(232, 234, 239)'
    );
  });
}
