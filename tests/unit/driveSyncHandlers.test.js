/**
 * Drive Sync Background Handlers Tests
 */

import { vi } from 'vitest';
import { DriveWriteCoordinator } from '../../scripts/background/services/DriveWriteCoordinator.js';

const driveClientMockModule = {
  __esModule: true,
  uploadDriveSnapshot: vi.fn(),
  downloadDriveSnapshot: vi.fn(),
  getDriveSyncMetadata: vi.fn(),
  ensureDriveSyncIdentity: vi.fn(),
  updateDriveSyncRunMetadata: vi.fn(),
  setDriveFrequency: vi.fn(),
  clearDriveDirty: vi.fn(),
  markDriveDirty: vi.fn(),
};
const driveSnapshotMockModule = {
  __esModule: true,
  buildUnifiedPageStateFromLocalStorage: vi.fn(),
  buildDriveSnapshot: vi.fn(),
  applyDriveSnapshotToLocalStorage: vi.fn(),
};

const driveAlarmSchedulerMockModule = {
  __esModule: true,
  setupDriveAlarm: vi.fn(),
};

vi.doMock('../../scripts/auth/driveClient.js', () => driveClientMockModule);
vi.doMock('../../scripts/sync/driveSnapshot.js', () => driveSnapshotMockModule);
vi.doMock(
  '../../scripts/background/handlers/driveAlarmScheduler.js',
  () => driveAlarmSchedulerMockModule
);

let RUNTIME_ACTIONS;
let createDriveSyncHandlers;
let driveClient;
let driveSnapshot;
let driveAlarmScheduler;
let Logger;
let DRIVE_SYNC_ERROR_CODES;

beforeAll(async () => {
  ({ RUNTIME_ACTIONS } = await import('../../scripts/config/shared/runtimeActions.js'));
  ({ createDriveSyncHandlers } =
    await import('../../scripts/background/handlers/driveSyncHandlers.js'));
  driveClient = await import('../../scripts/auth/driveClient.js');
  driveSnapshot = await import('../../scripts/sync/driveSnapshot.js');
  driveAlarmScheduler = await import('../../scripts/background/handlers/driveAlarmScheduler.js');
  ({ default: Logger } = await import('../../scripts/utils/Logger.js'));
  ({ DRIVE_SYNC_ERROR_CODES } =
    await import('../../scripts/config/extension/driveSyncErrorCodes.js'));
});

