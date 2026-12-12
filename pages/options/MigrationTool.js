/**
 * MigrationTool.js
 * 負責舊版標註數據的遷移 UI 與協調
 */
/* global chrome */
import { UI_ICONS, COMMON_CSS_CLASSES } from '../../scripts/config/shared/ui.js';
import { RUNTIME_ACTIONS } from '../../scripts/config/shared/runtimeActions.js';
import { ERROR_MESSAGES, UI_MESSAGES } from '../../scripts/config/shared/messages.js';
import Logger from '../../scripts/utils/Logger.js';
import { ErrorHandler } from '../../scripts/utils/ErrorHandler.js';
import { createSafeIcon } from '../../scripts/utils/securityUtils.js';
import { sanitizeApiError } from '../../scripts/utils/ApiErrorSanitizer.js';
import { MigrationScanner } from './MigrationScanner.js';
import { confirmDialog } from './confirmDialog.js';

// 僅限制 UI 等待，不取消背景批次，也不自動重試。
const BATCH_RESPONSE_TIMEOUT_MS = 5 * 60_000;
const MIGRATION_CHECKBOX_SELECTOR = 'input[type="checkbox"]';

const BATCH_OPERATION_TYPES = Object.freeze({
  MIGRATION: 'migration',
  DELETION: 'deletion',
});

const BATCH_OPERATION_CONFIGS = Object.freeze({
  migration: Object.freeze({
    type: BATCH_OPERATION_TYPES.MIGRATION,
    action: RUNTIME_ACTIONS.MIGRATION_BATCH,
    progressText: '處理中...',
    errorContext: 'batch_migration',
  }),
  deletion: Object.freeze({
    type: BATCH_OPERATION_TYPES.DELETION,
    action: RUNTIME_ACTIONS.MIGRATION_BATCH_DELETE,
    progressText: '刪除中...',
    errorContext: 'batch_deletion',
  }),
});

/**
 * 遷移工具類別
 * 負責協調舊版數據的掃描與遷移過程，並管理相關 UI
 */
export class MigrationTool {
  constructor(uiManager) {
    this.ui = uiManager;
    this.scanner = new MigrationScanner();
    this.elements = {};
    this.scanResult = null;
    this.batchInProgress = false;
    this.batchRequestPending = false;
    /** @type {Set<string>} 已選擇的 URL 集合 */
    this.selectedUrls = new Set();
  }

  init() {
    this.initializeElements();
    this.setupEventListeners();
    // 頁面載入時自動載入待完成列表
    this.loadPendingMigrations();
  }

  initializeElements() {
    this.elements = {
      // 掃描相關
      scanButton: document.querySelector('#migration-scan-button'),
      scanStatus: document.querySelector('#scan-status'),
      // 遷移列表相關
      migrationList: document.querySelector('#migration-list'),
      selectAllCheckbox: document.querySelector('#migration-select-all'),
      selectedCount: document.querySelector('#migration-selected-count'),
      migrationItems: document.querySelector('#migration-items'),
      // 操作按鈕
      executeButton: document.querySelector('#migration-execute-button'),
      deleteButton: document.querySelector('#migration-delete-button'),
      // 進度相關
      progressContainer: document.querySelector('#migration-progress'),
      progressBar: document.querySelector('#migration-progress-bar'),
      progressText: document.querySelector('#migration-progress-text'),
      // 結果顯示
      migrationResult: document.querySelector('#migration-result'),
      // 待完成列表
      pendingSection: document.querySelector('#pending-migration-section'),
      pendingList: document.querySelector('#pending-migration-list'),
      // 失敗列表
      failedSection: document.querySelector('#failed-migration-section'),
      failedList: document.querySelector('#failed-migration-list'),
    };
  }

  setupEventListeners() {
    // 掃描按鈕
    this.elements.scanButton?.addEventListener('click', () => this.scanForLegacyHighlights());

    // 全選勾選框
    this.elements.selectAllCheckbox?.addEventListener('change', event =>
      this.handleSelectAll(event.target.checked)
    );

    // 遷移按鈕
    this.elements.executeButton?.addEventListener('click', () => this.performSelectedMigration());

    // 刪除按鈕
    this.elements.deleteButton?.addEventListener('click', () => this.performSelectedDeletion());
  }

