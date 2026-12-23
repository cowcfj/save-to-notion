/**
 * @vitest-environment jsdom
 */

import { vi } from 'vitest';

export const mockConfirmDialog = vi.fn(() => Promise.resolve(true));
export const mockListDriveSnapshotHistory = vi.fn().mockResolvedValue({
  items: [],
  retention_limit: 5,
  maintenance_pending: false,
});
export const mockUpdateDriveSnapshotHistoryRetention = vi.fn().mockResolvedValue({
  success: true,
  retention_limit: 5,
});

const DRIVE_SYNC_STORAGE_KEYS = {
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
  FREQUENCY: 'driveSyncFrequency',
  DIRTY_REVISION: 'driveSyncDirtyRevision',
  LAST_UPLOADED_REVISION: 'driveSyncLastUploadedRevision',
  LAST_SNAPSHOT_HASH: 'driveSyncLastSnapshotHash',
  NEXT_ELIGIBLE_AT: 'driveSyncNextEligibleAt',
  LAST_ALARM_FIRED_AT: 'driveSyncLastAlarmFiredAt',
  LAST_AUTO_SYNC_DECISION: 'driveSyncLastAutoSyncDecision',
  LAST_AUTO_SYNC_SKIP_REASON: 'driveSyncLastAutoSyncSkipReason',
  LAST_AUTO_SYNC_DECISION_AT: 'driveSyncLastAutoSyncDecisionAt',
  LAST_AUTO_SYNC_RESULT: 'driveSyncLastAutoSyncResult',
};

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

const ALL_DRIVE_SYNC_KEYS = Object.values(DRIVE_SYNC_STORAGE_KEYS);
const DRIVE_SYNC_CLEAR_KEYS = ALL_DRIVE_SYNC_KEYS.filter(
  key => key !== DRIVE_SYNC_STORAGE_KEYS.INSTALLATION_ID
);

const readDriveSyncMetadataFromStorage = async () => {
  const data = await chrome.storage.local.get(ALL_DRIVE_SYNC_KEYS);
  const metadata = {};
  for (const item of DRIVE_SYNC_METADATA_FIELDS) {
    const value = data[item.key];
    metadata[item.prop] = value !== undefined && value !== null ? value : item.defaultValue;
  }
  return metadata;
};

const setDriveConnectionInStorage = async (connection, options = {}) => {
  const patch = {
    [DRIVE_SYNC_STORAGE_KEYS.CONNECTION_EMAIL]: connection.email,
    [DRIVE_SYNC_STORAGE_KEYS.CONNECTED_AT]: connection.connectedAt,
  };
  if (options.resetConflicts !== false) {
    patch[DRIVE_SYNC_STORAGE_KEYS.NEEDS_MANUAL_REVIEW] = false;
  }
  await chrome.storage.local.set(patch);
};

const clearDriveSyncMetadataFromStorage = async () => {
  await chrome.storage.local.remove(DRIVE_SYNC_CLEAR_KEYS);
};

const setLastKnownRemoteUpdatedAtInStorage = async updatedAt => {
  await chrome.storage.local.set({
    [DRIVE_SYNC_STORAGE_KEYS.LAST_KNOWN_REMOTE_UPDATED_AT]: updatedAt,
  });
};

export const mockDriveClientModule = {
  DRIVE_SYNC_STORAGE_KEYS,
  DRIVE_SYNC_FREQUENCIES: ['off', 'daily', 'weekly', 'monthly'],
  ALL_DRIVE_SYNC_KEYS,
  startDriveOAuthFlow: vi.fn(),
  getDriveSyncMetadata: vi.fn(),
  ensureDriveSyncIdentity: vi.fn(),
  setDriveConnection: vi.fn(),
  clearDriveSyncMetadata: vi.fn(),
  updateDriveSyncRunMetadata: vi.fn(),
  clearDriveSyncConflict: vi.fn(),
  setLastKnownRemoteUpdatedAt: vi.fn(),
  fetchDriveConnectionStatus: vi.fn(),
  fetchDriveSnapshotStatus: vi.fn(),
  uploadDriveSnapshot: vi.fn(),
  downloadDriveSnapshot: vi.fn(),
  disconnectDrive: vi.fn(),
  setDriveFrequency: vi.fn(),
  markDriveDirty: vi.fn(),
  clearDriveDirty: vi.fn(),
  computeNextEligibleAt: vi.fn(),
  writeDriveAutoSyncTelemetry: vi.fn(),
};

