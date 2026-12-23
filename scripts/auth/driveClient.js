/**
 * Drive Auth & Sync Helper
 *
 * 封裝所有 Google Drive Sync Phase A 所需的功能：
 * 1. Drive OAuth flow 啟動（redirect to backend /drive/start）
 * 2. Drive connection metadata 的 chrome.storage.local 讀寫
 * 3. Drive API 呼叫（connection / snapshot status / upload / download / disconnect）
 *
 * ⚠️ 設計原則（不可違反）：
 * - 本模組 MUST NOT 修改任何 Notion OAuth / account session keys。
 * - 所有 storage key 皆以 driveSync 前綴命名，與其他 keys 完整隔離。
 * - upload 前不修改本地 storage；download 套用由 driveSnapshot.js 負責。
 * - REMOTE_SNAPSHOT_NEWER 衝突時 MUST NOT 自動 force=true。
 *
 * Storage keys（與 .agents/.shared/knowledge/storage_schema.json 一致）：
 *   driveSyncConnectionEmail          — 連線帳號 email（PII，勿寫 log）
 *   driveSyncConnectedAt              — 授權完成時間（ISO 8601）
 *   driveSyncLastKnownRemoteUpdatedAt — 後端 snapshot updatedAt
 *   driveSyncLastSuccessfulUploadAt   — 上次上傳成功時間
 *   driveSyncLastSuccessfulDownloadAt — 上次下載成功時間
 *   driveSyncLastErrorCode            — 上次失敗錯誤代碼
 *   driveSyncLastErrorAt              — 上次失敗時間
 *   driveSyncLastRunAt                — 上次執行時間
 *   driveSyncLastRunType              — 上次執行類型
 *   driveSyncNeedsManualReview        — 是否有待人工處理的衝突
 *   driveSyncInstallationId           — extension 安裝唯一 ID
 *   driveSyncProfileId                — 後端 Drive profile ID
 *   driveSyncDirtyRevision            — 單調遞增 dirty 修訂號（Phase B race condition fix）
 *
 * @see docs/plans/2026-04-20-google-drive-sync-frontend-phase-a-manual-sync-plan.md
 * @see .agents/.shared/knowledge/storage_schema.json §driveSync
 */

/* global chrome */

import { BUILD_ENV } from '../config/env/index.js';
import { ACCOUNT_API } from '../config/extension/accountApi.js';
import { DRIVE_SYNC_ERROR_CODES } from '../config/extension/driveSyncErrorCodes.js';
import { BACKGROUND_MESSAGES } from '../config/messages/backgroundMessages.js';
import { buildAccountAuthHeaders } from './accountSession.js';
import Logger from '../utils/Logger.js';

// =============================================================================
// Storage key 常量
// =============================================================================

export const DRIVE_SYNC_STORAGE_KEYS = /** @type {const} */ ({
  CONNECTION_EMAIL: 'driveSyncConnectionEmail',
  CONNECTED_AT: 'driveSyncConnectedAt',
  LAST_KNOWN_REMOTE_UPDATED_AT: 'driveSyncLastKnownRemoteUpdatedAt',
  LAST_SUCCESSFUL_UPLOAD_AT: 'driveSyncLastSuccessfulUploadAt',
  LAST_SUCCESSFUL_DOWNLOAD_AT: 'driveSyncLastSuccessfulDownloadAt',
  LAST_ERROR_CODE: 'driveSyncLastErrorCode',
  LAST_ERROR_AT: 'driveSyncLastErrorAt',
  LAST_RUN_AT: 'driveSyncLastRunAt',
  LAST_RUN_TYPE: 'driveSyncLastRunType',
  NEEDS_MANUAL_REVIEW: 'driveSyncNeedsManualReview',
  INSTALLATION_ID: 'driveSyncInstallationId',
  PROFILE_ID: 'driveSyncProfileId',
  // Phase B
  FREQUENCY: 'driveSyncFrequency',
  DIRTY_REVISION: 'driveSyncDirtyRevision',
  LAST_UPLOADED_REVISION: 'driveSyncLastUploadedRevision',
  LAST_SNAPSHOT_HASH: 'driveSyncLastSnapshotHash',
  NEXT_ELIGIBLE_AT: 'driveSyncNextEligibleAt',
  // Phase B Telemetry（可觀測性）
  LAST_ALARM_FIRED_AT: 'driveSyncLastAlarmFiredAt',
  LAST_AUTO_SYNC_DECISION: 'driveSyncLastAutoSyncDecision',
  LAST_AUTO_SYNC_SKIP_REASON: 'driveSyncLastAutoSyncSkipReason',
  LAST_AUTO_SYNC_DECISION_AT: 'driveSyncLastAutoSyncDecisionAt',
  LAST_AUTO_SYNC_RESULT: 'driveSyncLastAutoSyncResult',
});

/** Phase A + B 所有 driveSync keys */
const ALL_DRIVE_SYNC_KEYS = Object.values(DRIVE_SYNC_STORAGE_KEYS);
const DRIVE_SYNC_CLEAR_KEYS = ALL_DRIVE_SYNC_KEYS.filter(
  key => key !== DRIVE_SYNC_STORAGE_KEYS.INSTALLATION_ID
);