  /**
   * 掃描存儲空間中的舊版標註數據
   *
   * @returns {Promise<void>}
   */
  async scanForLegacyHighlights() {
    if (this.batchInProgress || this.batchRequestPending) {
      return;
    }

    const { scanStatus, scanButton } = this.elements;

    // 顯示掃描中狀態
    if (scanStatus) {
      scanStatus.textContent = '';
      const span = document.createElement('span');
      span.className = 'loading';
      scanStatus.append(span);
      scanStatus.append(document.createTextNode(' 正在掃描...'));
    }

    // 隱藏列表和操作按鈕
    this.hideMigrationList();

    if (scanButton) {
      scanButton.disabled = true;
    }

    try {
      const result = await this.scanner.scanStorage();
      this.scanResult = result;
      this.selectedUrls.clear();
      this.handleScanResult(result);
    } catch (error) {
      if (scanStatus) {
        const safeMessage = sanitizeApiError(error, 'scan_legacy_highlights');
        const errorMsg = ErrorHandler.formatUserMessage(safeMessage);
        scanStatus.textContent = `掃描錯誤: ${errorMsg}`;
        scanStatus.className = 'error';
      }
    } finally {
      if (scanButton) {
        scanButton.disabled = false;
      }
    }
  }

  /**
   * 處理掃描結果
   *
   * @param {object} result - 掃描結果
   */
  handleScanResult(result) {
    const { scanStatus, migrationList } = this.elements;

    if (!result.needsMigration) {
      if (scanStatus) {
        scanStatus.textContent = '';
        const iconSpan = createSafeIcon(UI_ICONS.CHECK);
        scanStatus.append(iconSpan);
        scanStatus.append(document.createTextNode(' 未發現舊版格式的標註，所有數據均為最新格式。'));
        scanStatus.className = 'success';
      }
      this.hideMigrationList();
      return;
    }

    // 顯示警告訊息
    if (scanStatus) {
      scanStatus.textContent = '';
      const warningBox = document.createElement('div');
      warningBox.className = COMMON_CSS_CLASSES.WARNING_BOX;

      const strong = document.createElement('strong');
      const iconSpan = createSafeIcon(UI_ICONS.WARNING);
      strong.append(iconSpan);
      strong.append(document.createTextNode(` 發現 ${result.items.length} 個頁面包含舊版標記`));
      warningBox.append(strong);

      const paragraph = document.createElement('p');
      const totalHighlights = result.items.reduce((sum, item) => sum + item.highlightCount, 0);
      paragraph.textContent = `共檢測到 ${totalHighlights} 個舊版標記需遷移。請選擇要遷移或刪除的項目。`;
      warningBox.append(paragraph);

      scanStatus.append(warningBox);
      scanStatus.className = '';
    }

    // 渲染遷移列表
    this.renderMigrationList(result.items);

    // 顯示列表
    if (migrationList) {
      migrationList.style.display = 'block';
    }
  }

  /**
   * 隱藏遷移列表和相關元素
   */
  hideMigrationList() {
    const {
      migrationList,
      migrationItems,
      executeButton,
      deleteButton,
      progressContainer,
      migrationResult,
      selectAllCheckbox,
    } = this.elements;

    if (migrationList) {
      migrationList.style.display = 'none';
    }
    if (migrationItems) {
      migrationItems.textContent = '';
    }
    if (executeButton) {
      executeButton.disabled = true;
    }
    if (deleteButton) {
      deleteButton.disabled = true;
    }
    if (progressContainer) {
      progressContainer.style.display = 'none';
    }
    if (migrationResult) {
      migrationResult.textContent = '';
    }

    // 清空選擇狀態，防止過時選擇殘留
    this.selectedUrls.clear();
    this.updateSelectedCount();

    // 重置全選勾選框
    if (selectAllCheckbox) {
      selectAllCheckbox.checked = false;
    }
  }

  /**
   * 渲染遷移項目列表
   *
   * @param {Array<{url: string, highlightCount: number}>} items - 待遷移項目
   */
  renderMigrationList(items) {
    const { migrationItems, selectAllCheckbox } = this.elements;

    if (!migrationItems) {
      return;
    }

    migrationItems.textContent = '';

    if (items.length === 0) {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'empty-state';
      emptyDiv.textContent = '沒有找到舊版數據';
      migrationItems.append(emptyDiv);
      return;
    }

    const fragment = document.createDocumentFragment();

    items.forEach(item => {
      const itemDiv = document.createElement('div');
      itemDiv.className = 'migration-item';
      itemDiv.dataset.url = item.url;

      const label = document.createElement('label');
      label.className = 'item-checkbox';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = item.url;
      // 直接綁定事件，不依賴 querySelectorAll
      checkbox.addEventListener('change', () => this.handleItemSelection(checkbox));

      label.append(checkbox);
      itemDiv.append(label);

      const infoDiv = document.createElement('div');
      infoDiv.className = 'item-info';

      const urlDiv = document.createElement('div');
      urlDiv.className = 'item-url';
      urlDiv.title = item.url;
      urlDiv.textContent = MigrationScanner.truncateUrl(item.url, 60);
      infoDiv.append(urlDiv);

      const countDiv = document.createElement('div');
      countDiv.className = 'item-count';
      countDiv.textContent = `${item.highlightCount} 個標註`;
      infoDiv.append(countDiv);

      itemDiv.append(infoDiv);
      fragment.append(itemDiv);
    });

    migrationItems.append(fragment);

    // 重置全選狀態
    if (selectAllCheckbox) {
      selectAllCheckbox.checked = false;
      selectAllCheckbox.indeterminate = false;
    }

    // 更新選擇計數
    this.updateSelectedCount();
  }