vi.doMock('../../../pages/options/confirmDialog.js', () => ({
  confirmDialog: mockConfirmDialog,
}));

vi.doMock('../../../scripts/auth/driveClient.js', () => mockDriveClientModule);
vi.doMock('../../../scripts/auth/driveHistoryOptionsClient.js', () => ({
  listDriveSnapshotHistory: mockListDriveSnapshotHistory,
  updateDriveSnapshotHistoryRetention: mockUpdateDriveSnapshotHistoryRetention,
}));

export const getConfirmDialogMock = () => mockConfirmDialog;

export async function flushAsyncWork() {
  // Let Vitest flush queued Promise callbacks without advancing delayed status timers.
  await vi.advanceTimersByTimeAsync(0);
}

const getStorageString = (key, state) => (Object.hasOwn(state, key) ? { [key]: state[key] } : {});

const getStorageArray = (keys, state) => {
  const result = {};
  for (const key of keys) {
    if (Object.hasOwn(state, key)) {
      result[key] = state[key];
    }
  }
  return result;
};

const getStorageObject = (keysObj, state) => {
  const result = {};
  for (const [key, defaultVal] of Object.entries(keysObj)) {
    result[key] = Object.hasOwn(state, key) ? state[key] : defaultVal;
  }
  return result;
};

const getFromStorage = (keys, state) => {
  if (typeof keys === 'string') {
    return getStorageString(keys, state);
  }
  if (Array.isArray(keys)) {
    return getStorageArray(keys, state);
  }
  if (keys && typeof keys === 'object') {
    return getStorageObject(keys, state);
  }
  return { ...state };
};

export const DEFAULT_DISCONNECTED_CONNECTION = {
  connected: false,
  email: null,
  connectedAt: null,
};

export const DEFAULT_EMPTY_SNAPSHOT = {
  exists: false,
  updatedAt: null,
  size: null,
  sourceInstallationId: null,
  sourceProfileId: null,
};

export const REMOTE_CONNECTED_AT = '2026-04-20T00:00:00.000Z';
export const REMOTE_SNAPSHOT_UPDATED_AT = '2026-04-20T09:30:00Z';
export const LOCAL_INSTALLATION_ID = 'local-id-001';
export const REMOTE_INSTALLATION_ID = 'remote-id-999';

export const CROSS_INSTALL_SNAPSHOT = {
  exists: true,
  updatedAt: 'time',
  size: null,
  sourceInstallationId: REMOTE_INSTALLATION_ID,
  sourceProfileId: null,
};

function setupCloudSyncDom() {
  document.body.innerHTML = `
    <div id="cloud-sync-card">
      <div id="drive-state-logged-out"></div>
      <div id="drive-state-disconnected"></div>
      <div id="drive-state-connected"></div>
      <div id="drive-state-conflict">
        <p id="drive-conflict-remote-time"></p>
      </div>
      <div id="drive-error-banner">
        <div id="drive-error-code"></div>
        <div id="drive-error-time"></div>
      </div>
      <div id="drive-loading-overlay">
        <div id="drive-loading-text"></div>
      </div>
      <div id="drive-sync-status"></div>
      <div id="drive-connected-email"></div>
      <div id="drive-last-upload-text"></div>
      <p id="drive-source-warning" hidden></p>

      <select id="drive-frequency-select">
        <option value="off">Off</option>
        <option value="daily">Daily</option>
        <option value="weekly">Weekly</option>
        <option value="monthly">Every 30 days</option>
      </select>
      <p id="drive-auto-sync-schedule-help"></p>
      <output id="drive-auto-sync-status" aria-live="polite">
        <span id="drive-auto-sync-status-text"></span>
      </output>
      <p id="drive-auto-sync-last-check"></p>
      <section id="drive-history-section">
        <button id="drive-history-refresh" type="button"></button>
        <select id="drive-history-retention">
          <option value="3">3</option>
          <option value="5">5</option>
          <option value="7">7</option>
        </select>
        <p id="drive-history-status"></p>
        <ul id="drive-history-list"></ul>
      </section>

      <button id="drive-connect-button"></button>
      <button id="drive-login-prompt-button"></button>
      <button id="drive-upload-button"></button>
      <button id="drive-download-button"></button>
      <button id="drive-disconnect-button"></button>
      <button id="drive-conflict-download-button"></button>
      <button id="drive-conflict-force-upload-button"></button>
    </div>
  `;
}

