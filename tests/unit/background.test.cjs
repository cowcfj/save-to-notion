/**
 * @vitest-environment ./tests/native-esm/background/VitestBackgroundVmEnvironment.mjs
 */
/**
 * Background Script Lifecycle Tests
 */

const DRIVE_ALARM_RESTORE_CALL = ['daily', { initialDelayInMinutes: 0.5 }];
const DRIVE_SYNC_FREQUENCY_KEY = 'frequency';

const mockLogger = {
  ready: vi.fn(),
  success: vi.fn(),
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
};

const createDefaultServiceInstance = () => ({
  setupListeners: vi.fn(),
  getConfig: vi.fn(async () => ({})),
  getSavedPageData: vi.fn(),
  clearPageState: vi.fn(),
  setSavedPageData: vi.fn(),
  checkPageExists: vi.fn(),
  savePageDataAndHighlights: vi.fn(async () => ({})),
  updateHighlights: vi.fn(async () => ({})),
});

let harness;
let backgroundMocksRegistered = false;
let currentRunAutoUploadMock = vi.fn(async () => undefined);
const setupDriveAlarmMock = vi.fn(async () => undefined);
const markDriveDirtyMock = vi.fn(async () => undefined);

const BACKGROUND_TEST_GLOBALS = [
  '__backgroundTestStorageServiceInstance',
  '__backgroundTestNotionServiceInstance',
  '__backgroundTestIsRestrictedInjectionUrl',
  '__backgroundTestIsRecoverableInjectionError',
  '__backgroundTestActualTabServiceDeps',
  '__backgroundTestAccountAuthHandler',
];

function cleanupBackgroundTestGlobals() {
  for (const globalName of BACKGROUND_TEST_GLOBALS) {
    delete globalThis[globalName];
  }
}

async function ensureBackgroundMocksRegistered() {
  if (!harness) {
    harness = await import('../native-esm/background/backgroundLifecycleHarness.mjs');
  }
  if (backgroundMocksRegistered) {
    return;
  }

  const defaultServiceInstance = createDefaultServiceInstance();
  harness.registerBackgroundEntrypointMocks({
    logger: mockLogger,
    createStorageService: () =>
      globalThis.__backgroundTestStorageServiceInstance ?? defaultServiceInstance,
    createNotionService: () =>
      globalThis.__backgroundTestNotionServiceInstance ?? defaultServiceInstance,
    createInjectionService: () => defaultServiceInstance,
    getIsRestrictedInjectionUrl: () => globalThis.__backgroundTestIsRestrictedInjectionUrl,
    getIsRecoverableInjectionError: () => globalThis.__backgroundTestIsRecoverableInjectionError,
    createPageContentService: () => defaultServiceInstance,
    createTabService: options => {
      globalThis.__backgroundTestActualTabServiceDeps = options;
      return { setupListeners: vi.fn() };
    },
    createMigrationService: () => defaultServiceInstance,
    createStorageMigrationScanner: () => defaultServiceInstance,
    createAccountAuthHandler: () =>
      globalThis.__backgroundTestAccountAuthHandler ?? { setupListeners: vi.fn() },
    getRunAutoUpload: () => currentRunAutoUploadMock,
    getSetupDriveAlarm: () => setupDriveAlarmMock,
    getMarkDriveDirty: () => markDriveDirtyMock,
  });

  backgroundMocksRegistered = true;
}

async function loadBackgroundLifecycleTestSurface(chromeMock = globalThis.chrome) {
  await ensureBackgroundMocksRegistered();
  globalThis.module = { exports: {} };
  globalThis.chrome = chromeMock;
  globalThis.Logger = mockLogger;
  globalThis.URL = URL;
  harness.setupBackgroundEntrypointGlobals({ chrome: chromeMock, logger: mockLogger });
  return harness.unwrapTestExports(await harness.importBackgroundEntrypoint());
}

