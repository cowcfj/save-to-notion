import { test, expect } from '../fixtures.js';

const sections = ['general', 'advanced', 'templates', 'data', 'diagnostics', 'guide', 'about'];

async function openOptions(page, extensionId) {
  await page.goto(`chrome-extension://${extensionId}/pages/options/options.html`);
  await expect(page.locator('#tab-general')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#floating-rail-position-middle')).toBeChecked();
}

test('已選控制的 focus 可辨識且偏好可保存', async ({ page, extensionId }, testInfo) => {
  await openOptions(page, extensionId);
  await page.keyboard.press('Tab');
  const selected = page.locator('#ui-zoom-level-1');
  await selected.focus();
  await expect(selected).toBeChecked();
  await expect(selected).toBeFocused();
  const focus = await selected.evaluate(input => {
    const style = globalThis.getComputedStyle(input.nextElementSibling);
    return {
      visible: input.matches(':focus-visible'),
      width: style.outlineWidth,
      style: style.outlineStyle,
      offset: style.outlineOffset,
      outline: style.outlineColor,
      background: style.backgroundColor,
    };
  });
  expect(focus.visible).toBe(true);
  expect(focus.width).toBe('2px');
  expect(focus.style).toBe('solid');
  expect(focus.offset).toBe('-4px');
  expect(focus.outline).not.toBe(focus.background);
  await selected.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: testInfo.outputPath('selected-focus.png'),
    animations: 'disabled',
  });
  const dot = page.locator('#floating-rail-position-middle');
  await dot.focus();
  const dotFocus = await dot.evaluate(input => {
    const parseColor = color => color.match(/[\d.]+/g)?.map(Number) ?? [];
    const luminance = color => {
      const [red, green, blue] = parseColor(color).map(value => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return red * 0.2126 + green * 0.7152 + blue * 0.0722;
    };
    const outlineStyle = globalThis.getComputedStyle(input.parentElement, '::before');
    let surface = input.parentElement;
    let background = '';
    while (surface) {
      background = globalThis.getComputedStyle(surface).backgroundColor;
      const channels = parseColor(background);
      if (channels.length < 4 || channels[3] > 0) {
        break;
      }
      surface = surface.parentElement;
    }
    const outlineChannels = parseColor(outlineStyle.outlineColor);
    const contrast = (luminance(outlineStyle.outlineColor) + 0.05) / (luminance(background) + 0.05);
    return {
      visible: input.matches(':focus-visible'),
      width: outlineStyle.outlineWidth,
      style: outlineStyle.outlineStyle,
      outlineAlpha: outlineChannels[3] ?? 1,
      contrast: Math.max(contrast, 1 / contrast),
    };
  });
  expect(dotFocus.visible).toBe(true);
  expect(dotFocus.width).toBe('2px');
  expect(dotFocus.style).toBe('solid');
  expect(dotFocus.outlineAlpha).toBe(1);
  expect(dotFocus.contrast).toBeGreaterThanOrEqual(3);
  await page.screenshot({ path: testInfo.outputPath('dot-focus.png'), animations: 'disabled' });
  await page.locator('label[for="floating-rail-position-top"]').click();
  await page.reload();
  await expect(page.locator('#floating-rail-position-top')).toBeChecked();
  await page.locator('#tab-templates').click();
  await page.locator('label[for="highlight-content-style-bold"]').click();
  await page.locator('label[for="highlight-content-style-enabled"]').click();
  await expect(page.locator('#highlight-content-style-bold')).toBeDisabled();
  expect(
    await page
      .locator('#highlight-content-style-group')
      .evaluate(el => globalThis.getComputedStyle(el).opacity)
  ).toBe('1');
  await page.screenshot({
    path: testInfo.outputPath('disabled-group.png'),
    animations: 'disabled',
  });
  await page.locator('label[for="highlight-content-style-enabled"]').click();
  await expect(page.locator('#highlight-content-style-bold')).toBeChecked();
});

test('鎖定原因可讀且登入入口可達', async ({ page, extensionId }) => {
  await openOptions(page, extensionId);
  await page.locator('#tab-advanced').click();
  const card = page.locator('#ai-assistant-card');
  await expect(card.locator('button')).toBeDisabled();
  expect(await card.evaluate(el => globalThis.getComputedStyle(el).opacity)).toBe('1');
  await expect(page.locator('#account-login-button')).toBeEnabled();
});

