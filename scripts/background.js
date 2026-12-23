/**
 * Notion Smart Clipper - Background Script
 * Refactored for modular service orchestration
 */

/* global chrome, Logger */

// Import Utils
import './utils/Logger.js'; // Side-effect import to register self.Logger

import { normalizeUrl, computeStableUrl } from './utils/urlUtils.js';
import { getActiveNotionToken } from './utils/notionAuth.js';

// Import Services
import { StorageService } from './background/services/StorageService.js';
import { StorageMigrationScanner } from './background/services/StorageMigrationScanner.js';
import { NotionService } from './background/services/NotionService.js';
import {
  InjectionService,
  isRestrictedInjectionUrl,
  isRecoverableInjectionError,
} from './background/services/InjectionService.js';
import { PageContentService } from './background/services/PageContentService.js';
import { TabService } from './background/services/TabService.js';
import { DriveWriteCoordinator } from './background/services/DriveWriteCoordinator.js';
import { MigrationService } from './background/services/MigrationService.js';
import {
  AccountGatedDestinationEntitlementProvider,
  LocalDestinationProfileRepository as LocalDestinationProfileRepo,
} from './destinations/ProfileStore.js';
import { ProfileResolver } from './destinations/ProfileResolver.js';

// Import Handlers
import { MessageHandler } from './background/handlers/MessageHandler.js';
import { createSaveHandlers } from './background/handlers/saveHandlers.js';
import { createHighlightHandlers } from './background/handlers/highlightHandlers.js';
import { createMigrationHandlers } from './background/handlers/migrationHandlers.js';
import { createLogHandlers } from './background/handlers/logHandlers.js';
import { createNotionHandlers } from './background/handlers/notionHandlers.js';
import { createSidepanelHandlers } from './background/handlers/sidepanelHandlers.js';
import { createAccountAuthHandler } from './background/handlers/accountAuthHandler.js';
import { createDriveSyncHandlers } from './background/handlers/driveSyncHandlers.js';
import { setBackgroundLifecycleTestSurface } from './background/backgroundLifecycleTestSurface.js';
import {
  DRIVE_AUTO_SYNC_ALARM,
  FREQUENCY_PERIOD_MINUTES,
  setupDriveAlarm,
} from './background/handlers/driveAlarmScheduler.js';
import { recoverPendingAutoSync, runAutoUpload } from './background/handlers/driveAutoSync.js';
import {
  DRIVE_SYNC_FREQUENCIES,
  DRIVE_SYNC_STORAGE_KEYS,
  markDriveDirty,
} from './auth/driveClient.js';
import { shouldShowUpdateNotification } from './background/utils/updateNotificationVersion.js';

const UPDATE_NOTIFICATION_WINDOW_WIDTH = 480;
const UPDATE_NOTIFICATION_WINDOW_HEIGHT = 560;

// ==========================================
// SERVICE INITIALIZATION
// ==========================================

const injectionService = new InjectionService({ logger: Logger });
const pageContentService = new PageContentService({
  injectionService,
  logger: Logger,
});
const driveWriteCoordinator = new DriveWriteCoordinator();
const storageService = new StorageService({ logger: Logger });
const migrationScanner = new StorageMigrationScanner({ logger: Logger });
const notionService = new NotionService({ logger: Logger });
const destinationProfileResolver = new ProfileResolver({
  repository: new LocalDestinationProfileRepo(),
  entitlementProvider: new AccountGatedDestinationEntitlementProvider(),
});
const accountAuthHandler = createAccountAuthHandler({ logger: Logger });

// Phase B Dirty Tracking：在 highlights / saved_state 的 canonical write path 後標記 dirty
// wrapper 涵蓋 save 與 clear 兩類寫入路徑；markDriveDirty 的錯誤會被記錄但不 rethrow，
// 避免 drive sync 的輔助寫入破壞使用者主要的 save/clear 操作。
// guard 確保在測試 mock 環境部分方法不存在時不會拋出。
function wrapWithDriveDirtyTracking(service, methodNames) {
  for (const methodName of methodNames) {
    if (typeof service[methodName] !== 'function') {
      continue;
    }
    const original = service[methodName].bind(service);
    service[methodName] = async function (...arguments_) {
      return driveWriteCoordinator.runExclusive(async () => {
        const result = await original(...arguments_);
        driveWriteCoordinator.noteWrite();
        try {
          await markDriveDirty();
        } catch (error) {
          Logger.warn('[Background] markDriveDirty failed during wrapper forward', {
            action: 'drive_dirty_tracking',
            methodName,
            reason: error instanceof Error ? error.message : String(error),
          });
        }
        return result;
      });
    };
  }
}