async function loadDriveAutoSyncAlarmCallback(runAutoUploadMock) {
  const alarmsAddListener = vi.fn();
  globalThis.chrome = {
    runtime: { onInstalled: { addListener: vi.fn() } },
    alarms: { onAlarm: { addListener: alarmsAddListener } },
    storage: {
      local: {
        get: vi.fn(async () => ({})),
      },
    },
  };

  currentRunAutoUploadMock = runAutoUploadMock;
  await loadBackgroundLifecycleTestSurface(globalThis.chrome);

  return {
    alarmCallback: alarmsAddListener.mock.calls[0][0],
    driveAutoSyncMock: { runAutoUpload: runAutoUploadMock },
  };
}

function createDriveAlarmStartupChromeMock({ frequency = 'daily', alarm = null } = {}) {
  const chromeMock = harness.makeDefaultChrome();
  chromeMock.runtime.getManifest.mockReturnValue(undefined);
  chromeMock.runtime.getURL.mockImplementation(path => `chrome-extension://id/${path}`);
  chromeMock.tabs.create.mockResolvedValue(undefined);
  chromeMock.alarms.create.mockResolvedValue(undefined);
  chromeMock.alarms.clear.mockResolvedValue(true);
  chromeMock.alarms.get.mockResolvedValue(alarm);
  chromeMock.storage.local.get.mockResolvedValue({ [DRIVE_SYNC_FREQUENCY_KEY]: frequency });
  return chromeMock;
}

async function loadBackgroundWithDriveAlarmStartup(options) {
  await ensureBackgroundMocksRegistered();
  globalThis.chrome = createDriveAlarmStartupChromeMock(options);
  globalThis.Logger = mockLogger;

  setupDriveAlarmMock.mockClear();
  await loadBackgroundLifecycleTestSurface(globalThis.chrome);
  await new Promise(resolve => setTimeout(resolve, 0));

  return { setupDriveAlarm: setupDriveAlarmMock };
}

function createTabServiceDependencyMocks() {
  const mockStorage = {
    getSavedPageData: vi.fn().mockResolvedValue('data'),
    clearPageState: vi.fn().mockResolvedValue('cleared1'),
    clearNotionState: vi.fn().mockResolvedValue('cleared2'),
    setSavedPageData: vi.fn().mockResolvedValue('set'),
    savePageDataAndHighlights: vi.fn().mockResolvedValue('saved'),
    updateHighlights: vi.fn().mockResolvedValue('updated'),
  };

  return {
    mockStorage,
    mockNotion: {
      checkPageExists: vi.fn().mockResolvedValue(true),
    },
    restrictedUrlMock: vi.fn().mockReturnValue(true),
    recoverableErrorMock: vi.fn().mockReturnValue(false),
  };
}

function snapshotUnderlyingStorageMocks(mockStorage) {
  return {
    clearPageState: mockStorage.clearPageState,
    clearNotionState: mockStorage.clearNotionState,
    setSavedPageData: mockStorage.setSavedPageData,
    savePageDataAndHighlights: mockStorage.savePageDataAndHighlights,
    updateHighlights: mockStorage.updateHighlights,
  };
}

function exposeTabServiceDependencyMocks({
  mockStorage,
  mockNotion,
  restrictedUrlMock,
  recoverableErrorMock,
}) {
  globalThis.__backgroundTestStorageServiceInstance = mockStorage;
  globalThis.__backgroundTestNotionServiceInstance = mockNotion;
  globalThis.__backgroundTestIsRestrictedInjectionUrl = restrictedUrlMock;
  globalThis.__backgroundTestIsRecoverableInjectionError = recoverableErrorMock;
}

let shouldShowUpdateNotification;
let handleExtensionUpdate;
let handleExtensionInstall;