test('長名稱搜尋結果可完整閱讀', async ({ page, extensionId }, testInfo) => {
  await openOptions(page, extensionId);
  await page.setViewportSize({ width: 640, height: 900 });
  const fullTitle = '研究Research'.repeat(30);
  await page.evaluate(async fullTitle => {
    const { SearchableDatabaseSelector } = await import(
      chrome.runtime.getURL('pages/options/SearchableDatabaseSelector.js')
    );
    const selector = new SearchableDatabaseSelector({
      showStatus() {},
      loadDataSources: async () => {},
      getApiKey: () => '',
    });
    selector.populateDataSources([
      {
        id: 'synthetic-target',
        object: 'page',
        title: [{ plain_text: fullTitle }],
        parent: { type: 'workspace' },
      },
    ]);
    selector.showDropdown();
  }, fullTitle);
  const title = page.locator('.database-title').first();
  await expect(title).toBeVisible();
  await expect(title).toHaveText(`${fullTitle} 工作區`);
  expect(await title.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: testInfo.outputPath('long-search.png') });
});

test('合成已登入帳號與長 profile 可閱讀', async ({ page, context, extensionId }, testInfo) => {
  await context.route('https://**/*', route => route.abort());
  await openOptions(page, extensionId);
  await page.evaluate(async () => {
    await chrome.storage.local.set({
      accountAccessToken: 'synthetic-test-only',
      accountAccessTokenExpiresAt: Math.floor(Date.now() / 1000) + 3600,
      accountEmail: 'synthetic@example.invalid',
      accountDisplayName: '合成測試帳號'.repeat(25),
    });
  });
  await page.reload();
  await page.locator('#tab-advanced').click();
  await expect(page.locator('#account-logged-in')).toBeVisible();
  await expect(page.locator('#profile-display-name')).toHaveText('合成測試帳號'.repeat(25));
  await page.setViewportSize({ width: 640, height: 900 });
  expect(
    await page.locator('.content-area').evaluate(el => el.scrollWidth - el.clientWidth)
  ).toBeLessThanOrEqual(1);
  await page.screenshot({ path: testInfo.outputPath('account.png'), animations: 'disabled' });
});

test('production renderers 呈現雲端及數據狀態，dialog 可安全取消', async ({
  page,
  extensionId,
}, testInfo) => {
  await openOptions(page, extensionId);
  await page.setViewportSize({ width: 640, height: 900 });
  await page.locator('#tab-advanced').click();
  for (const state of ['disconnected', 'connecting', 'ready', 'error']) {
    await page.reload();
    await page.locator('#tab-advanced').click();
    await page.evaluate(async state => {
      const cloud = await import(
        chrome.runtime.getURL('pages/options/DriveCloudSyncController.js')
      );
      cloud.setCloudSyncCardVisibility(true);
      cloud.renderCloudSyncCard(
        state === 'disconnected'
          ? {}
          : {
              connectionEmail: 'synthetic@example.invalid',
              lastErrorCode: state === 'error' ? '合成測試錯誤' : null,
            }
      );
      if (state === 'connecting') {
        cloud.showCloudSyncLoadingState('正在連接測試服務');
      }
    }, state);
    await expect(page.locator('#cloud-sync-card')).toBeVisible();
    await expect(page.locator('#drive-state-disconnected')).toBeVisible({
      visible: state === 'disconnected',
    });
    await expect(page.locator('#drive-state-connected')).toBeVisible({
      visible: state === 'ready' || state === 'error',
    });
    await expect(page.locator('#drive-loading-overlay')).toBeVisible({
      visible: state === 'connecting',
    });
    if (state === 'connecting') {
      await expect(page.locator('#drive-loading-text')).toHaveText('正在連接測試服務');
    }
    if (state === 'ready' || state === 'error') {
      await expect(page.locator('#drive-connected-email')).toHaveText('synthetic@example.invalid');
    }
    if (state === 'error') {
      await expect(page.locator('#drive-error-banner')).toBeVisible();
    }
    if (state === 'error') {
      const contrast = await page.locator('.drive-error-content').evaluate(el => {
        const luminance = color => {
          const channels = color
            .match(/\d+/g)
            .slice(0, 3)
            .map(Number)
            .map(value => {
              const channel = value / 255;
              return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
            });
          return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
        };
        const bg = luminance(globalThis.getComputedStyle(el).backgroundColor);
        const text = luminance(
          globalThis.getComputedStyle(el.querySelector('.drive-error-code')).color
        );
        return (Math.max(bg, text) + 0.05) / (Math.min(bg, text) + 0.05);
      });
      expect(contrast).toBeGreaterThanOrEqual(4.5);
    }

    await page.screenshot({
      path: testInfo.outputPath(`cloud-${state}.png`),
      animations: 'disabled',
    });
  }
  await page.locator('#tab-data').click();
  await page.evaluate(async () => {
    const { StorageManager } = await import(
      chrome.runtime.getURL('pages/options/StorageManager.js')
    );
    const { MigrationTool } = await import(chrome.runtime.getURL('pages/options/MigrationTool.js'));
    const { UIManager } = await import(chrome.runtime.getURL('pages/options/UIManager.js'));
    const ui = new UIManager();
    ui.init();
    const storage = new StorageManager(ui);
    storage.initializeElements();
    storage.updateUsageDisplay({
      percentage: 25,
      usedMB: 1,
      totalMB: 4,
      pages: 12,
      highlights: 42,
      configs: 3,
    });
    storage._showImportModeSelector({});
    const migration = new MigrationTool(ui);
    migration.initializeElements();
    migration.showBatchProgress('正在遷移合成測試資料');
    globalThis.optionsMigration = migration;
  });
  await expect(page.locator('.import-mode-panel')).toBeVisible();
  await expect(page.locator('#migration-progress')).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath('migration-progress.png'),
    animations: 'disabled',
  });
  await page.evaluate(() => {
    globalThis.optionsMigration.finishBatchOperation();
    globalThis.optionsMigration.showErrorResult('合成遷移錯誤，請重試');
  });
  await expect(page.locator('#migration-progress')).not.toBeVisible();
  await expect(page.locator('#migration-result')).toContainText('合成遷移錯誤');
  await page.screenshot({ path: testInfo.outputPath('data-result.png') });
  const trigger = page.locator('#export-data-button');
  await trigger.focus();
  await page.evaluate(async () => {
    const { confirmDialog } = await import(chrome.runtime.getURL('pages/options/confirmDialog.js'));
    globalThis.optionsDialogResult = confirmDialog({
      title: '覆寫測試資料',
      message: '僅使用隔離資料',
      confirmLabel: '覆寫資料',
      danger: true,
    });
  });
  await expect(page.locator('dialog button[data-action="cancel"]')).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath('dialog.png') });
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => globalThis.optionsDialogResult)).toBe(false);
  await expect(trigger).toBeFocused();
});

