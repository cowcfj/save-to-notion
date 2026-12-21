/**
 * @vitest-environment ./tests/native-esm/background/VitestBackgroundVmEnvironment.mjs
 */

let harness;
let loggerMock;
let background;
let chrome;

const installChromeMock = chromeMock => {
  globalThis.chrome = chromeMock;
  if (globalThis.window !== undefined) {
    globalThis.window.chrome = chromeMock;
  }
  if (globalThis.self !== undefined) {
    globalThis.self.chrome = chromeMock;
  }
};

const loadBackgroundTestSurface = async () => {
  harness.setupBackgroundEntrypointGlobals({ chrome, logger: loggerMock });
  return harness.unwrapTestExports(await harness.importBackgroundEntrypoint());
};

describe('Background Extension Lifecycle', () => {
  beforeAll(async () => {
    harness = await import('../../native-esm/background/backgroundLifecycleHarness.mjs');
    loggerMock = harness.makeLoggerMock();
    harness.registerBackgroundEntrypointMocks({
      logger: loggerMock,
      getActiveNotionToken: vi.fn(async () => ({ token: 'token' })),
    });
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    chrome = harness.makeDefaultChrome();
    chrome.storage.local.get.mockResolvedValue({ frequency: 'off' });
    globalThis.module = { exports: {} };
    installChromeMock(chrome);
    globalThis.Logger = loggerMock;
    globalThis.URL = URL;
    chrome.runtime.getManifest.mockReturnValue({ version: '2.8.1' });
    chrome.windows.create.mockResolvedValue({ id: 123 });
    chrome.tabs.sendMessage.mockResolvedValue({});
    chrome.tabs.get.mockResolvedValue({ status: 'complete' });
    background = await loadBackgroundTestSurface();
  });

  describe('handleExtensionUpdate', () => {
    test('應該記錄更新信息', async () => {
      await background.handleExtensionUpdate('2.7.3');
      expect(loggerMock.success).toHaveBeenCalledWith(
        '[Lifecycle] 擴展已更新',
        expect.objectContaining({ previousVersion: '2.7.3' })
      );
    });

    test('應該在重要更新時顯示通知', async () => {
      chrome.runtime.getManifest.mockReturnValue({ version: '2.8.0' });
      await background.handleExtensionUpdate('2.7.3');

      expect(chrome.windows.create).toHaveBeenCalled();
      expect(loggerMock.info).toHaveBeenCalledWith(expect.stringContaining('已顯示更新通知視窗'));
    });
  });

  describe('shouldShowUpdateNotification', () => {
    const setupUpdateTest = async (previousVersion, currentVersion) => {
      chrome.runtime.getManifest.mockReturnValue({ version: currentVersion });
      chrome.windows.create.mockClear();
      await background.handleExtensionUpdate(previousVersion);
    };

    test('應該正確處理主版本升級 (2.5.0 -> 3.0.0)', async () => {
      await setupUpdateTest('2.5.0', '3.0.0');
      expect(chrome.windows.create).toHaveBeenCalled();
    });

    test('應該正確處理次版本升級 (2.4.5 -> 2.5.0)', async () => {
      await setupUpdateTest('2.4.5', '2.5.0');
      expect(chrome.windows.create).toHaveBeenCalled();
    });

    test('應該正確處理降級 (3.0.0 -> 2.5.0)', async () => {
      await setupUpdateTest('3.0.0', '2.5.0');
      expect(chrome.windows.create).not.toHaveBeenCalled();
    });

    test('應該正確處理次版本降級 (2.5.0 -> 2.4.0)', async () => {
      await setupUpdateTest('2.5.0', '2.4.0');
      expect(chrome.windows.create).not.toHaveBeenCalled();
    });
  });

  describe('handleExtensionInstall', () => {
    test('應該記錄首次安裝信息', () => {
      background.handleExtensionInstall();
      expect(loggerMock.success).toHaveBeenCalledWith(
        '[Lifecycle] 擴展首次安裝',
        expect.anything()
      );
    });

    test('應該開啟 onboarding tab', () => {
      chrome.runtime.getURL.mockReturnValue(
        'chrome-extension://id/pages/onboarding/onboarding.html'
      );
      background.handleExtensionInstall();
      expect(chrome.runtime.getURL).toHaveBeenCalledWith('pages/onboarding/onboarding.html');
      expect(chrome.tabs.create).toHaveBeenCalledWith({
        url: 'chrome-extension://id/pages/onboarding/onboarding.html',
      });
    });

    test('開啟 onboarding tab 失敗時應記錄錯誤但不中斷安裝流程', async () => {
      chrome.runtime.getURL.mockReturnValue(
        'chrome-extension://id/pages/onboarding/onboarding.html'
      );
      chrome.tabs.create.mockRejectedValueOnce(new Error('tab_create_failed'));
      expect(() => background.handleExtensionInstall()).not.toThrow();
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(loggerMock.warn).toHaveBeenCalledWith(
        expect.stringContaining('開啟 onboarding tab 失敗'),
        expect.anything()
      );
    });
  });

  describe('showUpdateNotification', () => {
    test('應該創建更新通知視窗', async () => {
      chrome.runtime.getURL.mockReturnValue(
        'chrome-extension://id/pages/update-notification/update-notification.html'
      );

      await background.showUpdateNotification('2.7.3', '2.8.1');

      expect(chrome.windows.create).toHaveBeenCalledWith(
        expect.objectContaining({
          url: expect.stringContaining('update-notification.html?prev=2.7.3&curr=2.8.1'),
          type: 'popup',
        })
      );
    });

    test('應該處理錯誤', async () => {
      chrome.windows.create.mockRejectedValue(new Error('Failed'));
      await background.showUpdateNotification('2.7.3', '2.8.1');
      expect(loggerMock.warn).toHaveBeenCalledWith(
        expect.stringContaining('顯示更新通知失敗'),
        expect.anything()
      );
    });
  });
});