describe('Background Script Lifecycle', () => {
  let mockChrome;

  beforeAll(async () => {
    const lifecycleSurface = await loadBackgroundLifecycleTestSurface(globalThis.chrome);
    ({ shouldShowUpdateNotification, handleExtensionUpdate, handleExtensionInstall } =
      lifecycleSurface);
  });

  async function handleMinorVersionUpdate(setupWindowCreate) {
    mockChrome.runtime.getManifest.mockReturnValue({ version: '2.8.0' });
    setupWindowCreate(mockChrome.windows.create);
    await handleExtensionUpdate('2.7.0');
  }

  async function loadOnInstalledCallback() {
    await loadBackgroundLifecycleTestSurface(mockChrome);
    return mockChrome.runtime.onInstalled.addListener.mock.calls[0][0];
  }

  beforeEach(() => {
    vi.clearAllMocks();

    mockChrome = harness.makeDefaultChrome();
    mockChrome.runtime.getManifest.mockReturnValue(undefined);
    mockChrome.runtime.getURL.mockImplementation(path => `chrome-extension://id/${path}`);
    mockChrome.tabs.create.mockResolvedValue(undefined);
    mockChrome.alarms.create.mockResolvedValue(undefined);
    mockChrome.alarms.clear.mockResolvedValue(true);
    mockChrome.storage.local.get.mockResolvedValue({});

    globalThis.chrome = mockChrome;
    globalThis.Logger = mockLogger;
  });

  afterEach(() => {
    cleanupBackgroundTestGlobals();
  });

  describe('shouldShowUpdateNotification', () => {
    test.each([
      ['major version upgrade', '1.0.0', '2.0.0', true],
      ['minor version upgrade', '1.0.0', '1.1.0', true],
      ['major downgrade', '2.0.0', '1.0.0', false],
      ['minor downgrade', '1.1.0', '1.0.0', false],
      ['patch upgrade from patch', '2.7.2', '2.7.3', false],
      ['patch upgrade from minor', '2.7.0', '2.7.1', false],
      ['same version', '1.0.0', '1.0.0', false],
      ['missing previous version', null, '2.0.0', false],
      ['missing current version', '1.0.0', null, false],
      ['undefined previous version', undefined, '2.0.0', false],
      ['undefined current version', '1.0.0', undefined, false],
      ['missing both versions', null, null, false],
    ])('returns %s result', (_caseName, previousVersion, currentVersion, expected) => {
      expect(shouldShowUpdateNotification(previousVersion, currentVersion)).toBe(expected);
    });
  });

  describe('startup listeners', () => {
    test('應保留 actionHandlers 的 global enumerable test surface', () => {
      expect(Object.keys(globalThis)).toContain('actionHandlers');
    });

    test('應在啟動時註冊 account callback bridge listener', async () => {
      const mockAccountAuthHandler = {
        setupListeners: vi.fn(),
      };
      globalThis.__backgroundTestAccountAuthHandler = mockAccountAuthHandler;

      await loadBackgroundLifecycleTestSurface(mockChrome);

      expect(mockAccountAuthHandler.setupListeners).toHaveBeenCalledTimes(1);
    });

    test.each([
      ['alarm 缺失且 frequency 啟用時', undefined],
      [
        'alarm 存在但 periodInMinutes 與 frequency 不一致時',
        { name: 'drive-auto-sync', periodInMinutes: 10_080 },
      ],
    ])('%s，應以短首延遲恢復排程', async (_caseName, alarm) => {
      const driveAlarmScheduler = await loadBackgroundWithDriveAlarmStartup({ alarm });

      expect(driveAlarmScheduler.setupDriveAlarm).toHaveBeenCalledWith(...DRIVE_ALARM_RESTORE_CALL);
    });

    test('alarm 已存在時，不應重建排程', async () => {
      // 有效 alarm：periodInMinutes 與 frequency=daily(1440) 一致
      const driveAlarmScheduler = await loadBackgroundWithDriveAlarmStartup({
        alarm: { name: 'drive-auto-sync', periodInMinutes: 1440 },
      });

      expect(driveAlarmScheduler.setupDriveAlarm).not.toHaveBeenCalled();
    });

    test('production 環境載入 background 時不應暴露 lifecycle test surface', async () => {
      const originalNodeEnv = process.env.NODE_ENV;
      let lifecycleSurfaceModule;
      let originalSurface;
      const sentinelSurface = { sentinel: true };

      try {
        process.env.NODE_ENV = 'production';
        lifecycleSurfaceModule =
          await import('../../scripts/background/backgroundLifecycleTestSurface.js');
        originalSurface = lifecycleSurfaceModule.getBackgroundLifecycleTestSurface();
        lifecycleSurfaceModule.setBackgroundLifecycleTestSurface(sentinelSurface);
        globalThis.chrome = createDriveAlarmStartupChromeMock({ frequency: 'off' });
        globalThis.Logger = mockLogger;

        await loadBackgroundLifecycleTestSurface(globalThis.chrome);

        expect(lifecycleSurfaceModule.getBackgroundLifecycleTestSurface()).toBe(sentinelSurface);
      } finally {
        process.env.NODE_ENV = originalNodeEnv;
        lifecycleSurfaceModule?.setBackgroundLifecycleTestSurface(originalSurface);
      }
    });
  });

  describe('handleExtensionUpdate', () => {
    test('Should show notification popup for important updates', async () => {
      await handleMinorVersionUpdate(createWindow => createWindow.mockResolvedValue({ id: 123 }));

      expect(mockChrome.windows.create).toHaveBeenCalledWith(
        expect.objectContaining({
          url: expect.stringContaining('update-notification.html?prev=2.7.0&curr=2.8.0'),
          type: 'popup',
        })
      );
    });

    test('Should handle failure when creating window', async () => {
      await handleMinorVersionUpdate(createWindow =>
        createWindow.mockRejectedValue(new Error('creation failed'))
      );

      expect(mockLogger.warn).toHaveBeenCalledWith(
        expect.stringContaining('顯示更新通知失敗'),
        expect.objectContaining({
          error: expect.any(Error),
          action: 'showUpdateNotification',
        })
      );
    });

    test('Should NOT show notification for patch updates', async () => {
      mockChrome.runtime.getManifest.mockReturnValue({ version: '2.8.1' });

      await handleExtensionUpdate('2.8.0'); // Patch update

      expect(mockChrome.windows.create).not.toHaveBeenCalled();
    });
  });

  describe('onInstalled listener', () => {
    test('Should handle install reason', async () => {
      const callback = await loadOnInstalledCallback();

      callback({ reason: 'install' });
      expect(mockLogger.ready).toHaveBeenCalled();
      expect(mockLogger.success).toHaveBeenCalledWith(
        expect.stringContaining('擴展首次安裝'),
        expect.any(Object)
      );
    });

    test('Should handle update reason', async () => {
      mockChrome.runtime.getManifest.mockReturnValue({ version: '2.8.1' }); // patch update, won't trigger ui
      const callback = await loadOnInstalledCallback();

      callback({ reason: 'update', previousVersion: '2.8.0' });

      expect(mockLogger.ready).toHaveBeenCalled();
      expect(mockChrome.tabs.create).not.toHaveBeenCalled();
    });
  });

  describe('handleExtensionInstall', () => {
    test('Should log installation', () => {
      handleExtensionInstall();
      expect(mockLogger.success).toHaveBeenCalledWith(
        expect.stringContaining('擴展首次安裝'),
        expect.any(Object)
      );
    });

    test('Should log onboarding failure with original error context', async () => {
      const tabCreateError = new Error('tab_create_failed');
      mockChrome.tabs.create.mockRejectedValueOnce(tabCreateError);

      await handleExtensionInstall();

      expect(mockLogger.warn).toHaveBeenCalledWith(
        expect.stringContaining('開啟 onboarding tab 失敗'),
        expect.objectContaining({
          action: 'handleExtensionInstall',
          error: tabCreateError,
          reason: 'tab_create_failed',
        })
      );
    });
  });

  describe('TabService Dependencies from background.js', () => {
    let storageServiceMock, notionServiceMock, injectionServiceMock;
    let actualTabServiceDeps;
    /**
     * 保存 wrapWithDriveDirtyTracking 執行前的原始 vi.fn() 參考，
     * 讓我們能驗證底層 storage 確實收到 args（wrapper 本身不是 vi.fn）。
     */
    let underlyingStorageMocks;

    beforeEach(async () => {
      const dependencyMocks = createTabServiceDependencyMocks();
      underlyingStorageMocks = snapshotUnderlyingStorageMocks(dependencyMocks.mockStorage);
      exposeTabServiceDependencyMocks(dependencyMocks);

      const surface = await loadBackgroundLifecycleTestSurface(globalThis.chrome);
      actualTabServiceDeps = globalThis.__backgroundTestActualTabServiceDeps;
      storageServiceMock = surface.storageService;
      notionServiceMock = surface.notionService;
      injectionServiceMock = {
        isRestrictedInjectionUrl: dependencyMocks.restrictedUrlMock,
        isRecoverableInjectionError: dependencyMocks.recoverableErrorMock,
      };
    });

    afterEach(() => {
      cleanupBackgroundTestGlobals();
    });

    test('getSavedPageData maps to StorageService.getSavedPageData', async () => {
      await actualTabServiceDeps.getSavedPageData('url1');
      expect(storageServiceMock.getSavedPageData).toHaveBeenCalledWith('url1');
    });

    test('isRestrictedUrl maps to isRestrictedInjectionUrl', () => {
      const res = actualTabServiceDeps.isRestrictedUrl('url2');
      expect(injectionServiceMock.isRestrictedInjectionUrl).toHaveBeenCalledWith('url2');
      expect(res).toBe(true);
    });

    test('isRecoverableError maps to isRecoverableInjectionError', () => {
      const res = actualTabServiceDeps.isRecoverableError('err');
      expect(injectionServiceMock.isRecoverableInjectionError).toHaveBeenCalledWith('err');
      expect(res).toBe(false);
    });

    test('checkPageExists maps to NotionService.checkPageExists', async () => {
      await actualTabServiceDeps.checkPageExists('page-123', 'key1');
      expect(notionServiceMock.checkPageExists).toHaveBeenCalledWith('page-123', {
        apiKey: 'key1',
      });
    });

    test('getApiKey maps to getActiveNotionToken().then(result => result.token)', async () => {
      const token = await actualTabServiceDeps.getApiKey();
      expect(token).toBe('test-oauth-token');
    });

    test('clearPageState maps to StorageService.clearPageState', async () => {
      await actualTabServiceDeps.clearPageState('url3');
      // wrapWithDriveDirtyTracking 已包裝 clearPageState，需透過原始 vi.fn 驗證底層收到 args
      expect(underlyingStorageMocks.clearPageState).toHaveBeenCalledWith('url3');
    });

    test('clearNotionState maps to StorageService.clearNotionState', async () => {
      await actualTabServiceDeps.clearNotionState('url4', { expectedPageId: '123' });
      expect(underlyingStorageMocks.clearNotionState).toHaveBeenCalledWith('url4', {
        expectedPageId: '123',
      });
    });

    test('clearNotionStateWithRetry maps to StorageService.clearNotionStateWithRetry', async () => {
      // Setup mock since it wasn't added to the shared mock storage
      storageServiceMock.clearNotionStateWithRetry = vi.fn().mockResolvedValue('cleared3');
      await actualTabServiceDeps.clearNotionStateWithRetry('urlRetry', { opt: 1 });
      expect(storageServiceMock.clearNotionStateWithRetry).toHaveBeenCalledWith('urlRetry', {
        opt: 1,
      });
    });

    test('setSavedPageData maps to StorageService.setSavedPageData', async () => {
      // Phase B dirty tracking 會 wrap setSavedPageData，
      // 驗證底層 storage 收到原始 args。
      await actualTabServiceDeps.setSavedPageData('url5', { data: 1 });
      expect(underlyingStorageMocks.setSavedPageData).toHaveBeenCalledWith('url5', { data: 1 });
    });

    function resolveDirtyTrackedStorageMethod(methodName) {
      switch (methodName) {
        case 'savePageDataAndHighlights': {
          return {
            invoke: (...args) => storageServiceMock.savePageDataAndHighlights(...args),
            underlyingMock: underlyingStorageMocks.savePageDataAndHighlights,
          };
        }
        case 'updateHighlights': {
          return {
            invoke: (...args) => storageServiceMock.updateHighlights(...args),
            underlyingMock: underlyingStorageMocks.updateHighlights,
          };
        }
        case 'setSavedPageData': {
          return {
            invoke: (...args) => storageServiceMock.setSavedPageData(...args),
            underlyingMock: underlyingStorageMocks.setSavedPageData,
          };
        }
        case 'clearPageState': {
          return {
            invoke: (...args) => storageServiceMock.clearPageState(...args),
            underlyingMock: underlyingStorageMocks.clearPageState,
          };
        }
        case 'clearNotionState': {
          return {
            invoke: (...args) => storageServiceMock.clearNotionState(...args),
            underlyingMock: underlyingStorageMocks.clearNotionState,
          };
        }
        default: {
          throw new Error(`Unsupported dirty-tracked storage method: ${methodName}`);
        }
      }
    }

    async function expectDirtyTrackingForward({ methodName, args }) {
      const { invoke, underlyingMock } = resolveDirtyTrackedStorageMethod(methodName);
      markDriveDirtyMock.mockClear();
      await invoke(...args);
      expect(underlyingMock).toHaveBeenCalledWith(...args);
      expect(markDriveDirtyMock).toHaveBeenCalled();
    }

    // eslint-disable-next-line jest/expect-expect -- assertions live in expectDirtyTrackingForward.
    test.each([
      [
        'savePageDataAndHighlights',
        {
          methodName: 'savePageDataAndHighlights',
          args: ['url', { page: 1 }, [1, 2]],
        },
      ],
      ['updateHighlights', { methodName: 'updateHighlights', args: ['url', ['h1']] }],
      ['setSavedPageData', { methodName: 'setSavedPageData', args: ['url', { data: 1 }] }],
      ['clearPageState', { methodName: 'clearPageState', args: ['url-to-clear'] }],
      [
        'clearNotionState',
        { methodName: 'clearNotionState', args: ['url-clear-notion', { expectedPageId: 'p1' }] },
      ],
    ])('%s dirty tracking wrapper forwards and marks drive dirty', async (_label, scenario) => {
      await expectDirtyTrackingForward(scenario);
    });
  });

  describe('Drive Auto Sync Alarm', () => {
    const scheduledTime = Date.UTC(2026, 3, 28, 8, 30, 0);
    const expectedAlarmFiredAt = new Date(scheduledTime).toISOString();

    it('listens to DRIVE_AUTO_SYNC_ALARM and calls runAutoUpload', async () => {
      const { alarmCallback, driveAutoSyncMock } = await loadDriveAutoSyncAlarmCallback(
        vi.fn().mockResolvedValue()
      );
      await alarmCallback({ name: 'drive-auto-sync', scheduledTime });

      expect(driveAutoSyncMock.runAutoUpload).toHaveBeenCalledWith({
        alarmFiredAt: expectedAlarmFiredAt,
      });
    });

    it('logs error when runAutoUpload fails', async () => {
      const { alarmCallback } = await loadDriveAutoSyncAlarmCallback(
        vi.fn().mockRejectedValue(new Error('auto upload broke'))
      );
      await alarmCallback({ name: 'drive-auto-sync', scheduledTime });
      // wait for promise rejection to propagate
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockLogger.error).toHaveBeenCalledWith(
        '[Alarm] Drive 自動同步失敗',
        expect.objectContaining({ reason: 'auto upload broke' })
      );
    });

    it('loads alarm callback without startup recovery warning from incomplete chrome mock', async () => {
      await loadDriveAutoSyncAlarmCallback(vi.fn().mockResolvedValue());
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(mockLogger.warn).not.toHaveBeenCalledWith(
        '[Background] ensureDriveAutoSyncAlarm failed',
        expect.anything()
      );
    });
  });
});