// =============================================================================
// 型別定義
// =============================================================================

/**
 * @typedef {object} DriveConnection
 * @property {string} email - 連線帳號 email（PII）
 * @property {string | null} connectedAt - ISO 8601 timestamp；伺服器未提供時為 null
 */

/**
 * @typedef {object} DriveConnectionStatus
 * @property {boolean} connected - 是否已連線
 * @property {string | null} email - 連線帳號 email，未連線時為 null
 * @property {string | null} connectedAt - 授權時間，未連線時為 null
 */

/**
 * @typedef {object} DriveSnapshotStatus
 * @property {boolean} exists - 遠端是否有 snapshot
 * @property {string | null} updatedAt - 遠端 snapshot 最後更新時間（ISO 8601）
 * @property {number | null} size - snapshot 大小（bytes，若後端提供）
 * @property {string | null} sourceInstallationId - 寫入此 snapshot 的安裝 ID
 * @property {string | null} sourceProfileId - 寫入此 snapshot 的 profile ID
 */

/**
 * @typedef {object} DriveSyncMetadata
 * @property {string | null} connectionEmail - 連線帳號 email
 * @property {string | null} connectedAt - 授權完成時間
 * @property {string | null} lastKnownRemoteUpdatedAt - 後端 snapshot updatedAt
 * @property {string | null} lastSuccessfulUploadAt - 上次上傳成功時間
 * @property {string | null} lastSuccessfulDownloadAt - 上次下載成功時間
 * @property {string | null} lastErrorCode - 上次失敗錯誤代碼
 * @property {string | null} lastErrorAt - 上次失敗時間
 * @property {string | null} lastRunAt - 上次執行時間
 * @property {string | null} lastRunType - 上次執行類型
 * @property {boolean} needsManualReview - 是否有待人工處理的衝突
 * @property {string | null} installationId - extension 安裝唯一 ID
 * @property {string | null} profileId - 後端 Drive profile ID
 * @property {'off' | 'daily' | 'weekly' | 'monthly'} frequency - 自動同步頻率（Phase B）
 * @property {number} dirtyRevision - 單調遞增 dirty 修訂號；markDriveDirty 每次呼叫 +1（Phase B）
 * @property {number} lastUploadedRevision - 上次成功上傳時捕獲的 dirtyRevision；判斷是否有未同步變更的依據（Phase B race condition fix）
 * @property {string | null} lastSnapshotHash - 上次成功上傳的 snapshot 內容哈希（Phase B）
 * @property {string | null} nextEligibleAt - 下次允許自動上傳的最早時間 ISO 8601（Phase B）
 * @property {string | null} lastAlarmFiredAt - 最近 alarm scheduledTime
 * @property {'run' | 'skip' | null} lastAutoSyncDecision - 最近自動檢查決策
 * @property {string | null} lastAutoSyncSkipReason - 最近自動檢查略過原因
 * @property {string | null} lastAutoSyncDecisionAt - 最近自動檢查決策時間
 * @property {'pending' | 'success' | 'failure' | 'skipped' | null} lastAutoSyncResult - 最近自動備份結果
 */

// =============================================================================
// Drive OAuth Flow
// =============================================================================

/**
 * 啟動 Google Drive OAuth 授權流程。
 * 先以 Bearer token 呼叫受保護的 /v1/account/drive/start-url，
 * 再以後端回傳的 authorizationUrl 開新分頁。
 *
 * ⚠️ 此函數 MUST 在 options.js 的 click handler 中呼叫（非 background）。
 * connect 完成後，options 頁會在重新獲焦或收到 runtime 訊息時重新同步 Drive connection state。
 *
 * @returns {Promise<void>}
 */
