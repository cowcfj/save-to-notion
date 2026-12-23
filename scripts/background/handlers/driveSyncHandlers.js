/**
 * driveSyncHandlers.js — Background Drive Sync Handler
 *
 * 負責處理來自 options page 的手動同步指令：
 * - DRIVE_SYNC_MANUAL_UPLOAD：建立 snapshot 並上傳到 Drive
 * - DRIVE_SYNC_MANUAL_DOWNLOAD：從 Drive 下載並套用 snapshot
 *
 * 設計原則：
 * - upload 前 MUST NOT 修改本地 storage
 * - 收到 REMOTE_SNAPSHOT_NEWER（409 conflict）時，回傳 errorCode='REMOTE_SNAPSHOT_NEWER'，
 *   不自動重試 force=true
 * - 套用 download snapshot 後，廣播 DRIVE_SYNC_STATUS_UPDATED 給其他 UI
 *
 * @see docs/plans/2026-04-20-google-drive-sync-frontend-phase-a-manual-sync-plan.md §6 Step 4/5
 */

/* global chrome */

import { RUNTIME_ACTIONS } from '../../config/shared/runtimeActions.js';
import { DRIVE_SYNC_ERROR_CODES } from '../../config/extension/driveSyncErrorCodes.js';
import {
  uploadDriveSnapshot,
  downloadDriveSnapshot,
  getDriveSyncMetadata,
  ensureDriveSyncIdentity,
  updateDriveSyncRunMetadata,
  setDriveFrequency,
  clearDriveDirty,
  markDriveDirty,
} from '../../auth/driveClient.js';
import {
  buildUnifiedPageStateFromLocalStorage,
  buildDriveSnapshot,
  applyDriveSnapshotToLocalStorage,
} from '../../sync/driveSnapshot.js';
import { computeDriveSnapshotHash } from '../../sync/driveSnapshotHash.js';
import { setupDriveAlarm } from './driveAlarmScheduler.js';
import Logger from '../../utils/Logger.js';
import { validateInternalRequest } from '../../utils/securityUtils.js';

// =============================================================================
// 廣播工具
// =============================================================================

/**
 * 廣播 Drive Sync 狀態更新給其他 UI 頁面
 *
 * @param {string} action
 * @param {object} [extra]
 */
async function broadcastDriveSyncUpdate(action, extra = {}) {
  const payload = { action, ...extra };

  if (action === RUNTIME_ACTIONS.DRIVE_SYNC_STATUS_UPDATED) {
    try {
      const metadata = await getDriveSyncMetadata();
      payload.lastKnownRemoteUpdatedAt = metadata.lastKnownRemoteUpdatedAt ?? null;
      payload.lastSuccessfulUploadAt = metadata.lastSuccessfulUploadAt ?? null;
    } catch {
      payload.lastKnownRemoteUpdatedAt = null;
      payload.lastSuccessfulUploadAt = null;
    }
  }

  await chrome.runtime.sendMessage(payload).catch(() => {
    // 其他 UI 頁面可能未開啟，忽略錯誤
  });
}

// =============================================================================
// Handler：手動上傳
// =============================================================================

function hasValidRemoteUpdatedAt(remoteUpdatedAt) {
  return Boolean(remoteUpdatedAt && !Number.isNaN(Date.parse(remoteUpdatedAt)));
}

async function broadcastRemoteSnapshotNewerConflict(result) {
  const remoteUpdatedAt = result.remoteUpdatedAt;
  if (hasValidRemoteUpdatedAt(remoteUpdatedAt)) {
    await broadcastDriveSyncUpdate(RUNTIME_ACTIONS.DRIVE_SYNC_CONFLICT, {
      conflictType: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
      remoteUpdatedAt,
    });
    return;
  }

  Logger.warn('[DriveSyncHandler] REMOTE_SNAPSHOT_NEWER without valid remoteUpdatedAt', {
    action: RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD,
    result: 'failure',
    reason: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
    errorCode: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
    remoteUpdatedAt: result.remoteUpdatedAt,
  });
}

async function handleManualUploadFailure(result) {
  await updateDriveSyncRunMetadata({
    type: 'upload',
    success: false,
    errorCode: result.errorCode,
    remoteUpdatedAt: result.remoteUpdatedAt,
  });

  Logger.warn('[DriveSyncHandler] Upload failed', {
    action: RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD,
    result: 'failure',
    reason: result.errorCode,
    errorCode: result.errorCode,
    maxBytes: result.maxBytes,
  });

  if (result.errorCode === DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER) {
    await broadcastRemoteSnapshotNewerConflict(result);
  }

  await broadcastDriveSyncUpdate(RUNTIME_ACTIONS.DRIVE_SYNC_STATUS_UPDATED);

  return {
    success: false,
    errorCode: result.errorCode,
    error: result.message,
    remoteUpdatedAt: result.remoteUpdatedAt ?? null,
  };
}