  /**
   * 處理單個項目的選擇狀態變化
   *
   * @param {HTMLInputElement} checkbox - 變更的 checkbox
   */
  handleItemSelection(checkbox) {
    const url = checkbox.value;

    if (checkbox.checked) {
      this.selectedUrls.add(url);
    } else {
      this.selectedUrls.delete(url);
    }

    this.updateSelectAllState();
    this.updateSelectedCount();
    this.updateActionButtons();
  }

  /**
   * 處理全選/取消全選
   *
   * @param {boolean} checked - 是否選中
   */
  handleSelectAll(checked) {
    const { migrationItems } = this.elements;

    if (!migrationItems) {
      return;
    }

    const checkboxes = migrationItems.querySelectorAll(MIGRATION_CHECKBOX_SELECTOR);
    checkboxes.forEach(checkbox => {
      checkbox.checked = checked;
      const url = checkbox.value;

      if (checked) {
        this.selectedUrls.add(url);
      } else {
        this.selectedUrls.delete(url);
      }
    });

    this.updateSelectedCount();
    this.updateActionButtons();
  }

  /**
   * 更新「全選」checkbox 的狀態
   */
  updateSelectAllState() {
    const { selectAllCheckbox, migrationItems } = this.elements;

    if (!selectAllCheckbox || !migrationItems) {
      return;
    }

    const checkboxes = migrationItems.querySelectorAll(MIGRATION_CHECKBOX_SELECTOR);
    const totalCount = checkboxes.length;
    const checkedCount = this.selectedUrls.size;

    if (checkedCount === 0) {
      selectAllCheckbox.checked = false;
      selectAllCheckbox.indeterminate = false;
    } else if (checkedCount === totalCount) {
      selectAllCheckbox.checked = true;
      selectAllCheckbox.indeterminate = false;
    } else {
      selectAllCheckbox.checked = false;
      selectAllCheckbox.indeterminate = true;
    }
  }

  /**
   * 更新選中項目計數顯示
   */
  updateSelectedCount() {
    const { selectedCount } = this.elements;

    if (selectedCount) {
      selectedCount.textContent = `已選 ${this.selectedUrls.size} 項`;
    }
  }

  /**
   * 更新操作按鈕的啟用狀態
   */
  updateActionButtons() {
    if (this.batchInProgress || this.batchRequestPending) {
      this.setButtonsDisabled(true);
      return;
    }
    this.setButtonsDisabled(false);
    const { executeButton, deleteButton, scanButton } = this.elements;
    const hasSelection = this.selectedUrls.size > 0;

    if (executeButton) {
      executeButton.disabled = !hasSelection;
    }
    if (deleteButton) {
      deleteButton.disabled = !hasSelection;
    }
    // 掃描按鈕始終啟用（除非正在處理中）
    if (scanButton) {
      scanButton.disabled = false;
    }
  }

  /**
   * 執行選中項目的遷移（使用批量 API）
   *
   * @returns {Promise<void>}
   */
  performSelectedMigration() {
    return this.runSelectedBatchOperation(BATCH_OPERATION_CONFIGS.migration);
  }

  /**
   * 執行選中項目的刪除（使用批量 API）
   *
   * @returns {Promise<void>}
   */
  async performSelectedDeletion() {
    if (this.batchInProgress || this.batchRequestPending) {
      if (this.batchRequestPending && !this.batchInProgress) {
        this.showErrorResult('上一個批次仍在背景處理，請稍候或重新掃描確認結果。');
      }
      return;
    }
    if (!(await this.confirmSelectedDeletion())) {
      return;
    }
    return this.runSelectedBatchOperation(BATCH_OPERATION_CONFIGS.deletion);
  }