export async function startDriveOAuthFlow() {
  const headers = await requireAccountAuthHeaders();
  const url = `${BUILD_ENV.OAUTH_SERVER_URL}${ACCOUNT_API.DRIVE_START_URL}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: { ...headers },
  });

  if (!res.ok) {
    throw new Error(`GET /account/drive/start-url failed: ${res.status}`);
  }

  const json = await res.json().catch(() => ({}));
  const authorizationUrl =
    typeof json.authorizationUrl === 'string' ? json.authorizationUrl.trim() : '';

  if (!authorizationUrl) {
    throw new Error('GET /account/drive/start-url failed: authorizationUrl missing');
  }

  await chrome.tabs.create({ url: authorizationUrl });
}

// =============================================================================
// Drive Storage Metadata 讀寫
// =============================================================================

/**
 * Drive Sync Metadata 欄位對應定義表
 * 集中定義 storage key、回傳屬性名與其預設值，藉此降低 getDriveSyncMetadata 內的 ?? 複雜度
 */
const DRIVE_SYNC_METADATA_FIELDS = [
  { key: DRIVE_SYNC_STORAGE_KEYS.CONNECTION_EMAIL, prop: 'connectionEmail', defaultValue: null },
  { key: DRIVE_SYNC_STORAGE_KEYS.CONNECTED_AT, prop: 'connectedAt', defaultValue: null },
  {
    key: DRIVE_SYNC_STORAGE_KEYS.LAST_KNOWN_REMOTE_UPDATED_AT,
    prop: 'lastKnownRemoteUpdatedAt',
    defaultValue: null,
  },
  {
    key: DRIVE_SYNC_STORAGE_KEYS.LAST_SUCCESSFUL_UPLOAD_AT,
    prop: 'lastSuccessfulUploadAt',
    defaultValue: null,
  },
  {
    key: DRIVE_SYNC_STORAGE_KEYS.LAST_SUCCESSFUL_DOWNLOAD_AT,
    prop: 'lastSuccessfulDownloadAt',
    defaultValue: null,
  },
  { key: DRIVE_SYNC_STORAGE_KEYS.LAST_ERROR_CODE, prop: 'lastErrorCode', defaultValue: null },
  { key: DRIVE_SYNC_STORAGE_KEYS.LAST_ERROR_AT, prop: 'lastErrorAt', defaultValue: null },
  { key: DRIVE_SYNC_STORAGE_KEYS.LAST_RUN_AT, prop: 'lastRunAt', defaultValue: null },
  { key: DRIVE_SYNC_STORAGE_KEYS.LAST_RUN_TYPE, prop: 'lastRunType', defaultValue: null },
  {
    key: DRIVE_SYNC_STORAGE_KEYS.NEEDS_MANUAL_REVIEW,
    prop: 'needsManualReview',
    defaultValue: false,
  },
  { key: DRIVE_SYNC_STORAGE_KEYS.INSTALLATION_ID, prop: 'installationId', defaultValue: null },
  { key: DRIVE_SYNC_STORAGE_KEYS.PROFILE_ID, prop: 'profileId', defaultValue: null },
  { key: DRIVE_SYNC_STORAGE_KEYS.FREQUENCY, prop: 'frequency', defaultValue: 'off' },
  { key: DRIVE_SYNC_STORAGE_KEYS.DIRTY_REVISION, prop: 'dirtyRevision', defaultValue: 0 },
  {
    key: DRIVE_SYNC_STORAGE_KEYS.LAST_UPLOADED_REVISION,
    prop: 'lastUploadedRevision',
    defaultValue: 0,
  },
  { key: DRIVE_SYNC_STORAGE_KEYS.LAST_SNAPSHOT_HASH, prop: 'lastSnapshotHash', defaultValue: null },
  { key: DRIVE_SYNC_STORAGE_KEYS.NEXT_ELIGIBLE_AT, prop: 'nextEligibleAt', defaultValue: null },
  {
    key: DRIVE_SYNC_STORAGE_KEYS.LAST_ALARM_FIRED_AT,
    prop: 'lastAlarmFiredAt',
    defaultValue: null,
  },
  {
    key: DRIVE_SYNC_STORAGE_KEYS.LAST_AUTO_SYNC_DECISION,
    prop: 'lastAutoSyncDecision',
    defaultValue: null,
  },
  {
    key: DRIVE_SYNC_STORAGE_KEYS.LAST_AUTO_SYNC_SKIP_REASON,
    prop: 'lastAutoSyncSkipReason',
    defaultValue: null,
  },
  {
    key: DRIVE_SYNC_STORAGE_KEYS.LAST_AUTO_SYNC_DECISION_AT,
    prop: 'lastAutoSyncDecisionAt',
    defaultValue: null,
  },
  {
    key: DRIVE_SYNC_STORAGE_KEYS.LAST_AUTO_SYNC_RESULT,
    prop: 'lastAutoSyncResult',
    defaultValue: null,
  },
];

/**
 * 讀取所有 Drive Sync metadata。
 *
 * @returns {Promise<DriveSyncMetadata>}
 */
export async function getDriveSyncMetadata() {
  const data = await chrome.storage.local.get(ALL_DRIVE_SYNC_KEYS);
  const metadata = {};
  for (const item of DRIVE_SYNC_METADATA_FIELDS) {
    const value = data[item.key];
    metadata[item.prop] = value !== undefined && value !== null ? value : item.defaultValue;
  }
  return /** @type {any} */ (metadata);
}

function generateDriveSyncInstallationId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  const uuidVersionClearMask = 0x0f;
  const uuidVariantClearMask = 0x3f;
  const bytes = new Uint8Array(16);
  if (!globalThis.crypto || typeof globalThis.crypto.getRandomValues !== 'function') {
    throw new Error('crypto.getRandomValues is unavailable');
  }
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & uuidVersionClearMask) | 0x40;
  bytes[8] = (bytes[8] & uuidVariantClearMask) | 0x80;

  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * 確保此 extension 安裝有穩定 Drive Sync identity。
 *
 * @returns {Promise<string>}
 */
export async function ensureDriveSyncIdentity() {
  const data = await chrome.storage.local.get(DRIVE_SYNC_STORAGE_KEYS.INSTALLATION_ID);
  const existing = data[DRIVE_SYNC_STORAGE_KEYS.INSTALLATION_ID];
  if (typeof existing === 'string' && existing.trim().length > 0) {
    return existing;
  }

  const installationId = generateDriveSyncInstallationId();
  await chrome.storage.local.set({
    [DRIVE_SYNC_STORAGE_KEYS.INSTALLATION_ID]: installationId,
  });
  return installationId;
}

/**
 * 寫入 Drive 連線成功的 metadata。
 * 由 DriveCloudSyncController.syncRemoteDriveConnection() 呼叫。
 *
 * @param {DriveConnection} connection
 * @param {{ resetConflicts?: boolean }} [options]
 * @returns {Promise<void>}
 */
export async function setDriveConnection(connection, options = {}) {
  const patch = {
    [DRIVE_SYNC_STORAGE_KEYS.CONNECTION_EMAIL]: connection.email,
    [DRIVE_SYNC_STORAGE_KEYS.CONNECTED_AT]: connection.connectedAt,
  };

  if (options.resetConflicts !== false) {
    patch[DRIVE_SYNC_STORAGE_KEYS.NEEDS_MANUAL_REVIEW] = false;
  }

  await chrome.storage.local.set(patch);
}

/**
 * 清除 Drive connection / sync metadata。
 * disconnect 時呼叫；不影響 account / Notion OAuth keys，也保留 extension 安裝 identity。
 *
 * @returns {Promise<void>}
 */
export async function clearDriveSyncMetadata() {
  await chrome.storage.local.remove(DRIVE_SYNC_CLEAR_KEYS);
}

/**
 * 處理成功同步時的 metadata patch 欄位更新。
 *
 * @param {Record<string, any>} patch
 * @param {any} result
 * @param {string} now
 */
function applySuccessfulDriveSyncRunMetadata(patch, result, now) {
  patch[DRIVE_SYNC_STORAGE_KEYS.LAST_ERROR_CODE] = null;
  patch[DRIVE_SYNC_STORAGE_KEYS.LAST_ERROR_AT] = null;
  patch[DRIVE_SYNC_STORAGE_KEYS.NEEDS_MANUAL_REVIEW] = false;
  if (result.type === 'upload') {
    patch[DRIVE_SYNC_STORAGE_KEYS.LAST_SUCCESSFUL_UPLOAD_AT] = now;
  } else if (result.type === 'download') {
    patch[DRIVE_SYNC_STORAGE_KEYS.LAST_SUCCESSFUL_DOWNLOAD_AT] = now;
  }
  if (result.remoteUpdatedAt !== undefined) {
    patch[DRIVE_SYNC_STORAGE_KEYS.LAST_KNOWN_REMOTE_UPDATED_AT] = result.remoteUpdatedAt;
  }
}

/**
 * 處理失敗同步時的 metadata patch 欄位更新。
 *
 * @param {Record<string, any>} patch
 * @param {any} result
 * @param {string} now
 */
function applyFailedDriveSyncRunMetadata(patch, result, now) {
  patch[DRIVE_SYNC_STORAGE_KEYS.LAST_ERROR_CODE] =
    result.errorCode ?? DRIVE_SYNC_ERROR_CODES.UNKNOWN;
  patch[DRIVE_SYNC_STORAGE_KEYS.LAST_ERROR_AT] = now;
  if (result.errorCode === DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER) {
    patch[DRIVE_SYNC_STORAGE_KEYS.NEEDS_MANUAL_REVIEW] = true;
  }
  if (result.remoteUpdatedAt !== undefined) {
    patch[DRIVE_SYNC_STORAGE_KEYS.LAST_KNOWN_REMOTE_UPDATED_AT] = result.remoteUpdatedAt;
  }
}

/**
 * 更新 Drive Sync 執行結果 metadata（成功 / 失敗均呼叫）。
 *
 * @param {{ type: 'upload' | 'download' | 'status_check'; success: boolean; remoteUpdatedAt?: string | null; errorCode?: string | null }} result
 * @returns {Promise<void>}
 */
export async function updateDriveSyncRunMetadata(result) {
  const now = new Date().toISOString();
  const patch = {
    [DRIVE_SYNC_STORAGE_KEYS.LAST_RUN_AT]: now,
    [DRIVE_SYNC_STORAGE_KEYS.LAST_RUN_TYPE]: result.type,
  };

  if (result.success) {
    applySuccessfulDriveSyncRunMetadata(patch, result, now);
  } else {
    applyFailedDriveSyncRunMetadata(patch, result, now);
  }

  await chrome.storage.local.set(patch);
}

/**
 * 清除衝突待審標記。
 * 使用者主動決策（強制覆蓋或放棄）後呼叫。
 *
 * @returns {Promise<void>}
 */
export async function clearDriveSyncConflict() {
  await chrome.storage.local.set({
    [DRIVE_SYNC_STORAGE_KEYS.NEEDS_MANUAL_REVIEW]: false,
    [DRIVE_SYNC_STORAGE_KEYS.LAST_ERROR_CODE]: null,
    [DRIVE_SYNC_STORAGE_KEYS.LAST_ERROR_AT]: null,
  });
}

/**
 * 單獨更新「後端已知 snapshot updatedAt」，不修改 conflict / error / run 欄位。
 * 用於 reconnect 後的 UI 同步，避免誤清 needsManualReview。
 *
 * @param {string | null} updatedAt
 * @returns {Promise<void>}
 */
export async function setLastKnownRemoteUpdatedAt(updatedAt) {
  await chrome.storage.local.set({
    [DRIVE_SYNC_STORAGE_KEYS.LAST_KNOWN_REMOTE_UPDATED_AT]: updatedAt,
  });
}

// =============================================================================
// Drive API 呼叫
// =============================================================================

/**
 * 在 backend API 改名遷移期間，依 priority 從 JSON response 取出第一個非 nullish 的欄位。
 *
 * 用途：後端正將部分欄位從 snake_case 過渡到 camelCase（例如
 * `remote_updated_at` → `remoteUpdatedAt`），過渡期 extension 必須同時相容
 * 兩種命名。集中於 helper 後，未來新增/移除欄位只需修改一處；遷移完成後 grep
 * `coalesce(` 即可定位所有待清理的 callsite。
 *
 * 使用範例：`coalesce(json, 'remote_updated_at', 'remoteUpdatedAt', 'updatedAt')`
 *
 * @template T
 * @param {Record<string, T>} source - 原始 JSON 物件
 * @param {...string} keys - 由舊到新（或由 snake_case 到 camelCase）的欄位優先順序
 * @returns {T | null} 第一個非 nullish 的值；全部缺席時回傳 null
 */
function coalesce(source, ...keys) {
  if (source == null) {
    return null;
  }
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null) {
      return value;
    }
  }
  return null;
}

/**
 * 取得 account auth headers；若無 Bearer token，直接提示使用者重新登入。
 *
 * @returns {Promise<{ Authorization: string }>}
 * @throws {Error}
 */
export async function requireAccountAuthHeaders() {
  const headers = await buildAccountAuthHeaders();
  if (typeof headers.Authorization !== 'string' || headers.Authorization.trim() === '') {
    throw new Error(BACKGROUND_MESSAGES.DRIVE_SYNC.TRANSIENT_AUTH_ERROR);
  }
  return headers;
}

/**
 * 查詢 Drive 連線狀態。
 * 若 session token 無效，headers 會是空物件，後端應回傳 401。
 *
 * @returns {Promise<DriveConnectionStatus>}
 * @throws {Error} 網路錯誤或非 2xx / 404 回應
 */
export async function fetchDriveConnectionStatus() {
  const headers = await requireAccountAuthHeaders();
  const url = `${BUILD_ENV.OAUTH_SERVER_URL}${ACCOUNT_API.DRIVE_CONNECTION}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: { ...headers, 'Content-Type': 'application/json' },
  });

  if (res.status === 404) {
    // 尚未連線
    return { connected: false, email: null, connectedAt: null };
  }

  if (!res.ok) {
    throw new Error(`GET /drive/connection failed: ${res.status}`);
  }

  const json = await res.json();
  return {
    connected: true,
    email: coalesce(json, 'provider_account_email', 'providerAccountEmail', 'email'),
    connectedAt: coalesce(json, 'connected_at', 'connectedAt'),
  };
}