wrapWithDriveDirtyTracking(storageService, [
  'updateHighlights',
  'savePageDataAndHighlights',
  'setSavedPageData',
  'setUrlAlias',
  'removeSavedPageData',
  'clearPageState',
  'clearNotionState',
]);

// Initialize MessageHandler
const messageHandler = new MessageHandler({ logger: Logger });

// Create and Register Action Handlers
// Initialize TabService
const tabService = new TabService({
  logger: Logger,
  injectionService,
  normalizeUrl,
  computeStableUrl,
  getSavedPageData: url => storageService.getSavedPageData(url),
  isRestrictedUrl: isRestrictedInjectionUrl,
  isRecoverableError: isRecoverableInjectionError,
  // 新增驗證所需的依賴
  checkPageExists: (pageId, apiKey) => notionService.checkPageExists(pageId, { apiKey }),
  getApiKey: async () => {
    const result = await getActiveNotionToken();
    return result.token;
  },
  clearPageState: url => storageService.clearPageState(url),
  clearNotionState: (url, options) => storageService.clearNotionState(url, options),
  clearNotionStateWithRetry: (url, options) =>
    storageService.clearNotionStateWithRetry(url, options),
  setSavedPageData: (url, data) => storageService.setSavedPageData(url, data),
  driveWriteCoordinator,
  onPageStateWrite: () => driveWriteCoordinator.noteWrite(),
});

const migrationService = new MigrationService(storageService, tabService, injectionService);

// Create and Register Action Handlers
const actionHandlers = {
  ...createSaveHandlers({
    notionService,
    storageService,
    injectionService,
    pageContentService,
    tabService,
    migrationService,
    destinationProfileResolver,
  }),
  ...createHighlightHandlers({
    notionService,
    storageService,
    injectionService,
    tabService,
    migrationService,
  }),
  ...createMigrationHandlers({
    storageService,
    notionService,
    migrationService,
    migrationScanner,
  }),
  ...createLogHandlers(),
  ...createNotionHandlers({ notionService }),
  ...createSidepanelHandlers(),
  ...createDriveSyncHandlers({ driveWriteCoordinator }),
};

messageHandler.registerAll(actionHandlers);

const isNodeTestEnvironment = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';

// TEST_EXPOSURE_START
// Expose handlers for E2E testing (Development/Test only)
if (globalThis.self !== undefined) {
  Object.defineProperty(globalThis, 'actionHandlers', {
    configurable: true,
    enumerable: true,
    value: actionHandlers,
    writable: true,
  });
}
if (isNodeTestEnvironment) {
  setBackgroundLifecycleTestSurface({
    storageService,
    notionService,
    injectionService,
    pageContentService,
    tabService,
    accountAuthHandler,
    messageHandler,
    actionHandlers,
    handleExtensionUpdate,
    handleExtensionInstall,
    shouldShowUpdateNotification,
    showUpdateNotification,
  });
}
// TEST_EXPOSURE_END

// ==========================================
// LISTENERS SETUP
// ==========================================

messageHandler.setupListener();
tabService.setupListeners();
accountAuthHandler.setupListeners();

// ==========================================
// ALARM LISTENER（Phase B Drive Auto Sync）
// ==========================================

