/**
 * @vitest-environment node
 */

import { vi } from 'vitest';

import { gunzipSync } from 'node:zlib';

const envMockModule = {
  __esModule: true,
  BUILD_ENV: {
    OAUTH_SERVER_URL: 'https://test-server.example.com',
  },
};

const accountSessionMockModule = {
  __esModule: true,
  buildAccountAuthHeaders: vi.fn(),
};

vi.doMock('../../scripts/config/env/index.js', () => envMockModule);
vi.doMock('../../scripts/auth/accountSession.js', () => accountSessionMockModule);

let ALL_DRIVE_SYNC_KEYS;
let startDriveOAuthFlow;
let getDriveSyncMetadata;
let ensureDriveSyncIdentity;
let setDriveConnection;
let clearDriveSyncMetadata;
let updateDriveSyncRunMetadata;
let clearDriveSyncConflict;
let fetchDriveConnectionStatus;
let fetchDriveSnapshotStatus;
let uploadDriveSnapshot;
let downloadDriveSnapshot;
let listDriveSnapshotHistory;
let updateDriveSnapshotHistoryRetention;
let disconnectDrive;
let setLastKnownRemoteUpdatedAt;
let accountSession;
let DRIVE_SYNC_ERROR_CODES;
let BACKGROUND_MESSAGES;
let Logger;

beforeAll(async () => {
  ({
    ALL_DRIVE_SYNC_KEYS,
    startDriveOAuthFlow,
    getDriveSyncMetadata,
    ensureDriveSyncIdentity,
    setDriveConnection,
    clearDriveSyncMetadata,
    updateDriveSyncRunMetadata,
    clearDriveSyncConflict,
    fetchDriveConnectionStatus,
    fetchDriveSnapshotStatus,
    uploadDriveSnapshot,
    downloadDriveSnapshot,
    disconnectDrive,
    setLastKnownRemoteUpdatedAt,
  } = await import('../../scripts/auth/driveClient.js'));
  ({ listDriveSnapshotHistory, updateDriveSnapshotHistoryRetention } =
    await import('../../scripts/auth/driveHistoryOptionsClient.js'));
  accountSession = await import('../../scripts/auth/accountSession.js');
  ({ DRIVE_SYNC_ERROR_CODES } =
    await import('../../scripts/config/extension/driveSyncErrorCodes.js'));
  ({ BACKGROUND_MESSAGES } = await import('../../scripts/config/messages/backgroundMessages.js'));
  ({ default: Logger } = await import('../../scripts/utils/Logger.js'));
});