/**
 * 查詢遠端 snapshot metadata（不下載內容）。
 *
 * @returns {Promise<DriveSnapshotStatus>}
 * @throws {Error} 網路錯誤或非 2xx / 404 回應
 */
export async function fetchDriveSnapshotStatus() {
  const headers = await requireAccountAuthHeaders();
  const url = `${BUILD_ENV.OAUTH_SERVER_URL}${ACCOUNT_API.DRIVE_SNAPSHOT_STATUS}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: { ...headers, 'Content-Type': 'application/json' },
  });

  if (res.status === 404) {
    // 尚未有 snapshot
    return {
      exists: false,
      updatedAt: null,
      size: null,
      sourceInstallationId: null,
      sourceProfileId: null,
    };
  }

  if (!res.ok) {
    throw new Error(`GET /drive/snapshot/status failed: ${res.status}`);
  }

  const json = await res.json();
  // 集中解析 timestamp 與 hasSnapshot，避免 fallback chain 散落兩處。
  const updatedAt = coalesce(json, 'remote_updated_at', 'remoteUpdatedAt', 'updatedAt');
  const hasSnapshot = json.has_snapshot === true || json.hasSnapshot === true || Boolean(updatedAt);

  return {
    exists: hasSnapshot,
    updatedAt,
    size: json.size ?? null,
    sourceInstallationId: coalesce(json, 'source_installation_id', 'sourceInstallationId'),
    sourceProfileId: coalesce(json, 'source_profile_id', 'sourceProfileId'),
  };
}

/**
 * 建立上傳 Drive Snapshot 的 Request Body。
 *
 * @param {object} snapshotPayload
 * @param {boolean} force
 * @param {any} options
 * @returns {string} JSON 字串
 */
function buildUploadRequestBody(snapshotPayload, force, options) {
  return JSON.stringify({
    snapshot: snapshotPayload,
    force,
    last_known_remote_updated_at: options.lastKnownRemoteUpdatedAt ?? null,
    source_installation_id: options.sourceInstallationId ?? null,
    source_profile_id: options.sourceProfileId ?? null,
  });
}

/**
 * 準備 fetch body 與對應的傳輸編碼，計算完整請求的 UTF-8 大小。
 *
 * @param {string} jsonBody
 * @returns {Promise<object>} 傳輸內容、編碼與大小
 */
async function prepareUploadRequestBody(jsonBody) {
  const rawBody = new Blob([jsonBody]);
  const rawBytes = rawBody.size;
  if (typeof globalThis.CompressionStream !== 'function') {
    return { body: jsonBody, encodingHeaders: {}, sizes: { rawBytes, compressedBytes: null } };
  }

  const compressed = rawBody.stream().pipeThrough(new CompressionStream('gzip'));
  const body = await new Response(compressed).arrayBuffer();
  return {
    body,
    encodingHeaders: { 'Content-Encoding': 'gzip' },
    sizes: { rawBytes, compressedBytes: body.byteLength },
  };
}

/**
 * 413 可能由後端或上游代理回傳，僅採用已知回應格式中的數字上限。
 *
 * @param {Response} response
 * @returns {Promise<{ success: false; errorCode: string; message: string; maxBytes: number | null }>}
 */
async function handleUploadSizeError(response) {
  const errorCode = DRIVE_SYNC_ERROR_CODES.SNAPSHOT_TOO_LARGE;
  const json = await response.json().catch(() => null);
  const limit = json?.error_code === errorCode ? json.max_bytes : null;
  return {
    success: false,
    errorCode,
    message: errorCode,
    maxBytes: Number.isSafeInteger(limit) && limit > 0 ? limit : null,
  };
}

/**
 * 處理 409 衝突回應，記錄非預期的錯誤碼並回傳衝突結構。
 *
 * @param {any} json
 * @returns {{ success: false; errorCode: string; message: string; remoteUpdatedAt: string | null }}
 */
function handleUploadConflictResponse(json) {
  const code = json.code;
  if (code && code !== DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER) {
    Logger.warn('[DriveClient] Unexpected 409 conflict code from server', {
      code,
      responseBody: json,
    });
  }
  return {
    success: false,
    errorCode: code ?? DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
    message: json.message ?? 'Remote snapshot is newer',
    remoteUpdatedAt: coalesce(json, 'remote_updated_at', 'updatedAt'),
  };
}

/**
 * 解析成功上傳後的 JSON 回應。
 *
 * @param {any} json
 * @returns {{ success: true; updatedAt: string | null }}
 */
function parseUploadSuccessResponse(json) {
  const metadata = json.metadata;
  const updatedAt = metadata ? (metadata.updated_at ?? null) : (json.updatedAt ?? null);
  return {
    success: true,
    updatedAt,
  };
}

/**
 * 上傳 snapshot 到 Drive。
 *
 * @param {object} snapshotPayload - buildDriveSnapshot() 的輸出
 * @param {boolean} [force=false] - 強制覆蓋（需使用者二次確認後才傳 true）
 * @param {{ lastKnownRemoteUpdatedAt?: string | null; sourceInstallationId?: string | null; sourceProfileId?: string | null; onUploadPrepared?: (sizes: { rawBytes: number; compressedBytes: number | null }) => void }} [options]
 * @returns {Promise<{ success: true; updatedAt: string | null } | { success: false; errorCode: string; message: string; remoteUpdatedAt?: string | null; maxBytes?: number | null }>}
 */
export async function uploadDriveSnapshot(snapshotPayload, force = false, options = {}) {
  const authHeaders = await requireAccountAuthHeaders();
  const url = `${BUILD_ENV.OAUTH_SERVER_URL}${ACCOUNT_API.DRIVE_SNAPSHOT}`;
  const jsonBody = buildUploadRequestBody(snapshotPayload, force, options);
  const { body, encodingHeaders, sizes } = await prepareUploadRequestBody(jsonBody);
  options.onUploadPrepared?.(sizes);

  const res = await fetch(url, {
    method: 'PUT',
    headers: { ...authHeaders, 'Content-Type': 'application/json', ...encodingHeaders },
    body,
  });

  if (res.status === 409) {
    const json = await res.json().catch(() => ({}));
    return handleUploadConflictResponse(json);
  }

  if (res.status === 413) {
    return handleUploadSizeError(res);
  }

  if (!res.ok) {
    throw new Error(`PUT /drive/snapshot failed: ${res.status}`);
  }

  const json = await res.json().catch(() => ({}));
  return parseUploadSuccessResponse(json);
}

/**
 * 下載遠端完整 snapshot。
 *
 * @returns {Promise<object>} 遠端 snapshot 原始內容（由 driveSnapshot.js 解析套用）
 * @throws {Error} 網路錯誤、404（無 snapshot）、或非 2xx 回應
 * @param {string | null} [versionId] 指定歷史版本時使用的 opaque version id
 */
export async function downloadDriveSnapshot(versionId = null) {
  const headers = await requireAccountAuthHeaders();
  const path = versionId
    ? `${ACCOUNT_API.DRIVE_SNAPSHOTS}/${encodeURIComponent(versionId)}`
    : ACCOUNT_API.DRIVE_SNAPSHOT;
  const url = `${BUILD_ENV.OAUTH_SERVER_URL}${path}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: { ...headers, 'Content-Type': 'application/json' },
  });

  if (res.status === 404) {
    const errorCode = versionId
      ? DRIVE_SYNC_ERROR_CODES.DRIVE_HISTORY_VERSION_NOT_FOUND
      : DRIVE_SYNC_ERROR_CODES.NO_REMOTE_SNAPSHOT;
    const err = new Error(errorCode);
    err.code = errorCode;
    throw err;
  }

  if (!res.ok) {
    throw new Error(`GET ${path} failed: ${res.status}`);
  }

  return res.json();
}

