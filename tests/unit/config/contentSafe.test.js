import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let SHARED_TOOLBAR_SELECTORS;
let UI_ICONS;
let UI_MESSAGES;

beforeAll(async () => {
  ({ TOOLBAR_SELECTORS: SHARED_TOOLBAR_SELECTORS, UI_ICONS } =
    await import('../../../scripts/config/shared/ui.js'));
  ({ UI_MESSAGES } = await import('../../../scripts/config/shared/messages.js'));
});

describe('contentSafe config', () => {
  const projectRoot = path.resolve(__dirname, '../../..');
  const contentSafeDir = path.join(projectRoot, 'scripts/config/contentSafe');

  test('應提供 contentSafe toolbar config 檔案', () => {
    const expectedFiles = ['toolbarSelectors.js', 'toolbarIcons.js'];

    const missingFiles = expectedFiles
      .map(file => path.join(contentSafeDir, file))
      // Test-owned static filenames are resolved under the repo-local contentSafe config dir.
      // eslint-disable-next-line security/detect-non-literal-fs-filename
      .filter(filePath => !fs.existsSync(filePath))
      .map(filePath => path.relative(projectRoot, filePath));

    expect(missingFiles).toEqual([]);
  });

  test('toolbarSelectors 應只暴露 highlighter toolbar 需要的 selector', async () => {
    const modulePath = path.join(contentSafeDir, 'toolbarSelectors.js');
    const moduleUrl = pathToFileURL(modulePath);
    const { TOOLBAR_SELECTORS } = await import(moduleUrl.href);

    expect(Object.isFrozen(TOOLBAR_SELECTORS)).toBe(true);
    expect(TOOLBAR_SELECTORS).toBe(SHARED_TOOLBAR_SELECTORS);
  });

  test('toolbarIcons 應只暴露 status rendering 需要的 icon', async () => {
    const modulePath = path.join(contentSafeDir, 'toolbarIcons.js');
    const moduleUrl = pathToFileURL(modulePath);
    const { TOOLBAR_ICONS } = await import(moduleUrl.href);

    expect(Object.isFrozen(TOOLBAR_ICONS)).toBe(true);
    expect(TOOLBAR_ICONS).toEqual({
      INFO: UI_ICONS.INFO,
      REFRESH: UI_ICONS.REFRESH,
      SUCCESS: UI_ICONS.SUCCESS,
      ERROR: UI_ICONS.ERROR,
    });
    expect(TOOLBAR_ICONS).not.toHaveProperty('GENERAL');
    expect(TOOLBAR_ICONS).not.toHaveProperty('SETUP_GUIDE');
  });

  test('extractionFallbackMessages 應只暴露內容提取 fallback 訊息', async () => {
    const messagesDir = path.join(projectRoot, 'scripts/config/messages');
    const modulePath = path.join(messagesDir, 'extractionFallbackMessages.js');
    const moduleUrl = pathToFileURL(modulePath);
    const { EXTRACTION_FALLBACK_MESSAGES } = await import(moduleUrl.href);

    expect(Object.isFrozen(EXTRACTION_FALLBACK_MESSAGES)).toBe(true);
    expect(EXTRACTION_FALLBACK_MESSAGES).toEqual({
      EMPTY_FALLBACK: '擷取內容失敗。頁面可能為空白或受保護。',
      ERROR_FALLBACK: '擷取發生錯誤，請稍後再試。',
    });
    expect(EXTRACTION_FALLBACK_MESSAGES.EMPTY_FALLBACK).not.toMatch(/content extraction failed/i);
    expect(EXTRACTION_FALLBACK_MESSAGES.ERROR_FALLBACK).not.toMatch(/extraction error/i);
  });

  test('highlighterMessages 應只暴露 highlighter 需要的訊息（含合併後的 toolbar 訊息）', async () => {
    const messagesDir = path.join(projectRoot, 'scripts/config/messages');
    const modulePath = path.join(messagesDir, 'highlighterMessages.js');
    const moduleUrl = pathToFileURL(modulePath);
    const { HIGHLIGHTER_MESSAGES } = await import(moduleUrl.href);

    expect(Object.isFrozen(HIGHLIGHTER_MESSAGES)).toBe(true);
    expect(Object.isFrozen(HIGHLIGHTER_MESSAGES.FLOATING_RAIL)).toBe(true);
    expect(Object.isFrozen(HIGHLIGHTER_MESSAGES.TOOLBAR)).toBe(true);
    expect(Object.isFrozen(HIGHLIGHTER_MESSAGES.TOOLBAR.COLOR_PICKER_NAMES)).toBe(true);
    expect(Object.isFrozen(HIGHLIGHTER_MESSAGES.TOAST)).toBe(true);
    expect(HIGHLIGHTER_MESSAGES.FLOATING_RAIL).toEqual(UI_MESSAGES.FLOATING_RAIL);
    expect(HIGHLIGHTER_MESSAGES.TOOLBAR.COLOR_PICKER_NAMES).toEqual(
      UI_MESSAGES.TOOLBAR.COLOR_PICKER_NAMES
    );
    expect(HIGHLIGHTER_MESSAGES.POPUP.DELETED_PAGE).toEqual(UI_MESSAGES.POPUP.DELETED_PAGE);
    expect(HIGHLIGHTER_MESSAGES.POPUP.DELETION_PENDING).toEqual(UI_MESSAGES.POPUP.DELETION_PENDING);
    expect(HIGHLIGHTER_MESSAGES.TOAST).toEqual(UI_MESSAGES.TOAST);

    // 驗證合併入 HIGHLIGHTER_MESSAGES.TOOLBAR 的 toolbar 訊息正確性
    expect(HIGHLIGHTER_MESSAGES.TOOLBAR.SYNCING).toBe(UI_MESSAGES.TOOLBAR.SYNCING);
    expect(HIGHLIGHTER_MESSAGES.TOOLBAR.SYNC_SUCCESS).toBe(UI_MESSAGES.TOOLBAR.SYNC_SUCCESS);
    expect(HIGHLIGHTER_MESSAGES.TOOLBAR.SYNC_FAILED).toBe(UI_MESSAGES.TOOLBAR.SYNC_FAILED);
    expect(HIGHLIGHTER_MESSAGES.TOOLBAR.DELETED_PAGE).toBe(UI_MESSAGES.POPUP.DELETED_PAGE);
    expect(HIGHLIGHTER_MESSAGES.TOOLBAR.DELETION_PENDING).toBe(UI_MESSAGES.POPUP.DELETION_PENDING);
    expect(HIGHLIGHTER_MESSAGES.TOOLBAR.PAGE_NOT_SAVED_HINT).toBe(
      UI_MESSAGES.TOOLBAR.PAGE_NOT_SAVED_HINT
    );

    expect(HIGHLIGHTER_MESSAGES).not.toHaveProperty('OPTIONS');
    expect(HIGHLIGHTER_MESSAGES).not.toHaveProperty('CLOUD_SYNC');
    expect(HIGHLIGHTER_MESSAGES).not.toHaveProperty('AUTH_BRIDGE');
    expect(HIGHLIGHTER_MESSAGES).not.toHaveProperty('STORAGE');
    expect(HIGHLIGHTER_MESSAGES).not.toHaveProperty('ACCOUNT');
  });
});