function installChromeMock(sendMessage, storageState) {
  globalThis.chrome = {
    runtime: {
      sendMessage,
    },
    storage: {
      local: {
        get: vi.fn().mockImplementation(async keys => getFromStorage(keys, storageState)),
        set: vi.fn().mockImplementation(async patch => {
          Object.assign(storageState, patch);
        }),
        remove: vi.fn().mockImplementation(async keys => {
          const keyList = Array.isArray(keys) ? keys : [keys];
          for (const key of keyList) {
            delete storageState[key];
          }
        }),
      },
    },
  };
}

function setupConfirmDialogMock() {
  const confirmDialogMock = getConfirmDialogMock();
  if (typeof confirmDialogMock?.mockReset !== 'function') {
    return;
  }
  confirmDialogMock.mockReset();
  confirmDialogMock.mockResolvedValue(true);
  mockListDriveSnapshotHistory.mockReset().mockResolvedValue({
    items: [],
    retention_limit: 5,
    maintenance_pending: false,
  });
  mockUpdateDriveSnapshotHistoryRetention.mockReset().mockResolvedValue({
    success: true,
    retention_limit: 5,
  });
}

function spyOnDriveClientDefaults() {
  for (const mockFn of Object.values(mockDriveClientModule)) {
    if (typeof mockFn?.mockReset === 'function') {
      mockFn.mockReset();
    }
  }
  restoreDriveClientStorageDefaults();
  mockDriveClientModule.ensureDriveSyncIdentity.mockResolvedValue('local-install');
  mockDriveClientModule.startDriveOAuthFlow.mockResolvedValue();
  mockDriveClientModule.disconnectDrive.mockResolvedValue();
  mockDriveClientModule.fetchDriveConnectionStatus.mockResolvedValue({
    ...DEFAULT_DISCONNECTED_CONNECTION,
  });
  mockDriveClientModule.fetchDriveSnapshotStatus.mockResolvedValue({
    ...DEFAULT_EMPTY_SNAPSHOT,
  });
}

export function setupCloudSyncTestEnvironment(LoggerModule) {
  vi.useFakeTimers();
  setupCloudSyncDom();
  const mockSendMessage = vi.fn().mockResolvedValue({ success: true });
  installChromeMock(mockSendMessage, {});
  const loggerErrorSpy = vi.spyOn(LoggerModule, 'error').mockImplementation(() => {});
  const loggerWarnSpy = vi.spyOn(LoggerModule, 'warn').mockImplementation(() => {});
  setupConfirmDialogMock();
  spyOnDriveClientDefaults();
  return { mockSendMessage, loggerErrorSpy, loggerWarnSpy };
}

export function teardownCloudSyncTestEnvironment() {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete globalThis.chrome;
}

export function restoreDriveClientStorageDefaults() {
  mockDriveClientModule.getDriveSyncMetadata.mockImplementation(readDriveSyncMetadataFromStorage);
  mockDriveClientModule.setDriveConnection.mockImplementation(setDriveConnectionInStorage);
  mockDriveClientModule.clearDriveSyncMetadata.mockImplementation(
    clearDriveSyncMetadataFromStorage
  );
  mockDriveClientModule.setLastKnownRemoteUpdatedAt.mockImplementation(
    setLastKnownRemoteUpdatedAtInStorage
  );
}