  /**
   * 確認使用者是否要刪除目前選中的舊版標註資料
   *
   * @returns {Promise<boolean>}
   */
  async confirmSelectedDeletion() {
    if (this.batchInProgress || this.batchRequestPending || this.selectedUrls.size === 0) {
      return false;
    }
    return confirmDialog({
      title: UI_MESSAGES.STORAGE.MIGRATION_DELETE_CONFIRM_TITLE(this.selectedUrls.size),
      message: UI_MESSAGES.STORAGE.MIGRATION_DELETE_CONFIRM_MESSAGE,
      confirmLabel: UI_MESSAGES.STORAGE.MIGRATION_DELETE_CONFIRM_OK,
      cancelLabel: UI_MESSAGES.STORAGE.MIGRATION_DELETE_CONFIRM_CANCEL,
      danger: true,
    });
  }

  /**
   * 執行批量 migration/delete 共用流程
   *
   * @param {{type: string, action: string, progressText: string, errorContext: string}} operation
   * @returns {Promise<void>}
   */
  async runSelectedBatchOperation(operation) {
    if (this.batchInProgress || this.batchRequestPending || this.selectedUrls.size === 0) {
      if (this.batchRequestPending && !this.batchInProgress) {
        this.showErrorResult('上一個批次仍在背景處理，請稍候或重新掃描確認結果。');
      }
      return;
    }

    const urls = this.getSelectedUrls();
    this.batchInProgress = true;
    this.showBatchProgress(operation.progressText);
    let timeoutId;
    let responsePromise;
    let timedOut = false;
    const timeoutError = new Error('Migration batch response timeout');

    try {
      this.batchRequestPending = true;
      responsePromise = Promise.resolve(
        chrome.runtime.sendMessage({ action: operation.action, urls })
      ).finally(() => {
        this.batchRequestPending = false;
        if (timedOut) {
          return this.scanForLegacyHighlights();
        }
      });
      const response = await Promise.race([
        responsePromise,
        new Promise((_resolve, reject) => {
          timeoutId = setTimeout(() => reject(timeoutError), BATCH_RESPONSE_TIMEOUT_MS);
        }),
      ]);

      this.completeBatchProgress();
      this.handleBatchOperationResponse(operation.type, response, urls);
    } catch (error) {
      if (error === timeoutError) {
        timedOut = true;
        this.showErrorResult(
          '等待批次操作逾時。背景可能仍在處理，遷移、刪除及掃描暫時停用；背景回覆後會自動重新掃描。'
        );
      } else {
        this.showBatchOperationError(error, operation.errorContext);
      }
    } finally {
      clearTimeout(timeoutId);
      if (!responsePromise) {
        this.batchRequestPending = false;
      }
      this.batchInProgress = false;
      this.finishBatchOperation();
    }
  }

  /**
   * 依批量操作類型分派 API 回應處理
   *
   * @param {string} operationType 批量操作類型
   * @param {object} response API 回應對象
   * @param {string[]} urls 操作 URL 陣列
   */
  handleBatchOperationResponse(operationType, response, urls) {
    if (operationType === BATCH_OPERATION_TYPES.MIGRATION) {
      this.handleBatchMigrationResponse(response);
      return;
    }
    this.handleBatchDeletionResponse(response, urls);
  }

  /**
   * 顯示批量操作錯誤
   *
   * @param {unknown} error 原始錯誤
   * @param {string} errorContext 錯誤清理情境
   */
  showBatchOperationError(error, errorContext) {
    const safeMessage = sanitizeApiError(error, errorContext);
    const errorMsg = ErrorHandler.formatUserMessage(safeMessage);
    this.showErrorResult(errorMsg);
  }

  /**
   * 顯示批量操作進度，並禁用相關按鈕
   *
   * @param {string} text 進度顯示文字
   */
  showBatchProgress(text) {
    const { progressContainer, progressBar, progressText } = this.elements;
    this.setButtonsDisabled(true);
    if (progressContainer) {
      progressContainer.classList.remove('hidden');
      progressContainer.style.display = 'block';
    }
    if (progressBar) {
      progressBar.style.width = '50%';
    }
    if (progressText) {
      progressText.textContent = text;
    }
  }

  /**
   * 將進度更新為 100%
   *
   * @param {string} percentText 顯示的百分比文字
   */
  completeBatchProgress(percentText = '100%') {
    const { progressBar, progressText } = this.elements;
    if (progressBar) {
      progressBar.style.width = '100%';
    }
    if (progressText) {
      progressText.textContent = percentText;
    }
  }