describe('Drive Client API', () => {
  let mockStorageLocal;
  let mockFetch;

  beforeEach(() => {
    mockStorageLocal = {
      get: vi.fn(),
      set: vi.fn(),
      remove: vi.fn(),
    };
    globalThis.chrome = {
      runtime: { id: 'test-ext-id' },
      tabs: { create: vi.fn() },
      storage: { local: mockStorageLocal },
    };

    mockFetch = vi.fn();
    globalThis.fetch = mockFetch;

    accountSession.buildAccountAuthHeaders.mockResolvedValue({
      Authorization: 'Bearer test-token',
    });

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2023-01-01T00:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('Storage Helpers', () => {
    it('getDriveSyncMetadata should parse storage correctly', async () => {
      mockStorageLocal.get.mockResolvedValue({
        driveSyncConnectionEmail: 'test@example.com',
        driveSyncNeedsManualReview: true,
      });

      const metadata = await getDriveSyncMetadata();
      expect(metadata.connectionEmail).toBe('test@example.com');
      expect(metadata.needsManualReview).toBe(true);
      expect(mockStorageLocal.get).toHaveBeenCalledWith(ALL_DRIVE_SYNC_KEYS);
    });

    it('ensureDriveSyncIdentity should create and persist a missing installation id', async () => {
      mockStorageLocal.get.mockResolvedValue({});
      vi.spyOn(globalThis.crypto, 'randomUUID').mockReturnValue('generated-install-id');

      const installationId = await ensureDriveSyncIdentity();

      expect(installationId).toBe('generated-install-id');
      expect(mockStorageLocal.get).toHaveBeenCalledWith('driveSyncInstallationId');
      expect(mockStorageLocal.set).toHaveBeenCalledWith({
        driveSyncInstallationId: 'generated-install-id',
      });
    });

    it('ensureDriveSyncIdentity should reuse an existing installation id', async () => {
      mockStorageLocal.get.mockResolvedValue({
        driveSyncInstallationId: 'existing-install-id',
      });

      const installationId = await ensureDriveSyncIdentity();

      expect(installationId).toBe('existing-install-id');
      expect(mockStorageLocal.set).not.toHaveBeenCalled();
    });

    it('ensureDriveSyncIdentity should use a high-entropy fallback when randomUUID is unavailable', async () => {
      mockStorageLocal.get.mockResolvedValue({});
      const originalCrypto = globalThis.crypto;
      Object.defineProperty(globalThis, 'crypto', {
        configurable: true,
        value: {
          getRandomValues: vi.fn(array => {
            array.set([18, 52, 86, 120, 154, 188, 77, 239, 128, 18, 52, 86, 120, 154, 188, 222]);
            return array;
          }),
        },
      });

      try {
        const installationId = await ensureDriveSyncIdentity();

        expect(installationId).toBe('12345678-9abc-4def-8012-3456789abcde');
        expect(mockStorageLocal.set).toHaveBeenCalledWith({
          driveSyncInstallationId: '12345678-9abc-4def-8012-3456789abcde',
        });
      } finally {
        Object.defineProperty(globalThis, 'crypto', {
          configurable: true,
          value: originalCrypto,
        });
      }
    });

    it('setDriveConnection should save initial connected state', async () => {
      await setDriveConnection({ email: 'hello@a.com', connectedAt: '2023-01-01' });
      expect(mockStorageLocal.set).toHaveBeenCalledWith(
        expect.objectContaining({
          driveSyncConnectionEmail: 'hello@a.com',
          driveSyncNeedsManualReview: false,
        })
      );
    });

    it('setDriveConnection 在 resetConflicts:false 時只更新連線欄位', async () => {
      await setDriveConnection(
        { email: 'keep-conflict@a.com', connectedAt: '2023-02-01' },
        { resetConflicts: false }
      );

      expect(mockStorageLocal.set).toHaveBeenCalledWith({
        driveSyncConnectionEmail: 'keep-conflict@a.com',
        driveSyncConnectedAt: '2023-02-01',
      });
    });

    it('clearDriveSyncMetadata should keep the installation id while removing connection metadata', async () => {
      await clearDriveSyncMetadata();
      expect(mockStorageLocal.remove).toHaveBeenCalledWith(
        ALL_DRIVE_SYNC_KEYS.filter(key => key !== 'driveSyncInstallationId')
      );
    });

    it.each([
      {
        name: 'updateDriveSyncRunMetadata should record success metrics',
        input: { type: 'upload', success: true, remoteUpdatedAt: 'iso' },
        expected: {
          driveSyncLastRunType: 'upload',
          driveSyncLastErrorAt: null,
          driveSyncLastErrorCode: null,
          driveSyncLastSuccessfulUploadAt: '2023-01-01T00:00:00.000Z',
          driveSyncLastKnownRemoteUpdatedAt: 'iso',
          driveSyncNeedsManualReview: false,
        },
      },
      {
        name: 'updateDriveSyncRunMetadata should clear needsManualReview on successful download',
        input: { type: 'download', success: true, remoteUpdatedAt: 'iso' },
        expected: {
          driveSyncLastRunType: 'download',
          driveSyncLastSuccessfulDownloadAt: '2023-01-01T00:00:00.000Z',
          driveSyncLastKnownRemoteUpdatedAt: 'iso',
          driveSyncNeedsManualReview: false,
        },
      },
    ])('$name', async ({ input, expected }) => {
      await updateDriveSyncRunMetadata(input);

      expect(mockStorageLocal.set).toHaveBeenCalledWith(expect.objectContaining(expected));
    });

    it('updateDriveSyncRunMetadata should record error and set needsManualReview if conflict', async () => {
      await updateDriveSyncRunMetadata({
        type: 'upload',
        success: false,
        errorCode: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
      });
      expect(mockStorageLocal.set).toHaveBeenCalledWith(
        expect.objectContaining({
          driveSyncLastErrorCode: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
          driveSyncNeedsManualReview: true,
        })
      );
    });

    it('updateDriveSyncRunMetadata should not set needsManualReview on non-conflict error', async () => {
      await updateDriveSyncRunMetadata({
        type: 'upload',
        success: false,
        errorCode: DRIVE_SYNC_ERROR_CODES.UPLOAD_FAILED,
      });
      expect(mockStorageLocal.set).toHaveBeenCalledTimes(1);
      const payload = mockStorageLocal.set.mock.calls[0][0];
      expect(payload.driveSyncLastErrorCode).toBe(DRIVE_SYNC_ERROR_CODES.UPLOAD_FAILED);
      expect(payload).not.toHaveProperty('driveSyncNeedsManualReview');
    });

    it('clearDriveSyncConflict should unset error', async () => {
      await clearDriveSyncConflict();
      expect(mockStorageLocal.set).toHaveBeenCalledWith(
        expect.objectContaining({
          driveSyncNeedsManualReview: false,
          driveSyncLastErrorCode: null,
        })
      );
    });
  });

  describe('setLastKnownRemoteUpdatedAt', () => {
    it('只寫入 LAST_KNOWN_REMOTE_UPDATED_AT，不觸及其他欄位', async () => {
      const setSpy = vi.fn().mockResolvedValue();
      globalThis.chrome = { storage: { local: { set: setSpy, get: vi.fn() } } };

      await setLastKnownRemoteUpdatedAt('2026-04-20T10:00:00Z');

      expect(setSpy).toHaveBeenCalledTimes(1);
      expect(setSpy).toHaveBeenCalledWith({
        driveSyncLastKnownRemoteUpdatedAt: '2026-04-20T10:00:00Z',
      });
    });

    it('可接受 null 以表示遠端已無 snapshot', async () => {
      const setSpy = vi.fn().mockResolvedValue();
      globalThis.chrome = { storage: { local: { set: setSpy, get: vi.fn() } } };

      await setLastKnownRemoteUpdatedAt(null);

      expect(setSpy).toHaveBeenCalledWith({
        driveSyncLastKnownRemoteUpdatedAt: null,
      });
    });
  });

  describe('OAuth Flow', () => {
    it('startDriveOAuthFlow should fetch authorizationUrl JSON and open tab', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth?drive=1',
        }),
      });

      await startDriveOAuthFlow();

      expect(mockFetch).toHaveBeenCalledWith(
        'https://test-server.example.com/v1/account/drive/start-url',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
        })
      );
      expect(globalThis.chrome.tabs.create).toHaveBeenCalledWith({
        url: 'https://accounts.google.com/o/oauth2/v2/auth?drive=1',
      });
    });

    it('startDriveOAuthFlow should throw when authorizationUrl is missing', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({}),
      });

      await expect(startDriveOAuthFlow()).rejects.toThrow(
        'GET /account/drive/start-url failed: authorizationUrl missing'
      );
      expect(globalThis.chrome.tabs.create).not.toHaveBeenCalled();
    });

    it('startDriveOAuthFlow should throw on non-OK start URL response', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({ message: 'unavailable' }),
      });

      await expect(startDriveOAuthFlow()).rejects.toThrow(
        'GET /account/drive/start-url failed: 503'
      );
      expect(globalThis.chrome.tabs.create).not.toHaveBeenCalled();
    });

    it('startDriveOAuthFlow should throw when authorizationUrl is blank', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ authorizationUrl: '   ' }),
      });

      await expect(startDriveOAuthFlow()).rejects.toThrow(
        'GET /account/drive/start-url failed: authorizationUrl missing'
      );
      expect(globalThis.chrome.tabs.create).not.toHaveBeenCalled();
    });
  });

  describe('API Endpoints', () => {
    const mockJsonResponse = json => ({
      ok: true,
      status: 200,
      json: async () => json,
    });

    describe('fetchDriveConnectionStatus', () => {
      it('buildAccountAuthHeaders 回傳空物件時應直接拒絕並提示重新登入，不應送出 request', async () => {
        accountSession.buildAccountAuthHeaders.mockResolvedValueOnce({});
        mockFetch.mockClear();

        await expect(fetchDriveConnectionStatus()).rejects.toThrow(
          BACKGROUND_MESSAGES.DRIVE_SYNC.TRANSIENT_AUTH_ERROR
        );
        expect(mockFetch).not.toHaveBeenCalled();
      });

      it.each([
        {
          name: 'returns true on 200',
          response: {
            providerAccountEmail: 'a@a',
            connectedAt: '2023-01-01T00:00:00.000Z',
          },
          expected: {
            connected: true,
            email: 'a@a',
            connectedAt: '2023-01-01T00:00:00.000Z',
          },
        },
        {
          name: '應將 snake_case 的 provider_account_email 與 connected_at 對應到 email / connectedAt',
          response: {
            provider_account_email: 'snake@example.com',
            connected_at: '2023-02-02T00:00:00.000Z',
          },
          expected: {
            connected: true,
            email: 'snake@example.com',
            connectedAt: '2023-02-02T00:00:00.000Z',
          },
        },
        {
          name: 'provider_account_email 應優先於 providerAccountEmail 與 email',
          response: {
            provider_account_email: 'snake@example.com',
            providerAccountEmail: 'camel@example.com',
            email: 'plain@example.com',
            connected_at: '2023-03-03T00:00:00.000Z',
            connectedAt: '2023-03-04T00:00:00.000Z',
          },
          expected: {
            connected: true,
            email: 'snake@example.com',
            connectedAt: '2023-03-03T00:00:00.000Z',
          },
        },
        {
          name: '當僅存在 json.email 時應退回到第三層 fallback，且 connectedAt 缺席時為 null',
          response: {
            email: 'plain@example.com',
          },
          expected: {
            connected: true,
            email: 'plain@example.com',
            connectedAt: null,
          },
        },
      ])('$name', async ({ response, expected }) => {
        mockFetch.mockResolvedValue(mockJsonResponse(response));

        const res = await fetchDriveConnectionStatus();

        expect(res).toEqual(expect.objectContaining(expected));
      });

      it('returns false on 404', async () => {
        mockFetch.mockResolvedValue({ ok: false, status: 404 });
        const res = await fetchDriveConnectionStatus();
        expect(res).toEqual({ connected: false, email: null, connectedAt: null });
      });

      it('throws on 500', async () => {
        mockFetch.mockResolvedValue({ ok: false, status: 500, text: async () => 'err' });
        await expect(fetchDriveConnectionStatus()).rejects.toThrow(
          'GET /drive/connection failed: 500'
        );
      });
    });

    describe('fetchDriveSnapshotStatus', () => {
      it('buildAccountAuthHeaders 回傳空物件時應直接拒絕並提示重新登入，不應送出 request', async () => {
        accountSession.buildAccountAuthHeaders.mockResolvedValueOnce({});
        mockFetch.mockClear();

        await expect(fetchDriveSnapshotStatus()).rejects.toThrow('臨時登入失效');
        expect(mockFetch).not.toHaveBeenCalled();
      });

      it('returns false on 404', async () => {
        mockFetch.mockResolvedValue({ ok: false, status: 404 });
        const res = await fetchDriveSnapshotStatus();
        expect(res).toEqual({
          exists: false,
          updatedAt: null,
          size: null,
          sourceInstallationId: null,
          sourceProfileId: null,
        });
      });

      it('throws on non-OK non-404 response', async () => {
        mockFetch.mockResolvedValue({ ok: false, status: 503, text: async () => 'err' });

        await expect(fetchDriveSnapshotStatus()).rejects.toThrow(
          'GET /drive/snapshot/status failed: 503'
        );
      });

      it.each([
        {
          name: 'returns status on 200',
          response: { has_snapshot: true, remote_updated_at: 'time' },
          expected: { exists: true, updatedAt: 'time' },
        },
        {
          name: 'defaults exists to false when backend omits has_snapshot and updatedAt',
          response: {},
          expected: { exists: false, updatedAt: null },
        },
        {
          name: 'treats remote snapshot as existing when backend provides updatedAt',
          response: { remote_updated_at: 'time' },
          expected: { exists: true, updatedAt: 'time' },
        },
        {
          name: '可解析 source_installation_id / source_profile_id',
          response: {
            has_snapshot: true,
            remote_updated_at: 'time',
            source_installation_id: 'install-abc',
            source_profile_id: 'profile-xyz',
          },
          expected: {
            exists: true,
            updatedAt: 'time',
            sourceInstallationId: 'install-abc',
            sourceProfileId: 'profile-xyz',
          },
        },
        {
          name: '可解析 camelCase 的 sourceInstallationId / sourceProfileId',
          response: {
            hasSnapshot: true,
            updatedAt: 'time-camel',
            sourceInstallationId: 'install-camel',
            sourceProfileId: 'profile-camel',
          },
          expected: {
            exists: true,
            updatedAt: 'time-camel',
            sourceInstallationId: 'install-camel',
            sourceProfileId: 'profile-camel',
          },
        },
        {
          name: 'source_installation_id / source_profile_id 應優先於 camelCase 對應欄位',
          response: {
            has_snapshot: true,
            remote_updated_at: 'time',
            source_installation_id: 'install-snake',
            sourceInstallationId: 'install-camel',
            source_profile_id: 'profile-snake',
            sourceProfileId: 'profile-camel',
          },
          expected: {
            sourceInstallationId: 'install-snake',
            sourceProfileId: 'profile-snake',
          },
        },
        {
          name: '可解析 camelCase 的 hasSnapshot / remoteUpdatedAt',
          response: {
            hasSnapshot: true,
            remoteUpdatedAt: 'time-remote-camel',
          },
          expected: {
            exists: true,
            updatedAt: 'time-remote-camel',
          },
        },
        {
          name: 'exists 應在僅有 camelCase remoteUpdatedAt 時為 true',
          response: {
            remoteUpdatedAt: 'time-remote-camel',
          },
          expected: {
            exists: true,
            updatedAt: 'time-remote-camel',
          },
        },
        {
          name: '缺少 source_installation_id 欄位時回傳 sourceInstallationId: null',
          response: { has_snapshot: true },
          expected: {
            sourceInstallationId: null,
            sourceProfileId: null,
          },
        },
      ])('$name', async ({ response, expected }) => {
        mockFetch.mockResolvedValue(mockJsonResponse(response));

        const res = await fetchDriveSnapshotStatus();

        expect(res).toEqual(expect.objectContaining(expected));
      });

      it('404 時回傳 sourceInstallationId: null / sourceProfileId: null', async () => {
        mockFetch.mockResolvedValue({ ok: false, status: 404 });

        const res = await fetchDriveSnapshotStatus();
        expect(res.sourceInstallationId).toBeNull();
        expect(res.sourceProfileId).toBeNull();
      });
    });

    describe('uploadDriveSnapshot', () => {
      it('uploads the complete backend contract as gzip and reports its byte counts', async () => {
        mockFetch.mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({
            metadata: {
              updated_at: 'x',
            },
          }),
        });
        const snapshot = { payload: '標註'.repeat(100) };
        const onUploadPrepared = vi.fn();
        const res = await uploadDriveSnapshot(snapshot, false, {
          lastKnownRemoteUpdatedAt: '2026-04-20T00:00:00.000Z',
          sourceInstallationId: 'install-1',
          sourceProfileId: 'profile-1',
          onUploadPrepared,
        });
        expect(res.success).toBe(true);
        expect(res.updatedAt).toBe('x');

        const [[url, request]] = mockFetch.mock.calls;
        expect(url).toBe('https://test-server.example.com/v1/account/drive/snapshot');
        expect(request.method).toBe('PUT');
        expect(request.headers).toMatchObject({
          Authorization: 'Bearer test-token',
          'Content-Type': 'application/json',
          'Content-Encoding': 'gzip',
        });
        const raw = gunzipSync(Buffer.from(request.body));
        expect(JSON.parse(raw.toString())).toEqual({
          snapshot,
          force: false,
          last_known_remote_updated_at: '2026-04-20T00:00:00.000Z',
          source_installation_id: 'install-1',
          source_profile_id: 'profile-1',
        });
        expect(onUploadPrepared).toHaveBeenCalledTimes(1);
        expect(onUploadPrepared).toHaveBeenCalledWith({
          rawBytes: raw.byteLength,
          compressedBytes: request.body.byteLength,
        });
        expect(request.body.byteLength).toBeLessThan(raw.byteLength);
      });

      it('sends plain JSON with force when CompressionStream is unavailable', async () => {
        mockFetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({}) });
        const snapshot = { payload: '標註' };
        const onUploadPrepared = vi.fn();
        const compressionStream = globalThis.CompressionStream;
        globalThis.CompressionStream = undefined;
        try {
          await uploadDriveSnapshot(snapshot, true, { onUploadPrepared });
        } finally {
          globalThis.CompressionStream = compressionStream;
        }

        const [[, request]] = mockFetch.mock.calls;
        expect(request.headers['Content-Type']).toBe('application/json');
        expect(request.headers).not.toHaveProperty('Content-Encoding');
        expect(request.body).toBe(
          JSON.stringify({
            snapshot,
            force: true,
            last_known_remote_updated_at: null,
            source_installation_id: null,
            source_profile_id: null,
          })
        );
        expect(onUploadPrepared).toHaveBeenCalledTimes(1);
        expect(onUploadPrepared).toHaveBeenCalledWith({
          rawBytes: Buffer.byteLength(request.body),
          compressedBytes: null,
        });
      });

      it('returns conflict error gracefully on 409', async () => {
        mockFetch.mockResolvedValue({
          ok: false,
          status: 409,
          json: async () => ({
            code: 'REMOTE_SNAPSHOT_NEWER',
            message: 'Remote changed after local snapshot',
            remote_updated_at: '2026-04-21T00:00:00.000Z',
          }),
        });
        const res = await uploadDriveSnapshot({});
        expect(res).toEqual({
          success: false,
          errorCode: DRIVE_SYNC_ERROR_CODES.REMOTE_SNAPSHOT_NEWER,
          message: 'Remote changed after local snapshot',
          remoteUpdatedAt: '2026-04-21T00:00:00.000Z',
        });
      });

      it('warns when server returns an unexpected 409 error code', async () => {
        const warnSpy = vi.spyOn(Logger, 'warn').mockImplementation(() => {});
        const responseBody = {
          code: 'SERVER_SIDE_CONFLICT',
          message: 'Server conflict',
          remote_updated_at: '2026-04-21T00:00:00.000Z',
        };
        mockFetch.mockResolvedValue({
          ok: false,
          status: 409,
          json: async () => responseBody,
        });

        const res = await uploadDriveSnapshot({});

        expect(res.success).toBe(false);
        expect(res.errorCode).toBe('SERVER_SIDE_CONFLICT');
        expect(warnSpy).toHaveBeenCalledWith(
          '[DriveClient] Unexpected 409 conflict code from server',
          {
            code: 'SERVER_SIDE_CONFLICT',
            responseBody,
          }
        );
      });

      it.each([
        [
          'structured',
          JSON.stringify({ error_code: 'SNAPSHOT_TOO_LARGE', max_bytes: 5_242_880 }),
          5_242_880,
        ],
        ['non-JSON', '<h1>Request too large</h1>', null],
        ['unrecognized code', JSON.stringify({ error_code: 'unexpected', max_bytes: 123 }), null],
      ])('returns a safe size error for a %s HTTP 413 response', async (_label, body, maxBytes) => {
        mockFetch.mockResolvedValue(new Response(body, { status: 413 }));

        const result = await uploadDriveSnapshot({});

        expect(result).toStrictEqual({
          success: false,
          errorCode: 'SNAPSHOT_TOO_LARGE',
          message: 'SNAPSHOT_TOO_LARGE',
          maxBytes,
        });
        await updateDriveSyncRunMetadata({ type: 'upload', ...result });
        expect(mockStorageLocal.set).toHaveBeenCalledWith(
          expect.objectContaining({ driveSyncLastErrorCode: 'SNAPSHOT_TOO_LARGE' })
        );
        expect(mockStorageLocal.set.mock.calls[0][0]).not.toHaveProperty(
          'driveSyncLastKnownRemoteUpdatedAt'
        );
      });

      it('throws error on 500', async () => {
        mockFetch.mockResolvedValue({ ok: false, status: 500, text: async () => 'err' });
        await expect(uploadDriveSnapshot({})).rejects.toThrow('PUT /drive/snapshot failed: 500');
      });

      it('returns top-level updatedAt when metadata is absent', async () => {
        mockFetch.mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ updatedAt: '2026-04-22T00:00:00.000Z' }),
        });

        await expect(uploadDriveSnapshot({ payload: 1 })).resolves.toEqual({
          success: true,
          updatedAt: '2026-04-22T00:00:00.000Z',
        });
      });
    });

    describe('downloadDriveSnapshot', () => {
      it('returns JSON on 200', async () => {
        mockFetch.mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: 1 }) });
        const res = await downloadDriveSnapshot();
        expect(res.id).toBe(1);
      });

      it('throws error with code NO_REMOTE_SNAPSHOT on 404', async () => {
        mockFetch.mockResolvedValue({ ok: false, status: 404 });
        await expect(downloadDriveSnapshot()).rejects.toMatchObject({
          message: DRIVE_SYNC_ERROR_CODES.NO_REMOTE_SNAPSHOT,
          code: DRIVE_SYNC_ERROR_CODES.NO_REMOTE_SNAPSHOT,
        });
      });
    });

    describe('snapshot history APIs', () => {
      it('lists history with pagination and returns the server retention metadata', async () => {
        mockFetch.mockResolvedValue(
          mockJsonResponse({
            items: [],
            next_page_token: 'next',
            retention_limit: 7,
            maintenance_pending: false,
          })
        );

        await expect(
          listDriveSnapshotHistory({ limit: 10, pageToken: 'page-1' })
        ).resolves.toMatchObject({
          retention_limit: 7,
          maintenance_pending: false,
          next_page_token: 'next',
        });
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining('/v1/account/drive/snapshots?limit=10&pageToken=page-1'),
          expect.objectContaining({ headers: { Authorization: 'Bearer test-token' } })
        );
        expect(mockStorageLocal.set).not.toHaveBeenCalled();
      });

      it('downloads a selected revision with an encoded opaque id', async () => {
        mockFetch.mockResolvedValue(mockJsonResponse({ metadata: {}, payload: {} }));

        await expect(downloadDriveSnapshot('revision/1')).resolves.toEqual({
          metadata: {},
          payload: {},
        });
        expect(mockFetch).toHaveBeenCalledWith(
          'https://test-server.example.com/v1/account/drive/snapshots/revision%2F1',
          expect.objectContaining({
            method: 'GET',
            headers: expect.objectContaining({ Authorization: 'Bearer test-token' }),
          })
        );
      });

      it('maps a missing selected revision to the history not-found code', async () => {
        mockFetch.mockResolvedValue({ ok: false, status: 404 });

        await expect(downloadDriveSnapshot('revision-removed')).rejects.toMatchObject({
          code: DRIVE_SYNC_ERROR_CODES.DRIVE_HISTORY_VERSION_NOT_FOUND,
        });
      });

      it.each([0, 11, 1.5])('rejects invalid retention limit %s', async retentionLimit => {
        await expect(updateDriveSnapshotHistoryRetention(retentionLimit)).rejects.toThrow(
          'Drive history retention must be between 1 and 10'
        );
        expect(mockFetch).not.toHaveBeenCalled();
      });

      it('sends a valid retention update request', async () => {
        mockFetch.mockResolvedValue(mockJsonResponse({ success: true, retention_limit: 5 }));

        await expect(updateDriveSnapshotHistoryRetention(5)).resolves.toMatchObject({
          success: true,
          retention_limit: 5,
        });
        expect(mockFetch).toHaveBeenCalledWith(
          'https://test-server.example.com/v1/account/drive/snapshot/history-settings',
          expect.objectContaining({
            method: 'PUT',
            headers: expect.objectContaining({
              Authorization: 'Bearer test-token',
              'Content-Type': 'application/json',
            }),
            body: JSON.stringify({ retention_limit: 5 }),
          })
        );
      });
    });

    describe('disconnectDrive', () => {
      it('resolves on OK and calls DELETE /drive/connection with auth headers', async () => {
        mockFetch.mockResolvedValue({ ok: true });
        await expect(disconnectDrive()).resolves.toBeUndefined();

        expect(mockFetch).toHaveBeenCalledWith(
          'https://test-server.example.com/v1/account/drive/connection',
          expect.objectContaining({
            method: 'DELETE',
            headers: expect.objectContaining({
              Authorization: 'Bearer test-token',
              'Content-Type': 'application/json',
            }),
          })
        );
      });

      it('throws on non-ok', async () => {
        mockFetch.mockResolvedValue({ ok: false, status: 500, text: async () => '' });
        await expect(disconnectDrive()).rejects.toThrow('DELETE /drive/connection failed: 500');

        expect(mockFetch).toHaveBeenCalledTimes(1);
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining('/v1/account/drive/connection'),
          expect.objectContaining({ method: 'DELETE' })
        );
      });
    });
  });
});
