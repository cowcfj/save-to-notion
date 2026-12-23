/**
 * DriveCloudSyncController.js
 *
 * Cloud Sync Card UI Controller（Step 2 + Step 4 + Step 5 + Step 6）
 *
 * 負責：
 * - 根據 account 登入狀態 + Drive 連線狀態渲染 Cloud Sync card
 * - 處理 connect / upload / download / disconnect 按鈕事件
 * - 處理 REMOTE_SNAPSHOT_NEWER 衝突流程（二次確認後才允許 force=true）
 *
 * 設計原則（MUST NOT 違反）：
 * - upload 前會先查 snapshot status，收到 409 進 conflict 流程，不自動 force
 * - download 套用前顯示摘要讓使用者確認
 * - 所有 Drive 操作透過 background service worker 執行（DRIVE_SYNC_MANUAL_* actions）
 *
 * @see docs/plans/2026-04-20-google-drive-sync-frontend-phase-a-manual-sync-plan.md §6
 */

/* global chrome */

import { RUNTIME_ACTIONS } from '../../scripts/config/shared/runtimeActions.js';
import { UI_MESSAGES } from '../../scripts/config/shared/messages.js';
import { DRIVE_SYNC_ERROR_CODES } from '../../scripts/config/extension/driveSyncErrorCodes.js';
import {
  clearDriveSyncMetadata,
  disconnectDrive,
  ensureDriveSyncIdentity,
  fetchDriveConnectionStatus,
  fetchDriveSnapshotStatus,
  getDriveSyncMetadata,
  setLastKnownRemoteUpdatedAt,
  setDriveConnection,
  startDriveOAuthFlow,
} from '../../scripts/auth/driveClient.js';
import {
  listDriveSnapshotHistory,
  updateDriveSnapshotHistoryRetention,
} from '../../scripts/auth/driveHistoryOptionsClient.js';
import Logger from '../../scripts/utils/Logger.js';
import { ErrorHandler } from '../../scripts/utils/ErrorHandler.js';
import { sanitizeApiError } from '../../scripts/utils/ApiErrorSanitizer.js';
import { confirmDialog } from './confirmDialog.js';

const DRIVE_SYNC_IDENTITY_INIT_FAILED = 'drive_sync_identity_init_failed';
const MANUAL_UPLOAD_OUTCOME = {
  CONFLICT: 'conflict',
  FAILED: 'failed',
  SUCCESS: 'success',
};

// =============================================================================
// DOM ID 常量
// =============================================================================

const DOM = {
  CARD: '#cloud-sync-card',
  STATE_LOGGED_OUT: '#drive-state-logged-out',
  STATE_DISCONNECTED: '#drive-state-disconnected',
  STATE_CONNECTED: '#drive-state-connected',
  STATE_CONFLICT: '#drive-state-conflict',
  ERROR_BANNER: '#drive-error-banner',
  ERROR_CODE: '#drive-error-code',
  ERROR_TIME: '#drive-error-time',
  LOADING_OVERLAY: '#drive-loading-overlay',
  LOADING_TEXT: '#drive-loading-text',
  SYNC_STATUS: '#drive-sync-status',
  CONNECTED_EMAIL: '#drive-connected-email',
  LAST_UPLOAD_TEXT: '#drive-last-upload-text',
  CONFLICT_REMOTE_TIME: '#drive-conflict-remote-time',
  // Phase B
  FREQUENCY_SELECT: '#drive-frequency-select',
  AUTO_SYNC_SCHEDULE_HELP: '#drive-auto-sync-schedule-help',
  AUTO_SYNC_STATUS: '#drive-auto-sync-status',
  AUTO_SYNC_STATUS_TEXT: '#drive-auto-sync-status-text',
  AUTO_SYNC_LAST_CHECK: '#drive-auto-sync-last-check',
  HISTORY_SECTION: '#drive-history-section',
  HISTORY_RETENTION: '#drive-history-retention',
  HISTORY_STATUS: '#drive-history-status',
  HISTORY_LIST: '#drive-history-list',
  HISTORY_REFRESH: '#drive-history-refresh',
  // 帳號隔離
  SOURCE_WARNING: '#drive-source-warning',
  // Buttons
  BTN_LOGIN_PROMPT: '#drive-login-prompt-button',
  BTN_CONNECT: '#drive-connect-button',
  BTN_UPLOAD: '#drive-upload-button',
  BTN_DOWNLOAD: '#drive-download-button',
  BTN_DISCONNECT: '#drive-disconnect-button',
  BTN_CONFLICT_DOWNLOAD: '#drive-conflict-download-button',
  BTN_CONFLICT_FORCE_UPLOAD: '#drive-conflict-force-upload-button',
};

function formatHistorySize(sizeBytes) {
  if (!Number.isFinite(sizeBytes) || sizeBytes < 0) {
    return '大小未知';
  }
  if (sizeBytes < 1024) {
    return `${sizeBytes} B`;
  }
  if (sizeBytes < 1024 * 1024) {
    return `${(sizeBytes / 1024).toFixed(1)} KB`;
  }
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

function renderHistoryStatus(status, page) {
  if (page.maintenance_pending) {
    status.textContent = '雲端保留數量調整仍在處理，部分舊版本可能稍後才會刪除。';
  } else if (!page.items?.length) {
    status.textContent = '目前沒有可還原的歷史版本。';
  } else {
    status.textContent = '';
  }
}

function createHistoryItem(item) {
  const row = document.createElement('li');
  row.className = 'drive-history-item';
  const details = document.createElement('div');
  details.className = 'drive-history-details';
  const time = document.createElement('strong');
  time.textContent = formatTimestamp(item.created_at);
  const meta = document.createElement('span');
  meta.textContent = `${formatHistorySize(item.size_bytes)} · ${item.source_installation_id ?? '來源未知'}`;
  details.append(time, meta);
  const restore = document.createElement('button');
  restore.type = 'button';
  restore.className = 'btn-secondary';
  restore.textContent = '還原';
  restore.dataset.versionId = item.version_id;
  row.append(details, restore);
  return row;
}

function renderDriveHistory(page) {
  const list = el(DOM.HISTORY_LIST);
  const status = el(DOM.HISTORY_STATUS);
  const retention = el(DOM.HISTORY_RETENTION);
  if (!list || !status || !retention) {
    return;
  }

  retention.value = String(page.retention_limit ?? 5);
  lastLoadedHistoryRetention = retention.value;
  list.replaceChildren();
  renderHistoryStatus(status, page);
  const items = page.items ?? [];
  items.map(item => createHistoryItem(item)).forEach(item => list.append(item));
}

function setHistoryBusy(isBusy) {
  const controls = [
    el(DOM.HISTORY_REFRESH),
    el(DOM.HISTORY_RETENTION),
    ...Array.from(document.querySelectorAll(`${DOM.HISTORY_LIST} button[data-version-id]`)),
  ].filter(Boolean);
  controls.forEach(control => {
    control.disabled = isBusy;
  });
}

let lastLoadedHistoryRetention = '5';
let historyOperationCount = 0;

async function runHistoryOperation(operation) {
  historyOperationCount += 1;
  setHistoryBusy(true);
  try {
    return await operation();
  } finally {
    historyOperationCount -= 1;
    setHistoryBusy(historyOperationCount > 0);
  }
}

async function loadDriveHistory() {
  const status = el(DOM.HISTORY_STATUS);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10_000);
  if (status) {
    status.textContent = '正在載入歷史版本...';
  }
  try {
    renderDriveHistory(await listDriveSnapshotHistory({ limit: 10, signal: controller.signal }));
  } catch (error) {
    if (status) {
      status.textContent = `無法載入歷史版本：${getUserFriendlyErrorMessage(error, 'drive_history_list')}`;
    }
  } finally {
    clearTimeout(timeoutId);
  }
}

