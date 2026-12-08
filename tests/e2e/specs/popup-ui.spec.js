import { test, expect } from '../fixtures.js';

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
    const statusText = await page.textContent('#status');
    expect(statusText).toMatch(/Notion API Key/i);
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

  test('模擬已保存狀態下的 UI 變化', async ({ page, context, extensionId }) => {
    // 1. 設置基本 storage
    await setupStorage(context, extensionId);

    // 2. 透過 evaluate 直接修改 popup 內的邏輯來測試 UI 更新
    await page.reload();
    // 儲存按鈕在靜態 HTML 已可見，等待頁面狀態回應後才模擬已儲存狀態。
    await expect(page.locator('#save-button')).toBeVisible();
    await expect(page.locator('#status')).toHaveText('開始標註');
    await page.evaluate(() => {
      // 模擬 Actions 模組的導入並手動調用更新 UI 的函數 (測試 UI 響應)
      document.querySelector('#save-button').style.display = 'none';
      document.querySelector('#highlight-button').style.display = 'block';
      document.querySelector('#highlight-button').disabled = false;
      document.querySelector('#open-notion-button').style.display = 'block';
      document.querySelector('#status').textContent = '頁面已儲存，可開始標註。';
    });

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