  /**
   * 結束批量操作，隱藏進度條、更新按鈕狀態並觸發儲存更新事件
   */
  finishBatchOperation() {
    const { progressContainer } = this.elements;
    if (progressContainer) {
      progressContainer.classList.add('hidden');
      progressContainer.style.display = 'none';
    }
    this.updateActionButtons();
    document.dispatchEvent(new CustomEvent('storageUsageUpdate'));
  }

  /**
   * 取得已選取的 URL 陣列
   *
   * @returns {string[]}
   */
  getSelectedUrls() {
    return Array.from(this.selectedUrls);
  }

  /**
   * 處理批量遷移的 API 回應
   *
   * @param {object} response API 回應對象
   */
  handleBatchMigrationResponse(response) {
    if (response?.success) {
      this.showBatchMigrationResult(response.results);
      this.clearSelectedUrls();
    } else {
      this.showErrorResult(response?.error || '批量遷移失敗');
    }
  }

  /**
   * 處理批量刪除的 API 回應
   *
   * @param {object} response API 回應對象
   * @param {string[]} urls 被刪除的 URL 陣列
   */
  handleBatchDeletionResponse(response, urls) {
    const results = response?.results;
    if (response?.success && results) {
      this.showDeletionResponseResult(results, urls.length);
      this.clearSelectedUrls();
      this.scheduleLegacyHighlightsRescan();
    } else {
      this.showErrorResult(response?.error || '批量刪除失敗');
    }
  }

  /**
   * 顯示批量刪除的詳細結果
   *
   * @param {object} results 刪除結果統計對象
   * @param {number} fallbackTotal 總數 fallback 值
   */
  showDeletionResponseResult(results, fallbackTotal) {
    if ((results.failed ?? 0) > 0) {
      this.showPartialDeleteResult(
        results.success ?? 0,
        results.failed,
        results.total ?? fallbackTotal
      );
    } else {
      this.showDeleteResult(results.success ?? 0);
    }
  }

  /**
   * 安排在延遲後重新掃描舊版標註
   */
  scheduleLegacyHighlightsRescan() {
    setTimeout(() => this.scanForLegacyHighlights(), 1500);
  }

  /**
   * 建立帶有圖示和計數 Badge 的 URL Label 元素
   *
   * @param {string} url URL 網址
   * @param {string} icon 圖示 HTML
   * @param {string} badgeText Badge 顯示文字
   * @param {string} extraBadgeClass 額外的 Badge CSS class
   * @returns {HTMLSpanElement}
   */
  createResultUrlLabel(url, icon, badgeText, extraBadgeClass = '') {
    const spanUrl = document.createElement('span');
    spanUrl.className = COMMON_CSS_CLASSES.RESULT_URL;
    spanUrl.title = url;

    const iconSpan = createSafeIcon(icon);
    spanUrl.append(iconSpan);
    spanUrl.append(document.createTextNode(` ${MigrationScanner.truncateUrl(url, 60)}`));

    const badge = document.createElement('span');
    badge.className = extraBadgeClass
      ? `${COMMON_CSS_CLASSES.COUNT_BADGE} ${extraBadgeClass}`
      : COMMON_CSS_CLASSES.COUNT_BADGE;
    badge.textContent = badgeText;
    spanUrl.append(badge);

    return spanUrl;
  }

  /**
   * 建立在新分頁打開網頁的連結元素
   *
   * @param {string} url URL 網址
   * @returns {HTMLAnchorElement}
   */
  createOpenPageLink(url) {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'open-page-link';
    link.textContent = '打開頁面';
    return link;
  }

  /**
   * 建立批量遷移結果的單個列表項目元素
   *
   * @param {object} detail 遷移結果詳意
   * @returns {HTMLDivElement}
   */
  createBatchMigrationResultItem(detail) {
    const itemDiv = document.createElement('div');
    itemDiv.className = COMMON_CSS_CLASSES.RESULT_ITEM;

    const url = detail.url || '';
    const pendingCount = detail.pending ?? 0;
    const pendingText = pendingCount > 0 ? `，${pendingCount} 待完成` : '';
    const badgeText = `${detail.count ?? 0} 個標註${pendingText}`;

    const spanUrl = this.createResultUrlLabel(url, UI_ICONS.CHECK, badgeText);
    itemDiv.append(spanUrl);

    const link = this.createOpenPageLink(url);
    itemDiv.append(link);

    return itemDiv;
  }