async function restoreDriveHistoryVersion(versionId) {
  const confirmed = await confirmDialog({
    title: '還原歷史備份？',
    message:
      '如果本機有未同步變更，系統會先成功備份本機，再還原所選版本。還原後本機會保持待同步，下一次上傳時才會更新雲端最新 snapshot。',
    confirmLabel: '先備份本機並還原',
    cancelLabel: '取消',
    danger: true,
  });
  if (!confirmed) {
    return;
  }

  await runHistoryOperation(async () => {
    showLoading('正在備份本機並還原歷史版本...');
    try {
      const response = await chrome.runtime.sendMessage({
        action: RUNTIME_ACTIONS.DRIVE_SYNC_HISTORY_RESTORE,
        versionId,
      });
      if (!response?.success) {
        throw new Error(response?.error ?? response?.errorCode ?? '歷史版本還原失敗');
      }
      showSyncStatus('歷史版本已還原到本機；本機變更會在下一次上傳時同步。', 'success');
      await loadDriveHistory();
    } catch (error) {
      showSyncStatus(
        `歷史版本還原失敗：${getUserFriendlyErrorMessage(error, 'drive_history_restore')}`,
        'error'
      );
    } finally {
      hideLoading();
    }
  });
}

// =============================================================================
// 工具函數
// =============================================================================

/**
 * 格式化 ISO 8601 timestamp 為簡短顯示文字
 *
 * @param {string | null} isoString
 * @returns {string}
 */