/**
 * 中斷 Drive 連線。
 * 後端刪除連線授權；本地 metadata 由呼叫方另行清除。
 *
 * @returns {Promise<void>}
 * @throws {Error} 網路錯誤或非 2xx 回應
 */
export async function disconnectDrive() {
  const headers = await requireAccountAuthHeaders();
  const url = `${BUILD_ENV.OAUTH_SERVER_URL}${ACCOUNT_API.DRIVE_CONNECTION}`;

  const res = await fetch(url, {
    method: 'DELETE',
    headers: { ...headers, 'Content-Type': 'application/json' },
  });

  if (!res.ok) {
    throw new Error(`DELETE /drive/connection failed: ${res.status}`);
  }
}

// =============================================================================
// Phase B: 自動同步 metadata helpers
// =============================================================================

/** 合法的同步頻率值 */
export const DRIVE_SYNC_FREQUENCIES = /** @type {const} */ (['off', 'daily', 'weekly', 'monthly']);

/**
 * 更新自動同步頻率設定，並同步更新 nextEligibleAt。
 *
 * 不在白名單內的 frequency 會被 normalize 成 `'off'` 並記錄警告，
 * 避免未知值流入 chrome.alarms 與 computeNextEligibleAt。
 *
 * @param {'off' | 'daily' | 'weekly' | 'monthly'} frequency
 * @returns {Promise<void>}
 */