  /**
   * 建立待完成遷移的單個列表項目元素
   *
   * @param {object} item 待完成項目資料
   * @returns {HTMLDivElement}
   */
  createPendingMigrationItem(item) {
    const itemDiv = document.createElement('div');
    itemDiv.className = COMMON_CSS_CLASSES.RESULT_ITEM;

    const badgeText = `${item.pendingCount} / ${item.totalCount} 待完成`;
    const spanUrl = this.createResultUrlLabel(item.url, UI_ICONS.STAR, badgeText);
    itemDiv.append(spanUrl);

    const link = this.createOpenPageLink(item.url);
    itemDiv.append(link);

    return itemDiv;
  }

  /**
   * 建立失敗遷移的單個列表項目元素
   *
   * @param {object} item 失敗項目資料
   * @returns {HTMLDivElement}
   */
  createFailedMigrationItem(item) {
    const itemDiv = document.createElement('div');
    itemDiv.className = `${COMMON_CSS_CLASSES.RESULT_ITEM} failed-item`;

    const badgeText = `${item.failedCount} 個無法恢復`;
    const spanUrl = this.createResultUrlLabel(item.url, UI_ICONS.WARNING, badgeText, 'failed');
    itemDiv.append(spanUrl);

    const button = document.createElement('button');
    button.className = 'btn-danger btn-small delete-failed-btn';
    button.dataset.url = item.url;
    button.textContent = '刪除';
    button.addEventListener('click', () => this.deleteFailedHighlights(item.url));
    itemDiv.append(button);

    return itemDiv;
  }

  /**
   * 設置按鈕禁用狀態
   *
   * @param {boolean} disabled
   */
  setButtonsDisabled(disabled) {
    const { executeButton, deleteButton, scanButton, selectAllCheckbox, migrationItems } =
      this.elements;
    if (executeButton) {
      executeButton.disabled = disabled;
    }
    if (deleteButton) {
      deleteButton.disabled = disabled;
    }
    if (scanButton) {
      scanButton.disabled = disabled;
    }
    if (selectAllCheckbox) {
      selectAllCheckbox.disabled = disabled;
    }
    migrationItems?.querySelectorAll(MIGRATION_CHECKBOX_SELECTOR).forEach(checkbox => {
      checkbox.disabled = disabled;
    });
  }

  /**
   * 清除選取資料並同步項目核取框、全選控制與計數。
   */
  clearSelectedUrls() {
    this.selectedUrls.clear();
    const { migrationItems, selectAllCheckbox } = this.elements;
    migrationItems?.querySelectorAll(MIGRATION_CHECKBOX_SELECTOR).forEach(checkbox => {
      checkbox.checked = false;
    });
    if (selectAllCheckbox) {
      selectAllCheckbox.checked = false;
      selectAllCheckbox.indeterminate = false;
    }
    this.updateSelectedCount();
  }

  /**
   * 顯示遷移/刪除結果
   *
   * @param {object} results - 操作結果
   * @param {'migrate'|'delete'} action - 操作類型
   */
  showMigrationResult(results, action) {
    const { migrationResult } = this.elements;
    const actionText = action === 'delete' ? '刪除' : '遷移';

    if (!migrationResult) {
      return;
    }

    migrationResult.textContent = '';
    const box = document.createElement('div');

    if (results.failed === 0) {
      box.className = COMMON_CSS_CLASSES.SUCCESS_BOX;
      const strong = document.createElement('strong');
      const iconSpan = createSafeIcon(UI_ICONS.CHECK);
      strong.append(iconSpan);
      strong.append(document.createTextNode(` ${actionText}成功！`));
      box.append(strong);

      const paragraph = document.createElement('p');
      paragraph.textContent = `已成功${actionText} ${results.success} 個頁面的數據。`;
      box.append(paragraph);
    } else if (results.success > 0) {
      box.className = COMMON_CSS_CLASSES.WARNING_BOX;
      const strong = document.createElement('strong');
      const iconSpan = createSafeIcon(UI_ICONS.WARNING);
      strong.append(iconSpan);
      strong.append(document.createTextNode(` 部分${actionText}完成`));
      box.append(strong);

      const paragraph = document.createElement('p');
      paragraph.textContent = `成功: ${results.success}, 失敗: ${results.failed}`;
      box.append(paragraph);

      const list = document.createElement('div');
      list.className = 'error-list';
      results.errors.forEach(err => {
        const item = document.createElement('div');
        item.className = 'error-item';
        item.textContent = err.error;
        list.append(item);
      });
      box.append(list);
    } else {
      box.className = COMMON_CSS_CLASSES.ERROR_BOX;
      const strong = document.createElement('strong');
      const iconSpan = createSafeIcon(UI_ICONS.ERROR);
      strong.append(iconSpan);
      strong.append(document.createTextNode(` ${actionText}失敗`));
      box.append(strong);

      const paragraph = document.createElement('p');
      paragraph.textContent = `所有項目${actionText}失敗`;
      box.append(paragraph);

      const list = document.createElement('div');
      list.className = 'error-list';
      results.errors.forEach(err => {
        const item = document.createElement('div');
        item.className = 'error-item';
        item.textContent = err.error;
        list.append(item);
      });
      box.append(list);
    }

    migrationResult.append(box);
  }