describe('Drive Sync Handlers', () => {
  let handlers;
  let driveWriteCoordinator;
  let validSender;
  let mockSendMessage;

  beforeEach(() => {
    vi.clearAllMocks();

    mockSendMessage = vi.fn().mockResolvedValue({});
    globalThis.chrome = {
      runtime: {
        id: 'extension-id',
        sendMessage: mockSendMessage,
      },
      storage: {
        local: {
          set: vi.fn().mockResolvedValue(undefined),
        },
      },
    };
    globalThis.Logger = {
      debug: vi.fn(),
      start: vi.fn(),
      ready: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      success: vi.fn(),
    };

    driveClient.uploadDriveSnapshot.mockResolvedValue({ success: true, updatedAt: 'x' });
    driveClient.downloadDriveSnapshot.mockResolvedValue({
      metadata: { updated_at: 'y' },
      payload: { highlights: [], saved_states: [] },
    });
    driveClient.getDriveSyncMetadata.mockResolvedValue({
      installationId: 'installation-123',
      profileId: 'profile-123',
      frequency: 'daily',
      dirtyRevision: 7,
      lastKnownRemoteUpdatedAt: '2026-04-20T00:00:00.000Z',
      lastSuccessfulUploadAt: null,
    });
    driveClient.updateDriveSyncRunMetadata.mockResolvedValue();
    driveClient.clearDriveDirty.mockResolvedValue();
    driveClient.setDriveFrequency.mockResolvedValue();
    driveClient.ensureDriveSyncIdentity.mockResolvedValue('installation-123');
    driveClient.markDriveDirty.mockResolvedValue();
    driveAlarmScheduler.setupDriveAlarm.mockResolvedValue();
    vi.spyOn(Logger, 'warn').mockImplementation(() => {});
    vi.spyOn(Logger, 'error').mockImplementation(() => {});

    driveSnapshot.buildUnifiedPageStateFromLocalStorage.mockResolvedValue({
      pages: new Map(),
      urlAliases: new Map(),
    });
    driveSnapshot.buildDriveSnapshot.mockResolvedValue({
      metadata: {
        updated_at: 'x',
        item_counts: { highlights: 0, saved_states: 0 },
      },
      payload: { highlights: [], saved_states: [], url_aliases: {} },
    });
    driveSnapshot.applyDriveSnapshotToLocalStorage.mockResolvedValue({
      writtenKeys: ['a', 'b'],
      removedKeys: ['c'],
    });

    driveWriteCoordinator = new DriveWriteCoordinator();
    validSender = { id: 'extension-id' };
    handlers = createDriveSyncHandlers({ driveWriteCoordinator });
  });

  function expectDriveSyncStatusUpdateBroadcast() {
    expect(mockSendMessage).toHaveBeenCalledWith({
      action: RUNTIME_ACTIONS.DRIVE_SYNC_STATUS_UPDATED,
      lastKnownRemoteUpdatedAt: '2026-04-20T00:00:00.000Z',
      lastSuccessfulUploadAt: null,
    });
  }

  afterEach(() => {
    vi.restoreAllMocks();
    delete globalThis.chrome;
    delete globalThis.Logger;
  });

  describe('handleManualUpload', () => {
    it('should upload successfully and broadcast', async () => {
      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD]({ force: false });

      expect(driveSnapshot.buildUnifiedPageStateFromLocalStorage).toHaveBeenCalled();
      expect(driveSnapshot.buildDriveSnapshot).toHaveBeenCalled();
      expect(driveClient.uploadDriveSnapshot).toHaveBeenCalledWith(
        {
          metadata: {
            updated_at: 'x',
            item_counts: { highlights: 0, saved_states: 0 },
          },
          payload: { highlights: [], saved_states: [], url_aliases: {} },
        },
        false,
        {
          lastKnownRemoteUpdatedAt: '2026-04-20T00:00:00.000Z',
          sourceInstallationId: 'installation-123',
          sourceProfileId: 'profile-123',
          onUploadPrepared: expect.any(Function),
        }
      );

      expect(driveClient.updateDriveSyncRunMetadata).toHaveBeenCalledWith({
        type: 'upload',
        success: true,
        remoteUpdatedAt: 'x',
      });
      expect(driveClient.clearDriveDirty).toHaveBeenCalledWith({
        snapshotHash: expect.any(String),
        frequency: 'daily',
        expectedDirtyRevision: 7,
      });

      expect(mockSendMessage).toHaveBeenCalledWith({
        action: RUNTIME_ACTIONS.DRIVE_SYNC_STATUS_UPDATED,
        lastKnownRemoteUpdatedAt: '2026-04-20T00:00:00.000Z',
        lastSuccessfulUploadAt: null,
      });

      expect(result.success).toBe(true);
    });

    it('metadata 缺 installation id 時仍會先建立穩定 identity 再上傳', async () => {
      driveClient.getDriveSyncMetadata.mockResolvedValue({
        installationId: null,
        profileId: 'profile-123',
        frequency: 'daily',
        dirtyRevision: 7,
        lastKnownRemoteUpdatedAt: '2026-04-20T00:00:00.000Z',
        lastSuccessfulUploadAt: null,
      });
      driveClient.ensureDriveSyncIdentity.mockResolvedValue('generated-installation-999');

      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD]({ force: false });

      expect(driveClient.ensureDriveSyncIdentity).toHaveBeenCalledTimes(1);
      expect(driveSnapshot.buildDriveSnapshot).toHaveBeenCalledWith(
        expect.any(Map),
        expect.any(Map),
        {
          installationId: 'generated-installation-999',
          profileId: 'profile-123',
        }
      );
      expect(driveClient.uploadDriveSnapshot).toHaveBeenCalledWith(
        expect.any(Object),
        false,
        expect.objectContaining({
          sourceInstallationId: 'generated-installation-999',
          sourceProfileId: 'profile-123',
        })
      );
      expect(result.success).toBe(true);
    });

    it('should handle conflict gracefully', async () => {
      driveClient.uploadDriveSnapshot.mockResolvedValue({
        success: false,
        errorCode: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
        message: 'Remote snapshot is newer',
        remoteUpdatedAt: '2026-04-21T01:02:03.000Z',
      });

      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD]({});

      expect(driveClient.updateDriveSyncRunMetadata).toHaveBeenCalledWith({
        type: 'upload',
        success: false,
        errorCode: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
        remoteUpdatedAt: '2026-04-21T01:02:03.000Z',
      });

      expect(mockSendMessage).toHaveBeenCalledWith({
        action: RUNTIME_ACTIONS.DRIVE_SYNC_STATUS_UPDATED,
        lastKnownRemoteUpdatedAt: '2026-04-20T00:00:00.000Z',
        lastSuccessfulUploadAt: null,
      });
      expect(mockSendMessage).toHaveBeenCalledWith({
        action: RUNTIME_ACTIONS.DRIVE_SYNC_CONFLICT,
        conflictType: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
        remoteUpdatedAt: '2026-04-21T01:02:03.000Z',
      });

      // CONFLICT 必須在 STATUS_UPDATED 之前送出，避免 UI 先收到通用狀態更新再被迫重繪為 conflict 視圖
      const conflictCallIndex = mockSendMessage.mock.calls.findIndex(
        ([payload]) => payload?.action === RUNTIME_ACTIONS.DRIVE_SYNC_CONFLICT
      );
      const statusUpdatedCallIndex = mockSendMessage.mock.calls.findIndex(
        ([payload]) => payload?.action === RUNTIME_ACTIONS.DRIVE_SYNC_STATUS_UPDATED
      );
      expect(conflictCallIndex).toBeGreaterThan(-1);
      expect(statusUpdatedCallIndex).toBeGreaterThan(-1);
      expect(conflictCallIndex).toBeLessThan(statusUpdatedCallIndex);

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe(DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER);
      expect(result.remoteUpdatedAt).toBe('2026-04-21T01:02:03.000Z');
      expect(Logger.warn).toHaveBeenCalledWith(
        '[DriveSyncHandler] Upload failed',
        expect.objectContaining({
          action: RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD,
          result: 'failure',
          reason: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
          errorCode: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
        })
      );
    });

    it('logs upload sizes and preserves the size error without clearing dirty state', async () => {
      const infoSpy = vi.spyOn(Logger, 'info').mockImplementation(() => {});
      driveClient.uploadDriveSnapshot.mockImplementation(async (_snapshot, _force, options) => {
        options.onUploadPrepared({ rawBytes: 7_500_000, compressedBytes: 5_500_000 });
        return {
          success: false,
          errorCode: 'SNAPSHOT_TOO_LARGE',
          message: 'SNAPSHOT_TOO_LARGE',
          maxBytes: 5_242_880,
        };
      });

      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD]({});

      expect(infoSpy).toHaveBeenCalledWith('[DriveSyncHandler] Upload body prepared', {
        rawBytes: 7_500_000,
        compressedBytes: 5_500_000,
      });
      expect(Logger.warn).toHaveBeenCalledWith(
        '[DriveSyncHandler] Upload failed',
        expect.objectContaining({ errorCode: 'SNAPSHOT_TOO_LARGE', maxBytes: 5_242_880 })
      );
      expect(result).toMatchObject({ success: false, errorCode: 'SNAPSHOT_TOO_LARGE' });
      expect(driveClient.updateDriveSyncRunMetadata).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'upload', success: false, errorCode: 'SNAPSHOT_TOO_LARGE' })
      );
      expect(driveClient.clearDriveDirty).not.toHaveBeenCalled();
      expectDriveSyncStatusUpdateBroadcast();
    });

    it('should ignore conflict broadcast if remoteUpdatedAt is invalid', async () => {
      driveClient.uploadDriveSnapshot.mockResolvedValue({
        success: false,
        errorCode: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
        remoteUpdatedAt: 'Invalid Date',
      });

      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD]({});

      expect(mockSendMessage).not.toHaveBeenCalledWith(
        expect.objectContaining({ action: RUNTIME_ACTIONS.DRIVE_SYNC_CONFLICT })
      );
      expect(Logger.warn).toHaveBeenCalledWith(
        '[DriveSyncHandler] REMOTE_SNAPSHOT_NEWER without valid remoteUpdatedAt',
        {
          action: RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD,
          result: 'failure',
          reason: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
          errorCode: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
          remoteUpdatedAt: 'Invalid Date',
        }
      );
      expect(result.success).toBe(false);
    });

    it('should catch errors thrown while handling failed manual upload', async () => {
      driveClient.uploadDriveSnapshot.mockResolvedValue({
        success: false,
        errorCode: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
        message: 'Remote snapshot is newer',
        remoteUpdatedAt: '2026-04-21T01:02:03.000Z',
      });
      driveClient.updateDriveSyncRunMetadata
        .mockRejectedValueOnce(new Error('metadata write failed'))
        .mockResolvedValueOnce();

      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD]({});

      expect(result).toEqual({
        success: false,
        errorCode: DRIVE_SYNC_ERROR_CODES.UPLOAD_FAILED,
        error: 'metadata write failed',
      });
      expectDriveSyncStatusUpdateBroadcast();
    });

    it('should swallow errors when broadcastDriveSyncUpdate fails nicely', async () => {
      driveClient.getDriveSyncMetadata
        .mockResolvedValueOnce({ installationId: '1', profileId: '2' })
        .mockRejectedValue(new Error('metadata error'));

      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD]({});
      expect(result.success).toBe(true);
    });
  });

  describe('handleManualDownload', () => {
    it('should download and apply successfully', async () => {
      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_DOWNLOAD]({});

      expect(driveClient.downloadDriveSnapshot).toHaveBeenCalled();
      expect(driveSnapshot.applyDriveSnapshotToLocalStorage).toHaveBeenCalledWith({
        metadata: { updated_at: 'y' },
        payload: { highlights: [], saved_states: [] },
      });

      expect(driveClient.updateDriveSyncRunMetadata).toHaveBeenCalledWith({
        type: 'download',
        success: true,
        remoteUpdatedAt: 'y',
      });
      expect(mockSendMessage).toHaveBeenCalledWith({
        action: RUNTIME_ACTIONS.DRIVE_SYNC_STATUS_UPDATED,
        lastKnownRemoteUpdatedAt: '2026-04-20T00:00:00.000Z',
        lastSuccessfulUploadAt: null,
      });

      expect(result.success).toBe(true);
      expect(result.writtenKeys).toBe(2); // Since mock returns ['a', 'b']
    });

    it('should catch download errors and broadcast', async () => {
      const snapshotError = new Error('NO_REMOTE_SNAPSHOT');
      snapshotError.code = DRIVE_SYNC_ERROR_CODES.NO_REMOTE_SNAPSHOT;
      driveClient.downloadDriveSnapshot.mockRejectedValue(snapshotError);

      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_DOWNLOAD]({});

      expect(driveClient.updateDriveSyncRunMetadata).toHaveBeenCalledWith({
        type: 'download',
        success: false,
        errorCode: DRIVE_SYNC_ERROR_CODES.NO_REMOTE_SNAPSHOT,
      });
      expect(mockSendMessage).toHaveBeenCalledWith({
        action: RUNTIME_ACTIONS.DRIVE_SYNC_STATUS_UPDATED,
        lastKnownRemoteUpdatedAt: '2026-04-20T00:00:00.000Z',
        lastSuccessfulUploadAt: null,
      });

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe(DRIVE_SYNC_ERROR_CODES.NO_REMOTE_SNAPSHOT);
      expect(result.error).toBe('NO_REMOTE_SNAPSHOT');
    });
  });

  describe('manual sync failure metadata', () => {
    it.each([
      {
        title: 'snapshot build throws',
        getAction: () => RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_UPLOAD,
        arrangeFailure: () => {
          driveSnapshot.buildUnifiedPageStateFromLocalStorage.mockRejectedValue(
            new Error('build failed')
          );
        },
        metadataType: 'upload',
        getErrorCode: () => DRIVE_SYNC_ERROR_CODES.UPLOAD_FAILED,
        getExpectedResult: () => ({
          success: false,
          errorCode: DRIVE_SYNC_ERROR_CODES.UPLOAD_FAILED,
          error: 'build failed',
        }),
      },
      {
        title: 'apply throws',
        getAction: () => RUNTIME_ACTIONS.DRIVE_SYNC_MANUAL_DOWNLOAD,
        arrangeFailure: () => {
          driveSnapshot.applyDriveSnapshotToLocalStorage.mockRejectedValue(
            new Error('apply failed')
          );
        },
        metadataType: 'download',
        getErrorCode: () => DRIVE_SYNC_ERROR_CODES.DOWNLOAD_FAILED,
        getExpectedResult: () => ({
          success: false,
          errorCode: DRIVE_SYNC_ERROR_CODES.DOWNLOAD_FAILED,
          error: 'apply failed',
        }),
      },
    ])('persists failed $metadataType metadata and broadcasts when $title', async config => {
      config.arrangeFailure();

      const result = await handlers[config.getAction()]({});
      const errorCode = config.getErrorCode();

      expect(driveClient.updateDriveSyncRunMetadata).toHaveBeenCalledWith({
        type: config.metadataType,
        success: false,
        errorCode,
      });
      expectDriveSyncStatusUpdateBroadcast();
      expect(result).toEqual(config.getExpectedResult());
    });
  });

  describe('handler map boundaries', () => {
    it('should not expose DRIVE_SYNC_CONFLICT as a background request handler', () => {
      expect(handlers[RUNTIME_ACTIONS.DRIVE_SYNC_CONFLICT]).toBeUndefined();
    });
  });

  describe('snapshot history restore', () => {
    it('backs up dirty local state before applying the selected revision and keeps dirty', async () => {
      driveClient.getDriveSyncMetadata.mockResolvedValue({
        installationId: 'installation-123',
        profileId: 'profile-123',
        dirtyRevision: 8,
        lastUploadedRevision: 7,
      });
      driveClient.getDriveSyncMetadata
        .mockResolvedValueOnce({
          installationId: 'installation-123',
          profileId: 'profile-123',
          dirtyRevision: 8,
          lastUploadedRevision: 7,
        })
        .mockResolvedValueOnce({
          installationId: 'installation-123',
          profileId: 'profile-123',
          dirtyRevision: 8,
          lastUploadedRevision: 7,
        })
        .mockResolvedValueOnce({
          installationId: 'installation-123',
          profileId: 'profile-123',
          dirtyRevision: 8,
          lastUploadedRevision: 8,
        })
        .mockResolvedValueOnce({
          installationId: 'installation-123',
          profileId: 'profile-123',
          dirtyRevision: 8,
          lastUploadedRevision: 8,
        });

      const restoreHandler = handlers[RUNTIME_ACTIONS.DRIVE_SYNC_HISTORY_RESTORE];
      const result = await restoreHandler({ versionId: 'revision-1' }, validSender);

      expect(result).toMatchObject({ success: true, remainsDirty: true });
      expect(driveClient.uploadDriveSnapshot).toHaveBeenCalled();
      expect(driveClient.downloadDriveSnapshot).toHaveBeenCalledWith('revision-1');
      expect(driveSnapshot.applyDriveSnapshotToLocalStorage).toHaveBeenCalled();
      expect(driveClient.markDriveDirty).toHaveBeenCalledTimes(1);
      expect(chrome.storage.local.set).toHaveBeenCalledWith({
        driveSyncNeedsManualReview: false,
      });
      expect(driveSnapshot.applyDriveSnapshotToLocalStorage).toHaveBeenCalledAfter(
        driveClient.markDriveDirty
      );
      expect(chrome.storage.local.set).toHaveBeenCalledWith({
        driveSyncNeedsManualReview: false,
      });
    });

    it('does not download or apply a revision when the dirty protection backup fails', async () => {
      driveClient.getDriveSyncMetadata.mockResolvedValue({
        dirtyRevision: 8,
        lastUploadedRevision: 7,
      });
      driveClient.uploadDriveSnapshot.mockResolvedValue({
        success: false,
        errorCode: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
        error: 'remote newer',
      });

      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_HISTORY_RESTORE](
        {
          versionId: 'revision-1',
        },
        validSender
      );

      expect(result).toMatchObject({
        success: false,
        errorCode: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
      });
      expect(driveClient.downloadDriveSnapshot).not.toHaveBeenCalledWith('revision-1');
      expect(driveSnapshot.applyDriveSnapshotToLocalStorage).not.toHaveBeenCalled();
      expect(driveClient.markDriveDirty).not.toHaveBeenCalled();
    });

    it('rejects non-extension-page senders and invalid version ids', async () => {
      const restoreHandler = handlers[RUNTIME_ACTIONS.DRIVE_SYNC_HISTORY_RESTORE];
      const rejected = await restoreHandler(
        { versionId: 'revision-1' },
        { id: 'other-extension', tab: { id: 1 }, url: 'https://example.com/' }
      );
      const invalidVersion = await restoreHandler({ versionId: '  ' }, validSender);

      expect(rejected.success).toBe(false);
      expect(invalidVersion.errorCode).toBe(DRIVE_SYNC_ERROR_CODES.DRIVE_HISTORY_VERSION_NOT_FOUND);
      expect(driveClient.getDriveSyncMetadata).not.toHaveBeenCalled();
    });

    it('does not apply the snapshot when dirty marking fails', async () => {
      driveClient.getDriveSyncMetadata.mockResolvedValue({
        dirtyRevision: 0,
        lastUploadedRevision: 0,
      });
      driveClient.downloadDriveSnapshot.mockResolvedValue({ payload: {} });
      driveClient.markDriveDirty.mockRejectedValue(new Error('storage unavailable'));

      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_HISTORY_RESTORE](
        { versionId: 'revision-1' },
        validSender
      );

      expect(result.success).toBe(false);
      expect(driveSnapshot.applyDriveSnapshotToLocalStorage).not.toHaveBeenCalled();
    });

    it('serializes local writes until history download and restore finish', async () => {
      let finishDownload;
      driveClient.getDriveSyncMetadata.mockResolvedValue({
        dirtyRevision: 0,
        lastUploadedRevision: 0,
      });
      driveClient.downloadDriveSnapshot.mockReturnValue(
        new Promise(resolve => {
          finishDownload = resolve;
        })
      );

      const restore = handlers[RUNTIME_ACTIONS.DRIVE_SYNC_HISTORY_RESTORE](
        { versionId: 'revision-1' },
        validSender
      );
      await Promise.resolve();
      let writeFinished = false;
      const write = driveWriteCoordinator.runExclusive(async () => {
        driveWriteCoordinator.noteWrite();
        writeFinished = true;
        return 'write';
      });
      await Promise.resolve();
      expect(writeFinished).toBe(false);

      finishDownload({ payload: {} });
      await expect(restore).resolves.toMatchObject({ success: true, remainsDirty: true });
      await expect(write).resolves.toBe('write');
      expect(driveSnapshot.applyDriveSnapshotToLocalStorage).toHaveBeenCalledTimes(1);
      expect(writeFinished).toBe(true);
    });
  });

  describe('handleScheduleUpdated', () => {
    it('should handle valid frequency and schedule alarm', async () => {
      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_SCHEDULE_UPDATED]({
        frequency: 'daily',
      });
      expect(driveClient.setDriveFrequency).toHaveBeenCalledWith('daily');
      expect(driveAlarmScheduler.setupDriveAlarm).toHaveBeenCalledWith('daily');
      expect(result.success).toBe(true);
    });

    it('should fail cleanly on invalid frequency', async () => {
      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_SCHEDULE_UPDATED]({
        frequency: 'hourly',
      });
      expect(driveClient.setDriveFrequency).not.toHaveBeenCalled();
      expect(result.success).toBe(false);
      expect(result.error).toMatch(/invalid frequency/);
    });

    it('should catch exceptions thrown during setup', async () => {
      driveClient.setDriveFrequency.mockRejectedValue(new Error('storage locked'));
      const result = await handlers[RUNTIME_ACTIONS.DRIVE_SYNC_SCHEDULE_UPDATED]({
        frequency: 'monthly',
      });
      expect(result.success).toBe(false);
      expect(result.error).toBe('storage locked');
    });
  });
});