export async function setDriveFrequency(frequency) {
  const validFrequency = DRIVE_SYNC_FREQUENCIES.includes(frequency) ? frequency : 'off';
  if (validFrequency !== frequency) {
    // 防禦性 fallback：caller 應該在上層（driveSyncHandlers）先驗證，
    // 此處再驗一次是為了避免任何繞過 handler 的直接呼叫寫壞 storage。
    Logger.warn('[driveClient] setDriveFrequency received invalid frequency, fallback to off', {
      frequency,
    });
  }
  const nextEligibleAt = validFrequency === 'off' ? null : computeNextEligibleAt(validFrequency);
  await chrome.storage.local.set({
    [DRIVE_SYNC_STORAGE_KEYS.FREQUENCY]: validFrequency,
    [DRIVE_SYNC_STORAGE_KEYS.NEXT_ELIGIBLE_AT]: nextEligibleAt,
  });
}

/**
 * 標記本地資料已變更：將 dirty 修訂號遞增（monotonic counter）。
 *
 * 實作為 read-then-write，在 JS async/await 語意下可能被其他 markDriveDirty
 * 並行呼叫交錯，導致「增量遺失」（本該 +N 只 +N-1）。這是**刻意接受的**：
 * 下游 dirty 判斷使用 `dirtyRevision > lastUploadedRevision`，
 * 只要 revision 至少遞增 1，就足以讓 clearDriveDirty 之後的比較偵測到未同步變更。
 * 精確計數不是 contract 的一部分。
 *
 * 與 clearDriveDirty 之間**不會互相覆蓋**：此函式只寫 DIRTY_REVISION，
 * clearDriveDirty 只寫 LAST_UPLOADED_REVISION，兩者在 storage 是不同 key。
 *
 * @returns {Promise<void>}
 */