  /**
   * 顯示批量遷移結果（帶打開頁面連結）
   *
   * @param {object} results - 批量遷移結果
   */
  showBatchMigrationResult(results) {
    const { migrationResult } = this.elements;

    if (!migrationResult) {
      return;
    }

    // 防禦性驗證：確保 results.details 是數組
    const details = Array.isArray(results?.details) ? results.details : [];
    const successCount = results?.success ?? 0;

    // 計算總計
    const successItems = details.filter(detail => detail?.status === 'success');
    const totalHighlights = successItems.reduce((sum, detail) => sum + (detail.count ?? 0), 0);
    const totalPending = successItems.reduce((sum, detail) => sum + (detail.pending ?? 0), 0);

    migrationResult.textContent = '';

    const box = document.createElement('div');
    box.className = COMMON_CSS_CLASSES.SUCCESS_BOX;

    const headerStrong = document.createElement('strong');
    const headerIcon = createSafeIcon(UI_ICONS.CHECK);
    headerStrong.append(headerIcon);
    headerStrong.append(document.createTextNode(' 批量遷移完成'));
    box.append(headerStrong);

    const summaryP = document.createElement('p');
    summaryP.textContent = `已轉換 ${successCount} 個頁面，共 ${totalHighlights} 個標註。`;
    box.append(summaryP);

    if (totalPending > 0) {
      const hintP = document.createElement('p');
      hintP.className = 'hint';

      const infoIcon = createSafeIcon(UI_ICONS.INFO);
      hintP.append(infoIcon);
      hintP.append(document.createTextNode(' '));

      const pendingStrong = document.createElement('strong');
      pendingStrong.textContent = totalPending;
      hintP.append(pendingStrong);

      hintP.append(
        document.createTextNode(
          ' 個標註等待完成位置定位。\n訪問以下頁面時會自動完成，或點擊「打開頁面」立即完成。'
        )
      );
      box.append(hintP);
    } else {
      const hintP = document.createElement('p');
      hintP.className = 'hint';
      hintP.textContent = '所有標註已完成遷移！';
      box.append(hintP);
    }

    if (successItems.length > 0) {
      const listDiv = document.createElement('div');
      listDiv.className = 'result-list';

      successItems.forEach(detail => {
        const itemDiv = this.createBatchMigrationResultItem(detail);
        listDiv.append(itemDiv);
      });
      box.append(listDiv);
    }

    migrationResult.append(box);
  }

  /**
   * 顯示批量刪除結果
   *
   * @param {number} count - 刪除的頁面數量
   */
  showDeleteResult(count) {
    const { migrationResult } = this.elements;

    if (!migrationResult) {
      return;
    }

    migrationResult.textContent = '';
    const box = document.createElement('div');
    box.className = COMMON_CSS_CLASSES.SUCCESS_BOX;

    const strong = document.createElement('strong');
    const iconSpan = createSafeIcon(UI_ICONS.CHECK);
    strong.append(iconSpan);
    strong.append(document.createTextNode(' 刪除成功'));
    box.append(strong);

    const paragraph = document.createElement('p');
    paragraph.textContent = `已刪除 ${count} 個頁面的舊版標註數據。`;
    box.append(paragraph);

    migrationResult.append(box);
  }

  /**
   * 顯示批量刪除部分失敗結果
   *
   * @param {number} success - 成功刪除的頁面數量
   * @param {number} failed - 刪除失敗的頁面數量
   * @param {number} total - 嘗試刪除的頁面總數
   */
  showPartialDeleteResult(success, failed, total) {
    const { migrationResult } = this.elements;

    if (!migrationResult) {
      return;
    }

    migrationResult.textContent = '';
    const box = document.createElement('div');
    box.className = COMMON_CSS_CLASSES.WARNING_BOX;

    const strong = document.createElement('strong');
    const iconSpan = createSafeIcon(UI_ICONS.WARNING);
    strong.append(iconSpan);
    const title =
      success > 0
        ? ` ${UI_MESSAGES.STORAGE.MIGRATION_DELETE_PARTIAL_COMPLETE}`
        : ` ${UI_MESSAGES.STORAGE.MIGRATION_DELETE_FAILED}`;
    strong.append(document.createTextNode(title));
    box.append(strong);

    const paragraph = document.createElement('p');
    paragraph.textContent = ERROR_MESSAGES.PATTERNS.MIGRATION_BATCH_DELETE_PARTIAL_FAILURE;
    box.append(paragraph);

    const summary = document.createElement('p');
    summary.textContent = UI_MESSAGES.STORAGE.MIGRATION_DELETE_RESULT_SUMMARY(
      success,
      failed,
      total
    );
    box.append(summary);

    migrationResult.append(box);
  }