function formatTimestamp(isoString) {
  if (!isoString) {
    return '—';
  }
  try {
    const parsed = Date.parse(isoString);
    if (!Number.isFinite(parsed)) {
      return isoString;
    }
    const formatted = new Date(parsed).toLocaleString('zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    const timezoneLabel = getLocalTimezoneLabel();
    return UI_MESSAGES.CLOUD_SYNC.TIMESTAMP_WITH_TIMEZONE(formatted, timezoneLabel);
  } catch {
    return isoString;
  }
}

function getLocalTimezoneLabel() {
  const timezone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (timezone) {
    return timezone;
  }
  const offsetMinutes = -new Date().getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absoluteMinutes = Math.abs(offsetMinutes);
  const hours = String(Math.floor(absoluteMinutes / 60)).padStart(2, '0');
  const minutes = String(absoluteMinutes % 60).padStart(2, '0');
  return `GMT${sign}${hours}:${minutes}`;
}

/**
 * 取得 DOM element，不存在時靜默跳過
 *
 * @param {string} selector
 * @returns {HTMLElement | null}
 */
function el(selector) {
  return document.querySelector(selector);
}

/**
 * 將 error 轉為可安全記錄的字串代碼。
 *
 * @param {unknown} error
 * @param {string} context
 * @returns {string | object}
 */
function getSafeError(error, context) {
  return sanitizeApiError(error, context);
}

/**
 * 將 error 轉為使用者可見的友善訊息。
 *
 * @param {unknown} error
 * @param {string} context
 * @returns {string}
 */
function getUserFriendlyErrorMessage(error, context) {
  return ErrorHandler.formatUserMessage(getSafeError(error, context));
}

/**
 * 將 server 端 Drive connection 狀態同步到本地 metadata。
 *
 * @param {{ transientAuthError?: boolean }} [options]
 * @returns {Promise<void>}
 */
async function syncRemoteDriveConnection(options = {}) {
  if (options.transientAuthError) {
    return;
  }
  const status = await fetchDriveConnectionStatus();

  if (status.connected && status.email) {
    try {
      await ensureDriveSyncIdentity();
    } catch (error) {
      const identityError = new Error('Drive Sync identity initialization failed', {
        cause: error,
      });
      identityError.code = DRIVE_SYNC_IDENTITY_INIT_FAILED;
      throw identityError;
    }
    const previousMetadata = await getDriveSyncMetadata();
    const connectedAt =
      status.connectedAt ??
      (previousMetadata.connectionEmail === status.email ? previousMetadata.connectedAt : null) ??
      new Date().toISOString();

    await setDriveConnection(
      {
        email: status.email,
        connectedAt,
      },
      { resetConflicts: false }
    );
    await syncRemoteSnapshotStatus();
    return;
  }

  await clearDriveSyncMetadata();
}

/**
 * 查詢遠端 snapshot 存在狀態，並把 updatedAt 寫入 lastKnownRemoteUpdatedAt。
 * 同步更新 module-level lastSnapshotStatus cache。
 * 任何失敗都必須 silent，不得阻擋 UI 渲染。
 *
 * @param {{
 *   warnMessage?: string;
 *   errorContext?: string;
 * }} [options]
 * @returns {Promise<import('../../scripts/auth/driveClient.js').DriveSnapshotStatus | null>}
 */
async function syncRemoteSnapshotStatus(options = {}) {
  const warnMessage = options.warnMessage ?? '[CloudSync] Snapshot status sync skipped';
  const errorContext = options.errorContext ?? 'drive_snapshot_status_sync';
  try {
    const snapshot = await fetchDriveSnapshotStatus();
    await setLastKnownRemoteUpdatedAt(snapshot.exists ? snapshot.updatedAt : null);
    lastSnapshotStatus = {
      sourceInstallationId: snapshot.sourceInstallationId ?? null,
      sourceProfileId: snapshot.sourceProfileId ?? null,
    };
    return snapshot;
  } catch (error) {
    Logger.warn(warnMessage, {
      error: getSafeError(error, errorContext),
    });
    lastSnapshotStatus = null;
    return null;
  }
}

/**
 * 嘗試同步 server 端 Drive connection；失敗時回退本地 metadata，
 * 避免整張卡片因 API 失敗而完全不渲染。
 *
 * @param {{ transientAuthError?: boolean }} [options]
 * @returns {Promise<{ ok: boolean; reason?: 'identity_init_failed' | 'connection_sync_failed' }>}
 */
async function syncRemoteDriveConnectionSafely(options = {}) {
  try {
    await syncRemoteDriveConnection(options);
    return { ok: true };
  } catch (error) {
    if (error?.code === DRIVE_SYNC_IDENTITY_INIT_FAILED) {
      const cause = error.cause ?? error;
      Logger.error('[CloudSync] Drive Sync identity initialization failed during connection sync', {
        action: 'syncRemoteDriveConnection',
        error: getSafeError(cause, 'drive_connection_identity_init'),
      });
      showSyncStatus(
        `${UI_MESSAGES.CLOUD_SYNC.SYNC_FAILED_PREFIX}${getUserFriendlyErrorMessage(cause, 'drive_connection_identity_init')}`,
        'error'
      );
      return { ok: false, reason: 'identity_init_failed' };
    }

    Logger.error('[CloudSync] Drive connection sync failed', {
      action: 'syncRemoteDriveConnection',
      error: getSafeError(error, 'drive_connection_sync'),
    });
    return { ok: false, reason: 'connection_sync_failed' };
  }
}

let hasInstalledReturnSyncListeners = false;
let isReturnSyncInFlight = false;
let syncStatusTimeoutId = null;
/** @type {AbortController | null} */
let buttonListenersController = null;
/** @type {{ sourceInstallationId: string | null; sourceProfileId: string | null } | null} */
let lastSnapshotStatus = null;

function syncOnReturn() {
  if (isReturnSyncInFlight) {
    return;
  }

  isReturnSyncInFlight = true;
  return refreshCloudSyncCard({ syncRemote: true })
    .catch(() => {})
    .finally(() => {
      isReturnSyncInFlight = false;
    });
}

function installReturnSyncListeners() {
  if (hasInstalledReturnSyncListeners) {
    return;
  }

  globalThis.addEventListener('focus', syncOnReturn);
  globalThis.addEventListener('pageshow', event => {
    if (event.persisted === true) {
      syncOnReturn();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncOnReturn();
    }
  });

  hasInstalledReturnSyncListeners = true;
}

// =============================================================================
// Cloud Sync Card UI 渲染
// =============================================================================

/**
 * 根據 account 是否已登入決定 Cloud Sync card 是否顯示
 *
 * @param {boolean} isLoggedIn
 */
export function setCloudSyncCardVisibility(isLoggedIn) {
  const card = el(DOM.CARD);
  if (card) {
    card.classList.toggle('hidden', !isLoggedIn);
  }
}

function _setActionButtonsDisabled(disabled) {
  for (const selector of [
    DOM.BTN_LOGIN_PROMPT,
    DOM.BTN_UPLOAD,
    DOM.BTN_DOWNLOAD,
    DOM.BTN_DISCONNECT,
    DOM.BTN_CONNECT,
    DOM.BTN_CONFLICT_DOWNLOAD,
    DOM.BTN_CONFLICT_FORCE_UPLOAD,
  ]) {
    const btn = el(selector);
    if (btn) {
      btn.disabled = disabled;
    }
  }
}

/**
 * 顯示 loading overlay
 *
 * @param {string} message
 */
function showLoading(message) {
  setCloudSyncCardVisibility(true);
  const overlay = el(DOM.LOADING_OVERLAY);
  const text = el(DOM.LOADING_TEXT);
  if (overlay) {
    overlay.classList.remove('hidden');
  }
  if (text) {
    text.textContent = message;
  }
  _setActionButtonsDisabled(true);
}

/**
 * 隱藏 loading overlay
 */
function hideLoading() {
  const overlay = el(DOM.LOADING_OVERLAY);
  if (overlay) {
    overlay.classList.add('hidden');
  }
  _setActionButtonsDisabled(false);
}

/**
 * 顯示 Drive 操作狀態訊息
 *
 * @param {string} message
 * @param {'success' | 'error' | ''} type
 */
function showSyncStatus(message, type = '') {
  const statusEl = el(DOM.SYNC_STATUS);
  if (!statusEl) {
    return;
  }

  if (syncStatusTimeoutId !== null) {
    clearTimeout(syncStatusTimeoutId);
    syncStatusTimeoutId = null;
  }

  statusEl.textContent = message;
  statusEl.className = type ? `status-message ${type}` : 'status-message';
  if (message && type !== 'error') {
    syncStatusTimeoutId = setTimeout(() => {
      statusEl.textContent = '';
      statusEl.className = 'status-message';
      syncStatusTimeoutId = null;
    }, 4000);
  }
}

/**
 * 更新各狀態區塊的顯示（disconnected / connected / conflict）
 *
 * @param {'loading' | 'logged_out' | 'disconnected' | 'connected' | 'conflict'} state
 */
function _updateStatePanels(state) {
  const stateLoggedOut = el(DOM.STATE_LOGGED_OUT);
  const stateDisconnected = el(DOM.STATE_DISCONNECTED);
  const stateConnected = el(DOM.STATE_CONNECTED);
  const stateConflict = el(DOM.STATE_CONFLICT);

  if (stateLoggedOut) {
    stateLoggedOut.classList.toggle('hidden', state !== 'logged_out');
  }
  if (stateDisconnected) {
    stateDisconnected.classList.toggle('hidden', state !== 'disconnected');
  }
  if (stateConnected) {
    stateConnected.classList.toggle('hidden', state !== 'connected');
  }
  if (stateConflict) {
    stateConflict.classList.toggle('hidden', state !== 'conflict');
  }
}

/**
 * 更新已連線狀態的帳號資訊與上傳時間
 *
 * @param {{
 *   connectionEmail?: string | null;
 *   lastSuccessfulUploadAt?: string | null;
 *   lastKnownRemoteUpdatedAt?: string | number | Date | null | undefined;
 * }} metadata - `lastKnownRemoteUpdatedAt` 為最後一次已知遠端更新時間，當 `lastSuccessfulUploadAt` 缺失時用於 UI fallback
 */
function _updateConnectedInfo(metadata) {
  const emailEl = el(DOM.CONNECTED_EMAIL);
  if (emailEl) {
    emailEl.textContent = metadata.connectionEmail ?? '';
  }

  const lastUploadEl = el(DOM.LAST_UPLOAD_TEXT);
  if (!lastUploadEl) {
    return;
  }

  if (metadata.lastSuccessfulUploadAt) {
    lastUploadEl.textContent = `${UI_MESSAGES.CLOUD_SYNC.LAST_UPLOAD_PREFIX}${formatTimestamp(metadata.lastSuccessfulUploadAt)}`;
  } else if (metadata.lastKnownRemoteUpdatedAt) {
    lastUploadEl.textContent = `${UI_MESSAGES.CLOUD_SYNC.LAST_REMOTE_PREFIX}${formatTimestamp(metadata.lastKnownRemoteUpdatedAt)}`;
  } else {
    lastUploadEl.textContent = UI_MESSAGES.CLOUD_SYNC.NEVER_UPLOADED;
  }
}

/**
 * 更新錯誤 banner
 *
 * @param {{ lastErrorCode?: string | null; lastErrorAt?: string | null }} metadata
 */
function _updateErrorBanner(metadata) {
  const hasError = Boolean(
    metadata?.lastErrorCode &&
    metadata.lastErrorCode !== DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER
  );
  const errorBanner = el(DOM.ERROR_BANNER);

  if (errorBanner) {
    errorBanner.classList.toggle('hidden', !hasError);
  }
  if (!hasError) {
    return;
  }

  const errorCodeEl = el(DOM.ERROR_CODE);
  const errorTimeEl = el(DOM.ERROR_TIME);
  if (errorCodeEl) {
    const code = metadata.lastErrorCode;
    const message =
      code === DRIVE_SYNC_ERROR_CODES.SNAPSHOT_TOO_LARGE
        ? ErrorHandler.formatUserMessage(code)
        : code;
    errorCodeEl.textContent = `${UI_MESSAGES.CLOUD_SYNC.SYNC_FAILED_PREFIX}${message}`;
  }
  if (errorTimeEl) {
    errorTimeEl.textContent = metadata.lastErrorAt
      ? `${UI_MESSAGES.CLOUD_SYNC.ERROR_TIME_PREFIX}${formatTimestamp(metadata.lastErrorAt)}`
      : '';
  }
}

/**
 * 更新衝突 banner 內的遠端時間（REMOTE_SNAPSHOT_NEWER 路徑可見）
 *
 * 傳入 null 代表非 conflict state，element 會被清空避免 stale 文字殘留。
 *
 * @param {{ lastKnownRemoteUpdatedAt?: string | number | Date | null | undefined } | null} metadata
 */
function _updateConflictRemoteTime(metadata) {
  const remoteTimeEl = el(DOM.CONFLICT_REMOTE_TIME);
  if (!remoteTimeEl) {
    return;
  }
  const remoteTimestamp = metadata?.lastKnownRemoteUpdatedAt;
  remoteTimeEl.textContent = remoteTimestamp
    ? `${UI_MESSAGES.CLOUD_SYNC.CONFLICT_REMOTE_PREFIX}${formatTimestamp(remoteTimestamp)}`
    : '';
}

/**
 * 更新自動同步狀態顯示
 *
 * @param {{
 *   frequency?: 'off' | 'daily' | 'weekly' | 'monthly';
 *   needsManualReview?: boolean;
 *   lastAutoSyncDecision?: 'run' | 'skip' | null;
 *   lastAutoSyncSkipReason?: string | null;
 *   lastAutoSyncDecisionAt?: string | null;
 *   lastAutoSyncResult?: 'pending' | 'success' | 'failure' | 'skipped' | null;
 * }} metadata
 */
function _updateAutoSyncStatus(metadata) {
  const frequencySelect = el(DOM.FREQUENCY_SELECT);
  if (frequencySelect && metadata.frequency) {
    frequencySelect.value = metadata.frequency;
  }
  const scheduleHelp = el(DOM.AUTO_SYNC_SCHEDULE_HELP);
  if (scheduleHelp) {
    const scheduleHelpByFrequency = {
      off: UI_MESSAGES.CLOUD_SYNC.AUTO_SYNC_DISABLED_HELP,
      daily: UI_MESSAGES.CLOUD_SYNC.AUTO_SYNC_DAILY_SCHEDULE_HELP,
      weekly: UI_MESSAGES.CLOUD_SYNC.AUTO_SYNC_WEEKLY_SCHEDULE_HELP,
      monthly: UI_MESSAGES.CLOUD_SYNC.AUTO_SYNC_MONTHLY_SCHEDULE_HELP,
    };
    scheduleHelp.textContent =
      scheduleHelpByFrequency[metadata.frequency] ?? UI_MESSAGES.CLOUD_SYNC.AUTO_SYNC_SCHEDULE_HELP;
  }

  const statusDiv = el(DOM.AUTO_SYNC_STATUS);
  const statusText = el(DOM.AUTO_SYNC_STATUS_TEXT);
  const lastCheck = el(DOM.AUTO_SYNC_LAST_CHECK);

  if (lastCheck) {
    lastCheck.textContent = metadata.lastAutoSyncDecisionAt
      ? `${UI_MESSAGES.CLOUD_SYNC.AUTO_SYNC_LAST_CHECK_PREFIX}${formatTimestamp(metadata.lastAutoSyncDecisionAt)}`
      : '';
  }

  if (!statusDiv || !statusText) {
    return;
  }

  const resultMessage = resolveAutoSyncResultMessage(metadata);
  statusDiv.classList.toggle('hidden', !resultMessage);
  statusText.textContent = resultMessage;
}

function resolveAutoSyncResultMessage(metadata) {
  const resultMessages = {
    pending: UI_MESSAGES.CLOUD_SYNC.AUTO_SYNC_PENDING,
    failure: UI_MESSAGES.CLOUD_SYNC.AUTO_SYNC_FAILED,
    success: UI_MESSAGES.CLOUD_SYNC.AUTO_SYNC_SUCCESS,
  };

  if (metadata.frequency === 'off') {
    return '';
  }
  if (metadata.needsManualReview) {
    return UI_MESSAGES.CLOUD_SYNC.AUTO_SYNC_NEEDS_REVIEW;
  }
  if (resultMessages[metadata.lastAutoSyncResult]) {
    return resultMessages[metadata.lastAutoSyncResult];
  }
  if (metadata.lastAutoSyncDecision === 'skip') {
    const skipMessages = {
      not_dirty: UI_MESSAGES.CLOUD_SYNC.AUTO_SYNC_NOT_DIRTY,
    };
    return (
      skipMessages[metadata.lastAutoSyncSkipReason] ??
      `${UI_MESSAGES.CLOUD_SYNC.AUTO_SYNC_SKIPPED_PREFIX}${metadata.lastAutoSyncSkipReason ?? ''}`
    );
  }
  return metadata.lastAutoSyncDecisionAt ? '' : UI_MESSAGES.CLOUD_SYNC.AUTO_SYNC_NOT_RUN;
}

/**
 * 判斷是否屬於跨安裝快照來源。
 *
 * @param {string | null | undefined} remoteId
 * @param {string | null | undefined} localId
 * @returns {boolean}
 */
function _isCrossInstall(remoteId, localId) {
  return (
    typeof remoteId === 'string' &&
    remoteId.length > 0 &&
    typeof localId === 'string' &&
    localId.length > 0 &&
    remoteId !== localId
  );
}

/**
 * 更新跨安裝來源警示 banner
 *
 * 僅在 remote sourceInstallationId 與 local installationId 同時存在且不同時顯示；
 * 其他情境一律隱藏。
 *
 * @param {{ sourceInstallationId?: string | null } | null} snapshotStatus
 * @param {string | null} localInstallationId
 */
function _updateSourceWarning(snapshotStatus, localInstallationId) {
  const warningEl = el(DOM.SOURCE_WARNING);
  if (!warningEl) {
    return;
  }

  const remoteId = snapshotStatus?.sourceInstallationId ?? null;
  const shouldShow = _isCrossInstall(remoteId, localInstallationId);

  if (shouldShow) {
    warningEl.textContent = UI_MESSAGES.CLOUD_SYNC.SOURCE_WARNING;
    warningEl.hidden = false;
  } else {
    warningEl.textContent = '';
    warningEl.hidden = true;
  }
}

/**
 * @param {{ connectionEmail?: string | null; needsManualReview?: boolean } | null | undefined} metadata
 * @param {boolean} transientAuthError
 * @returns {'disconnected' | 'connected' | 'conflict'}
 */
function _resolveCloudSyncPanelState(metadata, transientAuthError) {
  if (transientAuthError || !metadata?.connectionEmail) {
    return 'disconnected';
  }
  return metadata?.needsManualReview ? 'conflict' : 'connected';
}

/**
 * @param {{ connectionEmail?: string | null; lastSuccessfulUploadAt?: string | null; lastErrorCode?: string | null; lastErrorAt?: string | null; needsManualReview?: boolean; frequency?: string; installationId?: string | null; lastAutoSyncDecision?: 'run' | 'skip' | null; lastAutoSyncSkipReason?: string | null; lastAutoSyncDecisionAt?: string | null; lastAutoSyncResult?: 'pending' | 'success' | 'failure' | 'skipped' | null }} metadata
 * @param {{ snapshotStatus?: { sourceInstallationId?: string | null } | null }} options
 * @param {'connected' | 'conflict'} panelState
 */
function _renderConnectedCloudSyncDetails(metadata, options, panelState) {
  _updateConnectedInfo(metadata);
  _updateAutoSyncStatus(metadata);
  const snapshotStatus =
    options.snapshotStatus === undefined ? lastSnapshotStatus : options.snapshotStatus;
  _updateSourceWarning(snapshotStatus, metadata.installationId ?? null);
  _updateConflictRemoteTime(panelState === 'conflict' ? metadata : null);
}

/**
 * 根據 metadata 渲染 Cloud Sync card
 *
 * @param {{ connectionEmail?: string | null; lastSuccessfulUploadAt?: string | null; lastErrorCode?: string | null; lastErrorAt?: string | null; needsManualReview?: boolean; frequency?: string; installationId?: string | null; lastAutoSyncDecision?: 'run' | 'skip' | null; lastAutoSyncSkipReason?: string | null; lastAutoSyncDecisionAt?: string | null; lastAutoSyncResult?: 'pending' | 'success' | 'failure' | 'skipped' | null }} metadata
 * @param {{ snapshotStatus?: { sourceInstallationId?: string | null } | null }} [options]
 */
export function renderCloudSyncCard(metadata, options = {}) {
  const transientAuthError = options.transientAuthError === true;
  const panelState = _resolveCloudSyncPanelState(metadata, transientAuthError);
  _updateStatePanels(panelState);

  if (panelState === 'disconnected') {
    _updateSourceWarning(null, null);
    _updateConflictRemoteTime(null);
  } else {
    _renderConnectedCloudSyncDetails(metadata, options, panelState);
  }

  _updateErrorBanner(metadata);

  if (transientAuthError) {
    showSyncStatus(UI_MESSAGES.CLOUD_SYNC.TRANSIENT_AUTH_ERROR, 'error');
    _setActionButtonsDisabled(true);
  }
}

function renderLoggedOutCloudSyncCard() {
  setCloudSyncCardVisibility(true);
  _updateStatePanels('logged_out');
  _updateSourceWarning(null, null);
  showSyncStatus('', '');
  hideLoading();

  const errorBanner = el(DOM.ERROR_BANNER);
  if (errorBanner) {
    errorBanner.classList.add('hidden');
  }

  const errorCodeEl = el(DOM.ERROR_CODE);
  if (errorCodeEl) {
    errorCodeEl.textContent = '';
  }

  const errorTimeEl = el(DOM.ERROR_TIME);
  if (errorTimeEl) {
    errorTimeEl.textContent = '';
  }

  const loginPromptButton = el(DOM.BTN_LOGIN_PROMPT);
  if (loginPromptButton) {
    loginPromptButton.disabled = true;
  }
}

export function showCloudSyncLoadingState(message) {
  _updateStatePanels('loading');
  showLoading(message);
}

// =============================================================================
// Drive 操作 handlers
// =============================================================================

/**
 * Preflight 驗證：若遠端 snapshot 來自其他安裝，向使用者請求確認。
 *
 * @returns {Promise<boolean>} 若應繼續上傳回傳 true，如不應繼續回傳 false
 */
async function _checkCrossInstallAndConfirm() {
  const preflight = await syncRemoteSnapshotStatus({
    warnMessage: '[CloudSync] Upload preflight check failed, continuing upload',
    errorContext: 'drive_upload_preflight',
  });

  if (!preflight) {
    return true;
  }

  let localId;
  try {
    localId = await ensureDriveSyncIdentity();
  } catch (identityError) {
    Logger.error('[CloudSync] Drive Sync identity initialization failed', {
      error: getSafeError(identityError, 'drive_sync_identity_init'),
    });
    showSyncStatus(
      `${UI_MESSAGES.CLOUD_SYNC.UPLOAD_FAILED_PREFIX}${getUserFriendlyErrorMessage(identityError, 'drive_sync_identity_init')}`,
      'error'
    );
    return false;
  }

  const remoteId = preflight.sourceInstallationId ?? null;
  const isCrossInstall = _isCrossInstall(remoteId, localId);
  if (isCrossInstall) {
    return confirmDialog({
      title: UI_MESSAGES.CLOUD_SYNC.CONFIRM_CROSS_INSTALL_UPLOAD_TITLE,
      message: UI_MESSAGES.CLOUD_SYNC.CONFIRM_CROSS_INSTALL_UPLOAD,
      confirmLabel: UI_MESSAGES.CLOUD_SYNC.CONFIRM_CROSS_INSTALL_UPLOAD_OK,
      cancelLabel: UI_MESSAGES.CLOUD_SYNC.CONFIRM_CROSS_INSTALL_UPLOAD_CANCEL,
      danger: true,
    });
  }
  return true;
}

/**
 * @param {boolean} force
 * @returns {Promise<boolean>}
 */
async function _ensureManualUploadPreflightAllowsUpload(force) {
  if (force) {
    return true;
  }

  try {
    const shouldProceed = await _checkCrossInstallAndConfirm();
    if (shouldProceed) {
      return true;
    }
    hideLoading();
    return false;
  } catch (error) {
    hideLoading();
    throw error;
  }
}

/**
 * @param {{ success?: boolean; errorCode?: string; error?: string } | undefined | null} response
 * @returns {'success' | 'conflict'}
 * @throws {Error} When response is null/undefined (missing background response)
 * @throws {Error} When upload fails with error details (non-success, non-conflict cases)
 */
function _resolveManualUploadOutcome(response) {
  if (!response) {
    throw new Error(UI_MESSAGES.CLOUD_SYNC.BG_NO_RESPONSE);
  }

  if (response.success) {
    showSyncStatus(UI_MESSAGES.CLOUD_SYNC.UPLOAD_SUCCESS, 'success');
    return MANUAL_UPLOAD_OUTCOME.SUCCESS;
  }

  if (response.errorCode === DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER) {
    showSyncStatus('', '');
    return MANUAL_UPLOAD_OUTCOME.CONFLICT;
  }

  if (response.errorCode === DRIVE_SYNC_ERROR_CODES.SNAPSHOT_TOO_LARGE) {
    throw new Error(response.errorCode);
  }

  throw new Error(
    response.error ?? response.errorCode ?? UI_MESSAGES.CLOUD_SYNC.UPLOAD_FAILED_GENERIC
  );
}

/**
 * @param {boolean} force
 * @returns {Promise<'success' | 'conflict' | 'failed'>}
 */
async function _sendManualUploadRequest(force) {
  try {
    const response = await chrome.runtime.sendMessage({
      action: RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD,
      force,
    });
    return _resolveManualUploadOutcome(response);
  } catch (error) {
    Logger.error('[CloudSync] Upload failed', {
      error: getSafeError(error, 'drive_sync_upload'),
    });
    showSyncStatus(
      `${UI_MESSAGES.CLOUD_SYNC.UPLOAD_FAILED_PREFIX}${getUserFriendlyErrorMessage(error, 'drive_sync_upload')}`,
      'error'
    );
    return MANUAL_UPLOAD_OUTCOME.FAILED;
  } finally {
    hideLoading();
  }
}

/**
 * 處理手動上傳
 *
 * 流程：
 * 1. force === true → 直接上傳（沿用既有 force confirm 流程）
 * 2. force === false → preflight 查詢 snapshot status；
 *    若偵測跨安裝則顯示二次確認，使用者取消則中止。
 *    preflight 失敗時記錄 warn 並繼續（fail-open）。
 *
 * @param {boolean} [force=false] - 強制覆蓋（conflict 後使用者確認時傳 true）
 */
async function handleUpload(force = false) {
  showLoading(
    force ? UI_MESSAGES.CLOUD_SYNC.LOADING_FORCE_UPLOAD : UI_MESSAGES.CLOUD_SYNC.LOADING_UPLOAD
  );

  const canUpload = await _ensureManualUploadPreflightAllowsUpload(force);
  if (!canUpload) {
    return;
  }

  const outcome = await _sendManualUploadRequest(force);
  if (outcome === MANUAL_UPLOAD_OUTCOME.FAILED) {
    return;
  }

  try {
    await refreshCloudSyncCard({ syncRemote: true });
  } catch (error) {
    Logger.error('[CloudSync] Upload UI refresh failed', {
      error: getSafeError(error, 'drive_sync_upload_ui_refresh'),
    });
  }
}

/**
 * 顯示手動下載確認訊息，使用者取消或確認訊息建立失敗時清除 loading。
 *
 * @returns {Promise<boolean>}
 */
async function _confirmManualDownload() {
  showLoading(UI_MESSAGES.CLOUD_SYNC.LOADING_STATUS_SYNC);

  let isDownloadConfirmed = false;
  try {
    const confirmationMessage = await buildDownloadConfirmationMessage();
    isDownloadConfirmed = await confirmDialog({
      title: UI_MESSAGES.CLOUD_SYNC.CONFIRM_DOWNLOAD_TITLE,
      message: confirmationMessage,
      confirmLabel: UI_MESSAGES.CLOUD_SYNC.CONFIRM_DOWNLOAD_OK,
      cancelLabel: UI_MESSAGES.CLOUD_SYNC.CONFIRM_DOWNLOAD_CANCEL,
      danger: true,
    });
    return isDownloadConfirmed;
  } finally {
    if (!isDownloadConfirmed) {
      hideLoading();
    }
  }
}

/**
 * @returns {Promise<boolean>}
 */
async function _sendManualDownloadRequest() {
  showLoading(UI_MESSAGES.CLOUD_SYNC.LOADING_DOWNLOAD);
  try {
    const response = await chrome.runtime.sendMessage({
      action: RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_DOWNLOAD,
    });

    if (!response) {
      throw new Error(UI_MESSAGES.CLOUD_SYNC.BG_NO_RESPONSE);
    }
    if (!response.success) {
      throw new Error(response.error ?? UI_MESSAGES.CLOUD_SYNC.DOWNLOAD_FAILED_GENERIC);
    }

    showSyncStatus(UI_MESSAGES.CLOUD_SYNC.DOWNLOAD_SUCCESS, 'success');
    return true;
  } catch (error) {
    Logger.error('[CloudSync] Download failed', {
      error: getSafeError(error, 'drive_sync_download'),
    });
    showSyncStatus(
      `${UI_MESSAGES.CLOUD_SYNC.DOWNLOAD_FAILED_PREFIX}${getUserFriendlyErrorMessage(error, 'drive_sync_download')}`,
      'error'
    );
    return false;
  } finally {
    hideLoading();
  }
}

/**
 * 處理手動下載（含二次確認）
 */
async function handleDownload() {
  const isDownloadConfirmed = await _confirmManualDownload();
  if (!isDownloadConfirmed) {
    return;
  }

  const wasDownloadSuccessful = await _sendManualDownloadRequest();
  if (!wasDownloadSuccessful) {
    return;
  }

  try {
    await refreshCloudSyncCard({ syncRemote: true });
  } catch (error) {
    Logger.error('[CloudSync] Download UI refresh failed', {
      error: getSafeError(error, 'drive_sync_download_ui_refresh'),
    });
  }
}

async function buildDownloadConfirmationMessage() {
  const status = await fetchDriveSnapshotStatus().catch(error => {
    Logger.warn('[CloudSync] Download preflight status failed, continuing with unknown summary', {
      error: getSafeError(error, 'drive_download_preflight'),
    });
    return null;
  });

  const remoteTime = status?.exists
    ? formatTimestamp(status.updatedAt)
    : UI_MESSAGES.CLOUD_SYNC.UNKNOWN_TIME;
  let localInstallationId = null;
  if (status) {
    try {
      localInstallationId = await ensureDriveSyncIdentity();
    } catch (error) {
      Logger.warn(
        '[CloudSync] Download identity initialization failed, continuing with unknown source',
        {
          error: getSafeError(error, 'drive_download_identity_init'),
        }
      );
    }
  }
  const sourceLabel = resolveSnapshotSourceLabel(
    status?.sourceInstallationId ?? null,
    localInstallationId
  );

  return UI_MESSAGES.CLOUD_SYNC.CONFIRM_DOWNLOAD_WITH_SUMMARY(remoteTime, sourceLabel);
}

function resolveSnapshotSourceLabel(remoteInstallationId, localInstallationId) {
  if (!remoteInstallationId) {
    return UI_MESSAGES.CLOUD_SYNC.SOURCE_UNKNOWN;
  }
  if (typeof localInstallationId !== 'string' || localInstallationId.length === 0) {
    return UI_MESSAGES.CLOUD_SYNC.SOURCE_UNKNOWN;
  }
  if (remoteInstallationId === localInstallationId) {
    return UI_MESSAGES.CLOUD_SYNC.SOURCE_THIS_DEVICE;
  }
  return UI_MESSAGES.CLOUD_SYNC.SOURCE_OTHER_DEVICE;
}

/**
 * 處理 disconnect（含確認）
 */
async function handleDisconnect() {
  let confirmed = false;
  try {
    confirmed = await confirmDialog({
      title: UI_MESSAGES.CLOUD_SYNC.CONFIRM_DISCONNECT_TITLE,
      message: UI_MESSAGES.CLOUD_SYNC.CONFIRM_DISCONNECT,
      confirmLabel: UI_MESSAGES.CLOUD_SYNC.CONFIRM_DISCONNECT_OK,
      cancelLabel: UI_MESSAGES.CLOUD_SYNC.CONFIRM_DISCONNECT_CANCEL,
      danger: true,
    });
  } catch (error) {
    Logger.error('[CloudSync] Disconnect confirmation failed', {
      error: getSafeError(error, 'drive_disconnect_confirm'),
    });
    showSyncStatus(UI_MESSAGES.CLOUD_SYNC.DISCONNECT_FAILED, 'error');
    return;
  }
  if (!confirmed) {
    return;
  }

  showLoading(UI_MESSAGES.CLOUD_SYNC.LOADING_DISCONNECT);
  let disconnectSucceeded = false;
  try {
    await disconnectDrive();
    await clearDriveSyncMetadata();

    showSyncStatus(UI_MESSAGES.CLOUD_SYNC.DISCONNECT_SUCCESS, 'success');
    disconnectSucceeded = true;
  } catch (error) {
    Logger.error('[CloudSync] Disconnect failed', {
      error: getSafeError(error, 'drive_disconnect'),
    });
    showSyncStatus(UI_MESSAGES.CLOUD_SYNC.DISCONNECT_FAILED, 'error');
  } finally {
    hideLoading();
  }

  if (!disconnectSucceeded) {
    return;
  }

  try {
    const metadata = await getDriveSyncMetadata();
    renderCloudSyncCard(metadata);
  } catch (error) {
    Logger.warn('[CloudSync] Disconnect UI refresh failed', {
      error: getSafeError(error, 'drive_disconnect_ui_refresh'),
    });
  }
}

// =============================================================================
// 初始化（綁定事件 + 初次渲染）
// =============================================================================

/**
 * 綁定 Cloud Sync card 上所有按鈕的 click 監聽器。
 * 透過 AbortController 保證重複呼叫 initCloudSyncController 時不會疊加監聽器。
 */
function bindCloudSyncButtons() {
  if (buttonListenersController) {
    buttonListenersController.abort();
  }
  buttonListenersController = new AbortController();
  const { signal } = buttonListenersController;

  el(DOM.BTN_CONNECT)?.addEventListener(
    'click',
    () => {
      startDriveOAuthFlow().catch(error => {
        Logger.error('[CloudSync] Drive connect start failed', {
          error: getSafeError(error, 'drive_connect_start'),
        });
        showSyncStatus(
          `${UI_MESSAGES.CLOUD_SYNC.CONNECT_FAILED_PREFIX}${getUserFriendlyErrorMessage(error, 'drive_connect_start')}`,
          'error'
        );
      });
    },
    { signal }
  );

  el(DOM.BTN_UPLOAD)?.addEventListener(
    'click',
    () => {
      handleUpload(false).catch(() => {});
    },
    { signal }
  );

  el(DOM.BTN_DOWNLOAD)?.addEventListener(
    'click',
    () => {
      handleDownload().catch(() => {});
    },
    { signal }
  );

  el(DOM.BTN_DISCONNECT)?.addEventListener(
    'click',
    () => {
      handleDisconnect().catch(() => {});
    },
    { signal }
  );

  // 衝突 - 下載雲端版本
  el(DOM.BTN_CONFLICT_DOWNLOAD)?.addEventListener(
    'click',
    () => {
      handleDownload().catch(() => {});
    },
    { signal }
  );

  // 衝突 - 強制上傳
  el(DOM.BTN_CONFLICT_FORCE_UPLOAD)?.addEventListener(
    'click',
    async () => {
      let confirmed = false;
      try {
        confirmed = await confirmDialog({
          title: UI_MESSAGES.CLOUD_SYNC.CONFIRM_FORCE_UPLOAD_TITLE,
          message: UI_MESSAGES.CLOUD_SYNC.CONFIRM_FORCE_UPLOAD,
          confirmLabel: UI_MESSAGES.CLOUD_SYNC.CONFIRM_FORCE_UPLOAD_OK,
          cancelLabel: UI_MESSAGES.CLOUD_SYNC.CONFIRM_FORCE_UPLOAD_CANCEL,
          danger: true,
        });
      } catch (error) {
        Logger.error('[CloudSync] Force upload confirmation failed', {
          error: getSafeError(error, 'drive_force_upload_confirm'),
        });
        showSyncStatus(
          `${UI_MESSAGES.CLOUD_SYNC.UPLOAD_FAILED_PREFIX}${getUserFriendlyErrorMessage(error, 'drive_force_upload_confirm')}`,
          'error'
        );
        return;
      }
      if (confirmed) {
        handleUpload(true).catch(() => {});
      }
    },
    { signal }
  );

  // Phase B: 頻率 selector 變更
  el(DOM.FREQUENCY_SELECT)?.addEventListener(
    'change',
    event => {
      const frequency = event.target.value;
      handleFrequencyChange(frequency).catch(error => {
        Logger.warn('[CloudSync] Schedule change handler failed', {
          error: getSafeError(error, 'drive_sync_schedule_change'),
        });
      });
    },
    { signal }
  );

  bindDriveHistoryControls(signal);
}

function bindDriveHistoryControls(signal) {
  el(DOM.HISTORY_REFRESH)?.addEventListener(
    'click',
    () => runHistoryOperation(loadDriveHistory).catch(() => {}),
    { signal }
  );
  el(DOM.HISTORY_RETENTION)?.addEventListener(
    'change',
    event => {
      const retentionLimit = Number(event.target.value);
      runHistoryOperation(async () => {
        try {
          const response = await updateDriveSnapshotHistoryRetention(retentionLimit);
          if (!response?.success) {
            throw new Error(response?.error ?? response?.errorCode ?? '歷史備份保留數量更新失敗');
          }
          showSyncStatus('歷史備份保留數量已更新。', 'success');
          await loadDriveHistory();
        } catch (error) {
          await loadDriveHistory();
          const retention = el(DOM.HISTORY_RETENTION);
          if (retention) {
            retention.value = lastLoadedHistoryRetention;
          }
          showSyncStatus(
            `保留數量更新失敗：${getUserFriendlyErrorMessage(error, 'drive_history_retention')}`,
            'error'
          );
        }
      }).catch(() => {});
    },
    { signal }
  );
  el(DOM.HISTORY_LIST)?.addEventListener(
    'click',
    event => {
      const button = event.target.closest('button[data-version-id]');
      if (button?.dataset.versionId) {
        runHistoryOperation(() => restoreDriveHistoryVersion(button.dataset.versionId)).catch(
          () => {}
        );
      }
    },
    { signal }
  );
}

/**
 * 處理頻率 selector 變更：送出儲存請求、顯示狀態訊息，
 * 並在完成後重新渲染卡片以確保 UI 與真實儲存狀態一致。
 *
 * @param {string} frequency
 * @returns {Promise<void>}
 */
async function handleFrequencyChange(frequency) {
  try {
    const response = await chrome.runtime.sendMessage({
      action: RUNTIME_ACTIONS.DRIVE_SYNC_SCHEDULE_UPDATED,
      frequency,
    });
    if (response?.success) {
      showSyncStatus(UI_MESSAGES.CLOUD_SYNC.FREQUENCY_SAVE_SUCCESS, 'success');
    } else {
      showSyncStatus(UI_MESSAGES.CLOUD_SYNC.FREQUENCY_SAVE_FAILED, 'error');
    }
  } catch {
    showSyncStatus(UI_MESSAGES.CLOUD_SYNC.FREQUENCY_SAVE_FAILED, 'error');
  } finally {
    try {
      await refreshCloudSyncCard();
    } catch (error) {
      Logger.warn('[CloudSync] Schedule refresh failed', {
        error: getSafeError(error, 'drive_sync_schedule_refresh'),
      });
    }
  }
}

/**
 * 初始化 Cloud Sync Controller
 *
 * @param {boolean} isLoggedIn - 是否已登入帳號
 * @param {{ transientAuthError?: boolean }} [options]
 */
export async function initCloudSyncController(isLoggedIn, options = {}) {
  const transientAuthError = options.transientAuthError === true;
  // 更新 card 顯示與否
  setCloudSyncCardVisibility(true);

  if (!isLoggedIn) {
    renderLoggedOutCloudSyncCard();
    return;
  }

  showLoading(UI_MESSAGES.CLOUD_SYNC.LOADING_STATUS_SYNC);

  try {
    await syncRemoteDriveConnectionSafely({ transientAuthError });
    installReturnSyncListeners();

    // 讀取 Drive metadata 並渲染
    const metadata = await getDriveSyncMetadata();
    renderCloudSyncCard(metadata, { transientAuthError });
    // 綁定按鈕事件（冪等，重複呼叫會先 abort 先前的 listener）
    bindCloudSyncButtons();
    if (metadata.connectionEmail) {
      runHistoryOperation(loadDriveHistory).catch(() => {});
    }
  } finally {
    hideLoading();
    if (transientAuthError) {
      _setActionButtonsDisabled(true);
    }
  }
}

/**
 * 刷新 Cloud Sync card（訊息更新後呼叫）
 *
 * @param {{ syncRemote?: boolean }} [options]
 */
export async function refreshCloudSyncCard(options = {}) {
  const transientAuthError = options.transientAuthError === true;
  if (options.syncRemote) {
    await syncRemoteDriveConnectionSafely({ transientAuthError });
  }
  const metadata = await getDriveSyncMetadata();
  renderCloudSyncCard(metadata, { transientAuthError });
  if (metadata.connectionEmail) {
    runHistoryOperation(loadDriveHistory).catch(() => {});
  }
}