export async function markDriveDirty() {
  const data = await chrome.storage.local.get(DRIVE_SYNC_STORAGE_KEYS.DIRTY_REVISION);
  const currentRevision = data[DRIVE_SYNC_STORAGE_KEYS.DIRTY_REVISION] ?? 0;
  await chrome.storage.local.set({
    [DRIVE_SYNC_STORAGE_KEYS.DIRTY_REVISION]: currentRevision + 1,
  });
}

/**
 * 紀錄本次上傳成功時的 dirtyRevision，並更新 snapshot hash 與下次允許時間。
 *
 * 將 `LAST_UPLOADED_REVISION` 寫為上傳開始時捕獲的 `expectedDirtyRevision`。
 * 若上傳期間有 markDriveDirty() 觸發，`DIRTY_REVISION` 已 > `expectedDirtyRevision`，
 * 下次 shouldRunAutoSync 比較時仍會判斷為 dirty → 重新觸發上傳。
 *
 * 與 markDriveDirty 並發時：兩者寫不同 storage key，無論交錯順序，
 * 最終 `DIRTY_REVISION > LAST_UPLOADED_REVISION` 的判斷都會收斂到正確結果。
 *
 * @param {{ snapshotHash?: string | null; frequency: 'off' | 'daily' | 'weekly' | 'monthly'; expectedDirtyRevision?: number; nextEligibleBaseAt?: string }} options
 * @returns {Promise<void>}
 */