for (const zoom of [1, 2]) {
  test(`短視窗導覽及內容可捲動操作 zoom=${zoom}`, async ({ page, extensionId }) => {
    await page.setViewportSize({ width: 320, height: 120 });
    await openOptions(page, extensionId);
    await page.evaluate(zoom => {
      document.body.style.zoom = zoom;
    }, zoom);
    for (const section of sections) {
      const tab = page.locator(`#tab-${section}`);
      await tab.click();
      await expect(tab).toBeInViewport();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      const content = page.locator('.content-area');
      const bounds = await content.boundingBox();
      expect(bounds.height).toBeGreaterThan(0);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(121);
      const heading = page.locator(`#section-${section} h2`).first();
      await heading.scrollIntoViewIfNeeded();
      await expect(heading).toBeInViewport();
    }
    await page.locator('#tab-general').click();
    const target = page.locator('label[for="floating-rail-position-top"]');
    await target.click();
    await expect(target).toBeInViewport();
    await expect(page.locator('#floating-rail-position-top')).toBeChecked();
  });
}

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
  [800, 900],
  [640, 900],
]) {
  for (const zoom of [1, 1.1]) {
    test(`七個設定區塊可達 ${width}×${height} zoom=${zoom}`, async ({
      page,
      extensionId,
    }, testInfo) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({
        colorScheme: width === 1440 ? 'light' : 'dark',
        reducedMotion: 'reduce',
      });
      await openOptions(page, extensionId);
      await page.evaluate(zoom => {
        document.body.style.zoom = zoom;
      }, zoom);
      for (const section of sections) {
        const tab = page.locator(`#tab-${section}`);
        await tab.click();
        await expect(tab).toHaveAttribute('aria-selected', 'true');
        await expect(page.locator(`#section-${section}`)).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath(`${section}.png`) });
        const bounds = await page.evaluate(() => {
          const content = document.querySelector('.content-area');
          const sidebar = document.querySelector('.sidebar');
          const rect = sidebar.getBoundingClientRect();
          return {
            overflow: content.scrollWidth - content.clientWidth,
            sidebarWidth: rect.width / Number(document.body.style.zoom),
            direction: globalThis.getComputedStyle(document.querySelector('.app-container'))
              .flexDirection,
            scheme: globalThis.getComputedStyle(document.documentElement).colorScheme,
          };
        });
        expect(bounds.overflow).toBeLessThanOrEqual(1);
        expect(bounds.direction).toBe(width < 900 ? 'column' : 'row');
        if (width >= 900) {
          expect(bounds.sidebarWidth).toBeCloseTo(240, 1);
        }
        expect(bounds.scheme).toBe('light');
        await tab.focus();
        await expect(tab).toBeFocused();
      }
    });
  }
}