/**
 * 處理 DRIVE_SYNC_MANUAL_UPLOAD
 *
 * @param {object} [request]
 * @param {boolean} [request.force=false] - 是否強制覆蓋（需使用者二次確認）
 * @returns {Promise<{ success: boolean; errorCode?: string; error?: string; remoteUpdatedAt?: string | null; updatedAt?: string | null }>}
 */
async function handleManualUpload(request) {
  const force = Boolean(request?.force);

  try {
    const metadata = await getDriveSyncMetadata();

    Logger.info('[DriveSyncHandler] Manual upload requested', { force });

    const installationId = await ensureDriveSyncIdentity();
    const { pages, urlAliases } = await buildUnifiedPageStateFromLocalStorage();

    const snapshot = await buildDriveSnapshot(pages, urlAliases, {
      installationId,
      profileId: metadata.profileId,
    });

    Logger.info('[DriveSyncHandler] Snapshot built', {
      pageCount: snapshot.metadata?.item_counts?.saved_states ?? 0,
      force,
    });

    const result = await uploadDriveSnapshot(snapshot, force, {
      lastKnownRemoteUpdatedAt: metadata.lastKnownRemoteUpdatedAt,
      sourceInstallationId: installationId,
      sourceProfileId: metadata.profileId,
      onUploadPrepared: sizes => Logger.info('[DriveSyncHandler] Upload body prepared', sizes),
    });

    if (!result.success) {
      return await handleManualUploadFailure(result);
    }

    await updateDriveSyncRunMetadata({
      type: 'upload',
      success: true,
      remoteUpdatedAt: result.updatedAt,
    });
    await clearDriveDirty({
      snapshotHash: computeDriveSnapshotHash(snapshot, result.updatedAt),
      frequency: metadata.frequency,
      expectedDirtyRevision: metadata.dirtyRevision,
    });

    Logger.success('[DriveSyncHandler] Upload succeeded', { updatedAt: result.updatedAt });
    await broadcastDriveSyncUpdate(RUNTIME_ACTIONS.DRIVE_SYNC_STATUS_UPDATED);

    return { success: true, updatedAt: result.updatedAt };
  } catch (error) {
    await updateDriveSyncRunMetadata({
      type: 'upload',
      success: false,
      errorCode: DRIVE_SYNC_ERROR_CODES.UPLOAD_FAILED,
    });
    Logger.error('[DriveSyncHandler] Upload exception', {
      action: 'drive_upload',
      result: 'failure',
      reason: error instanceof Error ? error.message : String(error),
      type: 'upload',
      errorCode: DRIVE_SYNC_ERROR_CODES.UPLOAD_FAILED,
    });
    await broadcastDriveSyncUpdate(RUNTIME_ACTIONS.DRIVE_SYNC_STATUS_UPDATED);

    return {
      success: false,
      errorCode: DRIVE_SYNC_ERROR_CODES.UPLOAD_FAILED,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

// =============================================================================
// Handler：手動下載
// =============================================================================

/**
 * 處理 DRIVE_SYNC_MANUAL_DOWNLOAD
 *
 * @returns {Promise<{ success: boolean; writtenKeys?: number; error?: string }>}
 */
async function handleManualDownload() {
  try {
    Logger.info('[DriveSyncHandler] Manual download requested');

    const remoteSnapshot = await downloadDriveSnapshot();
    const { writtenKeys, removedKeys } = await applyDriveSnapshotToLocalStorage(remoteSnapshot);

    await updateDriveSyncRunMetadata({
      type: 'download',
      success: true,
      remoteUpdatedAt: remoteSnapshot.metadata?.updated_at ?? null,
    });

    Logger.success('[DriveSyncHandler] Download & apply succeeded', {
      writtenCount: writtenKeys.length,
      removedCount: removedKeys.length,
    });
    await broadcastDriveSyncUpdate(RUNTIME_ACTIONS.DRIVE_SYNC_STATUS_UPDATED);

    return { success: true, writtenKeys: writtenKeys.length };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorCode =
      error?.code === DRIVE_SYNC_ERROR_CODES.NO_REMOTE_SNAPSHOT
        ? DRIVE_SYNC_ERROR_CODES.NO_REMOTE_SNAPSHOT
        : DRIVE_SYNC_ERROR_CODES.DOWNLOAD_FAILED;

    await updateDriveSyncRunMetadata({
      type: 'download',
      success: false,
      errorCode,
    });

    if (errorCode === DRIVE_SYNC_ERROR_CODES.NO_REMOTE_SNAPSHOT) {
      Logger.warn('[DriveSyncHandler] No remote snapshot found', { type: 'download' });
    } else {
      Logger.error('[DriveSyncHandler] Download exception', {
        action: 'drive_download',
        result: 'failure',
        reason: errorMessage,
        type: 'download',
        errorCode: DRIVE_SYNC_ERROR_CODES.DOWNLOAD_FAILED,
      });
    }
    await broadcastDriveSyncUpdate(RUNTIME_ACTIONS.DRIVE_SYNC_STATUS_UPDATED);

    return { success: false, errorCode, error: errorMessage };
  }
}

async function protectDirtyLocalState(metadata) {
  if ((metadata.dirtyRevision ?? 0) <= (metadata.lastUploadedRevision ?? 0)) {
    return { success: true };
  }
  const backup = await handleManualUpload({ force: false });
  if (backup.success) {
    return { success: true };
  }
  return {
    success: false,
    errorCode: backup.errorCode ?? DRIVE_SYNC_ERROR_CODES.RESTORE_REQUIRES_BACKUP,
    error: backup.message ?? backup.error ?? 'Local protection backup failed',
  };
}

async function applyRestoredHistorySnapshot(versionId) {
  const remoteSnapshot = await downloadDriveSnapshot(versionId);
  const apply = async () => {
    const currentMetadata = await getDriveSyncMetadata();
    if ((currentMetadata.dirtyRevision ?? 0) > (currentMetadata.lastUploadedRevision ?? 0)) {
      return {
        success: false,
        errorCode: DRIVE_SYNC_ERROR_CODES.RESTORE_REQUIRES_BACKUP,
        error: 'Local data changed after the protection backup completed',
      };
    }
    await markDriveDirty();
    const { writtenKeys, removedKeys } = await applyDriveSnapshotToLocalStorage(remoteSnapshot);
    await chrome.storage.local.set({ driveSyncNeedsManualReview: false });
    await broadcastDriveSyncUpdate(RUNTIME_ACTIONS.DRIVE_SYNC_STATUS_UPDATED);
    return {
      success: true,
      writtenKeys: writtenKeys.length,
      removedKeys: removedKeys.length,
      remainsDirty: true,
    };
  };
  return apply();
}

async function handleHistoryRestore(request = {}, sender) {
  const validationError = validateInternalRequest(sender);
  if (validationError) {
    return validationError;
  }

  const versionId = request.versionId;
  if (typeof versionId !== 'string' || versionId.trim() === '') {
    return { success: false, errorCode: DRIVE_SYNC_ERROR_CODES.DRIVE_HISTORY_VERSION_NOT_FOUND };
  }

  const restore = async () => {
    try {
      const initialMetadata = await getDriveSyncMetadata();
      const protection = await protectDirtyLocalState(initialMetadata);
      if (!protection.success) {
        return protection;
      }
      return await applyRestoredHistorySnapshot(versionId.trim());
    } catch (error) {
      return {
        success: false,
        errorCode: error?.code ?? DRIVE_SYNC_ERROR_CODES.DRIVE_HISTORY_UNAVAILABLE,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  };
  return restore();
}

// =============================================================================
// Handler：排程更新
// =============================================================================

/**
 * 處理 DRIVE_SYNC_SCHEDULE_UPDATED
 *
 * @param {{ frequency: 'off' | 'daily' | 'weekly' | 'monthly' }} request
 * @returns {Promise<{ success: boolean; error?: string }>}
 */
async function handleScheduleUpdated(request) {
  const frequency = request?.frequency;

  if (!['off', 'daily', 'weekly', 'monthly'].includes(frequency)) {
    Logger.warn('[DriveSyncHandler] 無效的 frequency', { frequency });
    return { success: false, error: `invalid frequency: ${frequency}` };
  }

  try {
    // 先嘗試設定 alarm（可能拋錯的 side-effect），成功後才寫入 storage，
    // 避免 storage 顯示新頻率但 alarm 未實際建立的不一致狀態。
    await setupDriveAlarm(frequency);
    await setDriveFrequency(frequency);
    Logger.info('[DriveSyncHandler] 排程已更新', { frequency });
    return { success: true };
  } catch (error) {
    Logger.error('[DriveSyncHandler] 排程更新失敗', {
      action: 'schedule_update',
      reason: error instanceof Error ? error.message : String(error),
    });
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

// =============================================================================
// Handler 工廠
// =============================================================================

/**
 * 建立 Drive Sync handlers map
 *
 * @param {{ driveWriteCoordinator?: { runExclusive: Function } }} options
 * @returns {Record<string, Function>}
 */
export function createDriveSyncHandlers({ driveWriteCoordinator: coordinator = null } = {}) {
  const runExclusive = operation =>
    coordinator ? coordinator.runExclusive(operation) : operation();

  return {
    [RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD]: request =>
      runExclusive(() => handleManualUpload(request)),
    [RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_DOWNLOAD]: () => runExclusive(() => handleManualDownload()),
    [RUNTIME_ACTIONS.DRIVE_SYNC_SCHEDULE_UPDATED]: handleScheduleUpdated,
    [RUNTIME_ACTIONS.DRIVE_SYNC_HISTORY_RESTORE]: (request, sender) =>
      runExclusive(() => handleHistoryRestore(request, sender)),
  };
}