export async function clearDriveDirty(options) {
  let nextEligibleAt = null;
  if (options.frequency !== 'off') {
    nextEligibleAt = computeNextEligibleAt(options.frequency, options.nextEligibleBaseAt);
  }

  const patch = {
    [DRIVE_SYNC_STORAGE_KEYS.LAST_SNAPSHOT_HASH]: options.snapshotHash ?? null,
    [DRIVE_SYNC_STORAGE_KEYS.NEXT_ELIGIBLE_AT]: nextEligibleAt,
  };

  if (options.expectedDirtyRevision !== undefined) {
    patch[DRIVE_SYNC_STORAGE_KEYS.LAST_UPLOADED_REVISION] = options.expectedDirtyRevision;
  }

  await chrome.storage.local.set(patch);
}

/**
 * 計算下次允許自動上傳的最早時間（基於頻率）。
 *
 * @param {'daily' | 'weekly' | 'monthly'} frequency
 * @param {string} [baseAt]
 * @returns {string} ISO 8601 timestamp
 */
export function computeNextEligibleAt(frequency, baseAt) {
  const now = baseAt ? new Date(baseAt) : new Date();
  if (!Number.isFinite(now.getTime())) {
    throw new TypeError('computeNextEligibleAt received an invalid baseAt timestamp');
  }
  if (baseAt) {
    let periodInDays = 30;
    if (frequency === 'daily') {
      periodInDays = 1;
    } else if (frequency === 'weekly') {
      periodInDays = 7;
    }
    return new Date(now.getTime() + periodInDays * 24 * 60 * 60 * 1000).toISOString();
  }
  if (frequency === 'daily') {
    now.setDate(now.getDate() + 1);
  } else if (frequency === 'weekly') {
    now.setDate(now.getDate() + 7);
  } else {
    // monthly
    now.setDate(now.getDate() + 30);
  }
  return now.toISOString();
}

/**
 * 記錄一次 Auto Sync 觸發決策 telemetry。
 *
 * 無論 alarm 是否觸發實際上傳，每次 runAutoUpload() 執行時都應呼叫此函數，
 * 讓 UI 與 QA 可明確區分「alarm 觸發但被略過」與「alarm 根本沒觸發」。
 *
 * @param {{
 *   decision: 'run' | 'skip';
 *   skipReason?: string;
 *   decisionAt?: string;
 *   alarmFiredAt?: string;
 *   result?: 'pending' | 'success' | 'failure' | 'skipped';
 * }} options
 * @returns {Promise<void>}
 */
export async function writeDriveAutoSyncTelemetry(options) {
  const now = options.decisionAt ?? new Date().toISOString();
  const patch = {
    [DRIVE_SYNC_STORAGE_KEYS.LAST_AUTO_SYNC_DECISION]: options.decision,
    [DRIVE_SYNC_STORAGE_KEYS.LAST_AUTO_SYNC_DECISION_AT]: now,
  };

  if (options.decision === 'skip') {
    patch[DRIVE_SYNC_STORAGE_KEYS.LAST_AUTO_SYNC_SKIP_REASON] = options.skipReason ?? null;
  } else {
    // decision=run 時清除殘留的 skipReason
    patch[DRIVE_SYNC_STORAGE_KEYS.LAST_AUTO_SYNC_SKIP_REASON] = null;
  }

  if (options.alarmFiredAt !== undefined) {
    patch[DRIVE_SYNC_STORAGE_KEYS.LAST_ALARM_FIRED_AT] = options.alarmFiredAt;
  }
  if (options.result !== undefined) {
    patch[DRIVE_SYNC_STORAGE_KEYS.LAST_AUTO_SYNC_RESULT] = options.result;
  } else if (options.decision === 'skip') {
    patch[DRIVE_SYNC_STORAGE_KEYS.LAST_AUTO_SYNC_RESULT] = 'skipped';
  } else {
    patch[DRIVE_SYNC_STORAGE_KEYS.LAST_AUTO_SYNC_RESULT] = 'pending';
  }

  await chrome.storage.local.set(patch);
}

// =============================================================================
// 內部常量匯出（供測試使用）
// =============================================================================

export { ALL_DRIVE_SYNC_KEYS };