chrome.alarms.onAlarm.addListener(async alarm => {
  if (alarm.name === DRIVE_AUTO_SYNC_ALARM) {
    try {
      await runAutoUpload({ alarmFiredAt: new Date(alarm.scheduledTime).toISOString() });
    } catch (error) {
      Logger.error('[Alarm] Drive 自動同步失敗', {
        action: 'auto_sync',
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }
});

/**
 * 啟動時檢查 DRIVE_AUTO_SYNC_ALARM 是否存在且配置健康，不存在或漂移則依存儲頻率重建。
 *
 * Chrome alarms 通常會跨 service worker 重啟保留，但 extension update、
 * reinstall 或 `chrome.alarms.clear` 後可能會遺失。此函數作為防禦性恢復，
 * 確保使用者一旦啟用自動同步就不會因為這類邊界情境而失去排程。
 *
 * 健康判定邏輯：
 * 1. alarm 缺失 → 重建
 * 2. alarm 存在且 periodInMinutes 與當前 frequency 一致 → 保留
 * 3. alarm 存在但 periodInMinutes 不一致（漂移）→ 防禦性重建
 * 4. alarm 存在但缺少 periodInMinutes（異常）→ 防禦性重建
 *
 * @returns {Promise<void>}
 */
async function ensureDriveAutoSyncAlarm() {
  try {
    const stored = await chrome.storage.local.get(DRIVE_SYNC_STORAGE_KEYS.FREQUENCY);
    const frequency = stored[DRIVE_SYNC_STORAGE_KEYS.FREQUENCY] ?? 'off';
    if (frequency === 'off' || !DRIVE_SYNC_FREQUENCIES.includes(frequency)) {
      return;
    }

    const expectedPeriod = FREQUENCY_PERIOD_MINUTES[frequency];
    const existing = await chrome.alarms.get(DRIVE_AUTO_SYNC_ALARM);

    if (existing) {
      // 檢查 periodInMinutes 是否與當前 frequency 一致
      const isDrifted =
        !Number.isFinite(existing.periodInMinutes) || existing.periodInMinutes !== expectedPeriod;

      if (!isDrifted) {
        // alarm 完全健康，不需重建
        return;
      }

      Logger.warn('[Background] Drive auto sync alarm period drifted, rebuilding', {
        frequency,
        expectedPeriod,
        actualPeriod: existing.periodInMinutes,
      });
    }

    await setupDriveAlarm(frequency, { initialDelayInMinutes: 0.5 });
    Logger.info('[Background] Drive auto sync alarm restored on startup', { frequency });
  } catch (error) {
    Logger.warn('[Background] ensureDriveAutoSyncAlarm failed', {
      action: 'alarm_startup_recovery',
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}

async function recoverPendingDriveAutoSync() {
  try {
    await recoverPendingAutoSync();
  } catch (error) {
    Logger.warn('[Background] recover pending Drive auto sync failed', {
      action: 'auto_sync_pending_recovery',
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}

// Service worker 冷啟動時檢查一次；onStartup 則覆蓋瀏覽器重啟場景。
// 不使用 top-level await：部分 CommonJS 相容測試透過 require 載入 background.js 時
// 無法解析 top-level await；ensureDriveAutoSyncAlarm 內部已吞掉所有錯誤。
// eslint-disable-next-line unicorn/prefer-top-level-await
ensureDriveAutoSyncAlarm();
// eslint-disable-next-line unicorn/prefer-top-level-await
recoverPendingDriveAutoSync();
chrome.runtime.onStartup?.addListener(() => {
  ensureDriveAutoSyncAlarm();
  recoverPendingDriveAutoSync();
});

// ==========================================
// LIFECYCLE MANAGEMENT
// ==========================================

// Initialize the extension
chrome.runtime.onInstalled.addListener(details => {
  Logger.ready('[Lifecycle] Notion Smart Clipper extension ready');

  // 處理擴展更新
  if (details.reason === 'update') {
    handleExtensionUpdate(details.previousVersion);
  } else if (details.reason === 'install') {
    handleExtensionInstall();
  }
});

/**
 * 處理擴展更新
 *
 * @param {string} previousVersion - 舊版本號
 */
async function handleExtensionUpdate(previousVersion) {
  const currentVersion = chrome.runtime.getManifest().version;
  Logger.success('[Lifecycle] 擴展已更新', {
    previousVersion,
    currentVersion,
    action: 'handleExtensionUpdate',
  });

  // 檢查是否需要顯示更新說明
  if (shouldShowUpdateNotification(previousVersion, currentVersion)) {
    await showUpdateNotification(previousVersion, currentVersion);
  }
}

/**
 * 處理擴展安裝
 *
 * 首次安裝時開啟 onboarding tab，協助用戶完成初始設定。
 * 開啟失敗（如 chrome.tabs API 暫時不可用）時僅記錄 warn，不中斷安裝流程。
 */
async function handleExtensionInstall() {
  Logger.success('[Lifecycle] 擴展首次安裝', { action: 'handleExtensionInstall' });
  const onboardingUrl = chrome.runtime.getURL('pages/onboarding/onboarding.html');
  try {
    await chrome.tabs.create({ url: onboardingUrl });
  } catch (error) {
    Logger.warn('[Lifecycle] 開啟 onboarding tab 失敗', {
      action: 'handleExtensionInstall',
      error,
      reason: error?.message ?? String(error),
    });
  }
}

/**
 * 顯示更新通知小視窗
 *
 * 透過 URL 參數傳遞版本資訊，避免 sendMessage 競態條件。
 *
 * @param {string} previousVersion - 舊版本號
 * @param {string} currentVersion - 當前版本號
 */
async function showUpdateNotification(previousVersion, currentVersion) {
  try {
    const url = new URL(
      chrome.runtime.getURL('pages/update-notification/update-notification.html')
    );
    url.searchParams.set('prev', previousVersion);
    url.searchParams.set('curr', currentVersion);

    await chrome.windows.create({
      url: url.href,
      type: 'popup',
      width: UPDATE_NOTIFICATION_WINDOW_WIDTH,
      height: UPDATE_NOTIFICATION_WINDOW_HEIGHT,
      focused: true,
    });

    Logger.info('[Lifecycle] 已顯示更新通知視窗');
  } catch (error) {
    Logger.warn('[Lifecycle] 顯示更新通知失敗', { error, action: 'showUpdateNotification' });
  }
}