  /**
   * 顯示錯誤結果
   *
   * @param {string} errorMessage - 錯誤訊息
   */
  showErrorResult(errorMessage) {
    const { migrationResult } = this.elements;

    if (!migrationResult) {
      return;
    }

    migrationResult.textContent = '';
    const box = document.createElement('div');
    box.className = COMMON_CSS_CLASSES.ERROR_BOX;

    const strong = document.createElement('strong');
    const iconSpan = createSafeIcon(UI_ICONS.ERROR);
    strong.append(iconSpan);
    strong.append(document.createTextNode(' 操作失敗'));
    box.append(strong);

    const paragraph = document.createElement('p');
    paragraph.textContent = errorMessage; // textContent 自動轉義
    box.append(paragraph);

    migrationResult.append(box);
  }

  /* truncateUrl 已移除 — 統一使用 MigrationScanner.truncateUrl(url, 60) */

  /* escapeHtml static method removed as it is no longer needed with DOM API refactoring */

  /**
   * 載入待完成的遷移項目
   * 獲取所有包含 needsRangeInfo 標記的標註
   */
  async loadPendingMigrations() {
    try {
      const response = await chrome.runtime.sendMessage({
        action: RUNTIME_ACTIONS.MIGRATION_GET_PENDING,
      });

      if (response?.success) {
        this.renderPendingList(response.items);
        this.renderFailedList(response.failedItems);
      }
    } catch (error) {
      // 靜默失敗，不影響頁面正常使用
      Logger.warn('載入待完成遷移列表失敗', {
        action: 'loadPendingMigrations',
        error: error.message || error,
      });
    }
  }

  /**
   * 渲染待完成遷移列表
   *
   * @param {Array<{url: string, totalCount: number, pendingCount: number}>} items
   */
  renderPendingList(items) {
    const { pendingSection, pendingList } = this.elements;

    if (!pendingSection || !pendingList) {
      return;
    }

    // 如果沒有待完成項目，隱藏區塊
    if (!items || items.length === 0) {
      pendingSection.style.display = 'none';
      return;
    }

    // 顯示區塊
    pendingSection.style.display = 'block';

    pendingList.textContent = '';
    const fragment = document.createDocumentFragment();

    items.forEach(item => {
      const itemDiv = this.createPendingMigrationItem(item);
      fragment.append(itemDiv);
    });

    pendingList.append(fragment);
  }

  /**
   * 渲染失敗遷移列表
   *
   * @param {Array<{url: string, totalCount: number, failedCount: number}>} items
   */
  renderFailedList(items) {
    const { failedSection, failedList } = this.elements;

    if (!failedSection || !failedList) {
      return;
    }

    // 如果沒有失敗項目，隱藏區塊
    if (!items || items.length === 0) {
      failedSection.style.display = 'none';
      return;
    }

    // 顯示區塊
    failedSection.style.display = 'block';

    failedList.textContent = '';
    const fragment = document.createDocumentFragment();

    items.forEach(item => {
      const itemDiv = this.createFailedMigrationItem(item);
      fragment.append(itemDiv);
    });

    failedList.append(fragment);
  }

  /**
   * 刪除指定 URL 的失敗標註
   *
   * @param {string} url
   */
  async deleteFailedHighlights(url) {
    try {
      const response = await chrome.runtime.sendMessage({
        action: RUNTIME_ACTIONS.MIGRATION_DELETE_FAILED,
        url,
      });

      if (response?.success) {
        // 重新載入列表
        await this.loadPendingMigrations();
      } else {
        Logger.error('刪除失敗標註失敗', {
          action: 'deleteFailedHighlights',
          url,
          error: response?.error,
        });
      }
    } catch (error) {
      Logger.error('執行刪除失敗標註時出錯', {
        action: 'deleteFailedHighlights',
        url,
        error: error.message || error,
      });
    }
  }
}
