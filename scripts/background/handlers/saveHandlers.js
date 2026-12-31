/**
 * Save Handlers
 *
 * 處理頁面保存、狀態檢查與相關導航操作。
 *
 * @module handlers/saveHandlers
 */

/* global chrome, Logger */

// resolveStorageUrl 已由 tabService.resolveTabUrl() 內部處理，此處不再需要直接匯入
import {
  validateInternalRequest,
  validateContentScriptRequest,
  isValidNotionUrl,
} from '../../utils/securityUtils.js';
import { sanitizeApiError } from '../../utils/ApiErrorSanitizer.js';
import { sanitizeUrlForLogging } from '../../utils/LogSanitizer.js';
import { buildHighlightBlocks } from '../utils/BlockBuilder.js';
import { parseArgsToContext } from '../../utils/Logger.js';
import {
  mergeHighlightsWithStyle,
  HIGHLIGHT_STYLE_OPTIONS,
} from '../utils/highlightStyleMerger.js';
import { ErrorHandler } from '../../utils/ErrorHandler.js';
import { CONTENT_QUALITY } from '../../config/shared/content.js';
import { ERROR_MESSAGES } from '../../config/messages/errorMessages.js';
import { RUNTIME_ACTIONS } from '../../config/shared/runtimeActions.js';
import { SAVE_STATUS_KINDS, createSaveStatusResponse } from '../../config/shared/saveStatus.js';
import { isRestrictedInjectionUrl } from '../services/InjectionService.js';
import { resolveSaveStatus } from '../services/SaveStatusCoordinator.js';
import {
  AccountGatedDestinationEntitlementProvider,
  DEFAULT_PROFILE_ID,
  LocalDestinationProfileRepository,
} from '../../destinations/ProfileStore.js';
import { ProfileResolver } from '../../destinations/ProfileResolver.js';
import { getActiveNotionToken, ensureNotionApiKey } from '../../utils/notionAuth.js';
import { DATA_SOURCE_KEYS } from '../../config/shared/storage.js';
import { getActiveTab } from './handlerUtils.js';
import { sendToastToTab, classifyErrorForToast } from './toastUtils.js';

const VALID_HIGHLIGHT_STYLE_KEYS = new Set(Object.keys(HIGHLIGHT_STYLE_OPTIONS));
const DEFAULT_HIGHLIGHT_CONTENT_STYLE = 'COLOR_SYNC';

const UNKNOWN_DESTINATION_PROFILE_ERROR_CODE = 'UNKNOWN_DESTINATION_PROFILE_ERROR';

// 保存目的地錯誤碼 → { fragments: 用於從錯誤訊息回推錯誤碼, message: 對應的使用者提示 }
const DESTINATION_PROFILE_ERRORS = {
  DESTINATION_PROFILE_NOT_FOUND: {
    fragments: ['找不到目的地'],
    message: '找不到指定的保存目的地，請重新整理後再試。',
  },
  DESTINATION_PROFILE_NOT_CONFIGURED: {
    fragments: ['尚未設定保存目標'],
    message: '尚未設定保存目的地，請先到設定頁完成設定。',
  },
  DESTINATION_PROFILE_NOT_ALLOWED: {
    fragments: ['不可使用', '數量上限'],
    message: '此保存目的地目前不可使用，請改用其他保存目標。',
  },
  [UNKNOWN_DESTINATION_PROFILE_ERROR_CODE]: {
    fragments: [],
    message: '保存目的地無法使用，請重新整理後再試。',
  },
};

const CLIENT_LOG_LEVELS = new Set(['log', 'info', 'warn', 'error', 'debug']);

// ============================================================================
// 內部輔助函數 (Local Helpers)
// ============================================================================

function getDestinationProfileErrorCode(error) {
  const explicitCode = typeof error?.code === 'string' ? error.code.trim().toUpperCase() : '';
  if (explicitCode) {
    return explicitCode;
  }

  const message = typeof error?.message === 'string' ? error.message : '';
  const matchedEntry = Object.entries(DESTINATION_PROFILE_ERRORS).find(([, { fragments }]) =>
    fragments.some(fragment => message.includes(fragment))
  );
  return matchedEntry?.[0] ?? UNKNOWN_DESTINATION_PROFILE_ERROR_CODE;
}

function formatDestinationProfileResolveError(error) {
  const code = getDestinationProfileErrorCode(error);
  const entry =
    DESTINATION_PROFILE_ERRORS[code] ??
    DESTINATION_PROFILE_ERRORS[UNKNOWN_DESTINATION_PROFILE_ERROR_CODE];
  return entry.message;
}

/**
 * 主動通知指定 tab 保存狀態已更新（混合式推播策略）
 * 使用保存時記錄的 activeTabId，避免儲存完成後重新查詢活動 tab 造成 race condition
 *
 * @param {number|undefined} activeTabId - 發起保存的 tab ID
 * @param {boolean} isSaved - 是否已保存
 */
function sendPageSaveHint(activeTabId, isSaved) {
  if (!activeTabId) {
    return;
  }
  if (!chrome.tabs?.sendMessage) {
    return;
  }
  chrome.tabs
    .sendMessage(activeTabId, { action: RUNTIME_ACTIONS.PAGE_SAVE_HINT, isSaved })
    .catch(() => {
      /* 忽略錯誤，由 storage.onChanged 兜底 */
    });
}

/**
 * 處理內容提取結果
 *
 * @param {object} rawResult - 注入腳本返回的原始結果
 * @param {Array} highlights - 標註數據
 * @param {string} [highlightContentStyle='COLOR_SYNC'] - Notion 同步樣式設定（'COLOR_SYNC' | 'COLOR_TEXT' | 'BOLD' | 'NONE'）
 * @returns {object} 處理後的內容結果 { title, blocks, siteIcon, coverImage }
 */
export function processContentResult(rawResult, highlights, highlightContentStyle = 'COLOR_SYNC') {
  // 正規化所有欄位，確保不修改原始輸入
  const title = getContentResultTitle(rawResult);
  const siteIcon = getNullableContentField(rawResult, 'siteIcon');
  const coverImage = getNullableContentField(rawResult, 'coverImage');
  const blocks = cloneContentBlocks(rawResult);

  // 將標註樣式合併到原文 blocks（首次保存時生效）
  const mergedBlocks = mergeHighlightsWithStyle(blocks, highlights, highlightContentStyle);

  // 添加標註區塊
  appendHighlightBlocks(mergedBlocks, highlights);

  return { title, blocks: mergedBlocks, siteIcon, coverImage, highlightContentStyle };
}

function getContentResultTitle(rawResult) {
  return rawResult?.title || CONTENT_QUALITY.DEFAULT_PAGE_TITLE;
}

function getNullableContentField(rawResult, fieldName) {
  return rawResult?.[fieldName] ?? null;
}

function cloneContentBlocks(rawResult) {
  return Array.isArray(rawResult?.blocks) ? [...rawResult.blocks] : [];
}

function appendHighlightBlocks(blocks, highlights) {
  if (!Array.isArray(highlights) || highlights.length === 0) {
    return;
  }

  blocks.push(...buildHighlightBlocks(highlights));
}

/**
 * 統一處理錯誤回應
 *
 * @param {object} result - 操作結果
 * @param {Function} sendResponse - 回應函數
 * @param {number} [activeTabId] - 發起操作的 tab ID（用於推送 toast）
 */
function sendErrorResponse(result, sendResponse, activeTabId) {
  const errorCode = typeof result.errorCode === 'string' ? result.errorCode : undefined;
  const patternMessage = errorCode ? ERROR_MESSAGES.PATTERNS[errorCode] : undefined;
  warnMissingErrorPattern(errorCode, patternMessage);

  sendResponse({
    ...result,
    error: buildErrorResponseMessage(result, patternMessage),
  });

  sendErrorToast(errorCode, activeTabId);
}

function warnMissingErrorPattern(errorCode, patternMessage) {
  if (!errorCode || patternMessage !== undefined) {
    return;
  }

  Logger.warn('Missing error pattern for errorCode', {
    action: 'sendErrorResponse',
    errorCode,
  });
}

function buildErrorResponseMessage(result, patternMessage) {
  const userMessage = patternMessage ?? ErrorHandler.formatUserMessage(result.error);
  return `${userMessage}${formatErrorPhaseInfo(result.details)}`;
}

function formatErrorPhaseInfo(details) {
  return details?.phase ? ` (在 ${details.phase} 階段)` : '';
}

function sendErrorToast(errorCode, activeTabId) {
  const toastKey = classifyErrorForToast(errorCode);
  if (!toastKey) {
    return;
  }

  sendToastToTab(activeTabId, toastKey, 'error');
}

function _validateCheckPageStatusSender(sender) {
  const isContentScript = Boolean(sender.tab);
  return isContentScript ? validateContentScriptRequest(sender) : validateInternalRequest(sender);
}

async function _resolveStatusTab(sender) {
  let activeTab = sender.tab;
  if (!activeTab?.url) {
    activeTab = await getActiveTab();
  }
  return activeTab;
}

function buildSaveSuccessStatus(savedData, extra = {}) {
  return createSaveStatusResponse({
    statusKind: SAVE_STATUS_KINDS.SAVED,
    stableUrl: extra.stableUrl,
    savedData,
    extra,
  });
}

function getExtractionErrorMessage(result) {
  if (!result || result.extractionStatus === 'failed') {
    return ERROR_MESSAGES.USER_MESSAGES.CONTENT_EXTRACTION_FAILED;
  }
  return result.title
    ? ERROR_MESSAGES.USER_MESSAGES.CONTENT_BLOCKS_MISSING
    : ERROR_MESSAGES.USER_MESSAGES.CONTENT_TITLE_MISSING;
}

function buildCreatePageOptions(params) {
  const { normUrl, dataSourceId, dataSourceType, contentResult } = params;
  return {
    title: contentResult.title,
    pageUrl: normUrl,
    dataSourceId,
    dataSourceType,
    blocks: contentResult.blocks,
    siteIcon: contentResult.siteIcon,
    coverImage: contentResult.coverImage,
  };
}

function shouldCreatePageForDestination(savedData, destinationProfile) {
  if (!savedData?.notionPageId) {
    return true;
  }

  return !isSavedDestinationProfile(savedData, destinationProfile);
}

function isSavedDestinationProfile(savedData, destinationProfile) {
  const effectiveSavedDestinationId = savedData.destinationProfileId ?? DEFAULT_PROFILE_ID;
  return !destinationProfile?.id || effectiveSavedDestinationId === destinationProfile.id;
}

function createdPageMapping(contentResult, result, destinationProfile) {
  return {
    notionPageId: result.pageId,
    notionUrl: result.url,
    title: contentResult.title,
    savedAt: Date.now(),
    lastVerifiedAt: Date.now(),
    destinationProfileId: destinationProfile?.id ?? null,
  };
}

function buildLegacyManagedSaveRecoveryStatus(savedData, stableUrl) {
  const hasPreviousPage = Boolean(savedData?.notionPageId);
  return {
    ...createSaveStatusResponse({
      statusKind: hasPreviousPage ? SAVE_STATUS_KINDS.UNVERIFIED_SAVED : SAVE_STATUS_KINDS.UNSAVED,
      stableUrl,
      savedData,
      extra: {
        legacyManagedSaveRecovery: {
          operationId: savedData.managedOperationId,
          targetProfileId: savedData.managedOperationProfileId,
          hasPreviousPage,
        },
      },
    }),
    canSave: false,
    canSyncHighlights: false,
  };
}

function hasPendingLegacyManagedSave(savedData) {
  return Boolean(
    savedData?.managedOperationId &&
    (!savedData.notionPageId || savedData.managedOperationProfileId)
  );
}

function sendUnknownSaveResponse(sendResponse) {
  sendResponse({
    success: false,
    errorCode: 'MANAGED_SAVE_UNKNOWN',
    error: ERROR_MESSAGES.PATTERNS.MANAGED_SAVE_UNKNOWN,
  });
}

function matchesPendingLegacyManagedSave(current, expected) {
  return Boolean(
    hasPendingLegacyManagedSave(current) &&
    current?.managedOperationId === expected?.managedOperationId &&
    current?.managedOperationProfileId === expected?.managedOperationProfileId
  );
}

function getNotionPageIdFromUrl(notionPageUrl) {
  if (!isValidNotionUrl(notionPageUrl)) {
    return null;
  }
  const url = new URL(notionPageUrl);
  if (url.username || url.password || url.port) {
    return null;
  }
  const match =
    url.pathname.match(/[/-]([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i) ||
    url.pathname.match(/[/-]([0-9a-f]{32})\/?$/i);
  return match?.[1].replaceAll('-', '').toLowerCase() ?? null;
}

function trimLegacyRecoveryField(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeLegacyRecoveryRequest(request, normUrl) {
  const source = request ?? {};
  const operationId = trimLegacyRecoveryField(source.operationId);
  const targetProfileId = trimLegacyRecoveryField(source.targetProfileId);
  const profileId = trimLegacyRecoveryField(source.profileId);
  if (
    !source.stableUrl ||
    source.stableUrl !== normUrl ||
    !operationId ||
    !profileId ||
    !['bind', 'create'].includes(source.mode)
  ) {
    return null;
  }
  return { ...source, operationId, targetProfileId, profileId };
}

function getLegacyRecoveryValidationError(request, boundPageId) {
  if (request.mode === 'bind' && !boundPageId) {
    return 'INVALID_NOTION_PAGE_URL';
  }
  if (request.mode === 'create' && request.acknowledgeDuplicateRisk !== true) {
    return 'DUPLICATE_RISK_ACKNOWLEDGEMENT_REQUIRED';
  }
  return null;
}

function matchesLegacyRecoveryRequest(current, request) {
  return (
    current?.managedOperationId === request.operationId &&
    (current?.managedOperationProfileId ?? '') === request.targetProfileId &&
    hasPendingLegacyManagedSave(current)
  );
}

function sendLegacyRecoveryResult(result, sendResponse) {
  const { update, createResult, destinationProfile, activeTab } = result;
  if (!update) {
    if (createResult) {
      sendResponse({
        success: false,
        errorCode: createResult.errorCode || 'MANAGED_SAVE_UNKNOWN',
        error: createResult.error,
      });
      return;
    }
    sendResponse({ success: false, errorCode: 'LEGACY_MANAGED_SAVE_STALE' });
    return;
  }

  sendResponse({
    success: true,
    notionPageId: update.notionPageId,
    notionUrl: update.notionUrl,
    ...(createResult?.appendResult?.success === false && { partial: true }),
    destinationProfileId: destinationProfile.id,
    destinationProfileName: destinationProfile.name,
  });
  sendPageSaveHint(activeTab.id, true);
}

function validateOpenNotionPageRequest(sender, request, sendResponse) {
  const validationError = validateInternalRequest(sender);
  if (validationError) {
    Logger.warn('安全性阻擋', {
      action: 'openNotionPage',
      reason: 'invalid_internal_request',
      error: validationError.error,
      senderId: sender?.id,
      origin: sender?.origin,
    });
    sendResponse(validationError);
    return null;
  }

  const pageUrl = request.url;
  if (!pageUrl) {
    sendResponse({
      success: false,
      error: ERROR_MESSAGES.USER_MESSAGES.MISSING_URL,
    });
    return null;
  }

  return { pageUrl };
}

function resolveNotionUrlForSavedData(savedData) {
  if (!savedData?.notionPageId) {
    return null;
  }

  let notionUrl = savedData.notionUrl;
  if (!notionUrl && savedData.notionPageId) {
    notionUrl = `https://www.notion.so/${savedData.notionPageId.replaceAll('-', '')}`;
    Logger.log('為頁面生成 Notion URL', {
      action: 'generateNotionUrl',
      notionUrl: sanitizeUrlForLogging(notionUrl),
    });
  }

  return notionUrl;
}

async function openResolvedNotionPage(notionUrl, sendResponse) {
  if (!isValidNotionUrl(notionUrl)) {
    Logger.error('非法 Notion URL 被阻擋', {
      action: 'openNotionPage',
      notionUrl: sanitizeUrlForLogging(notionUrl),
    });
    sendResponse({
      success: false,
      error: ERROR_MESSAGES.USER_MESSAGES.NOTION_DOMAIN_ONLY,
    });
    return;
  }

  const tab = await chrome.tabs.create({ url: notionUrl });
  Logger.log('成功在分頁中打開 Notion 頁面', {
    action: 'openNotionPage',
    notionUrl: sanitizeUrlForLogging(notionUrl),
  });
  sendResponse({ success: true, tabId: tab.id, notionUrl });
}

function createDefaultDestinationProfileResolver() {
  return new ProfileResolver({
    repository: new LocalDestinationProfileRepository(),
    entitlementProvider: new AccountGatedDestinationEntitlementProvider(),
  });
}

function getProvidedDestinationProfileResolver(services) {
  return services.destinationProfileResolver || services.destinationProfileService || null;
}

function hasExplicitDestinationProfileDependency(services) {
  return (
    Object.hasOwn(services, 'destinationProfileResolver') ||
    Object.hasOwn(services, 'destinationProfileService')
  );
}

function resolveDestinationProfileResolver(services) {
  const providedResolver = getProvidedDestinationProfileResolver(services);
  if (providedResolver) {
    return providedResolver;
  }

  return hasExplicitDestinationProfileDependency(services)
    ? null
    : createDefaultDestinationProfileResolver();
}

function logDeletionCleanupUrlFallback(fallbackUrl, error) {
  Logger.warn('重新解析刪除清理 URL 失敗，回退至既有路徑', {
    action: 'checkPageStatus',
    operation: 'resolveDeletionCleanupUrl',
    hasFallbackUrl: Boolean(fallbackUrl),
    error,
  });
}

function logInvalidSavePageRequest(sender, validationError) {
  Logger.warn('安全性阻擋', {
    action: 'savePage',
    reason: 'invalid_internal_request',
    error: validationError.error,
    senderId: sender?.id,
    origin: sender?.origin,
  });
}

function sendRestrictedPageResponse(pageUrl, sendResponse, options = {}) {
  if (options.log) {
    Logger.warn('受限頁面無法保存', {
      action: 'savePage',
      hasPageUrl: Boolean(pageUrl),
      result: 'blocked',
      reason: 'restricted_url',
    });
  }

  sendResponse({
    success: false,
    error: ERROR_MESSAGES.USER_MESSAGES.SAVE_NOT_SUPPORTED_RESTRICTED_PAGE,
  });
}

function logInvalidContentScriptSaveRequest(
  sender,
  validationError,
  actionName = 'SAVE_PAGE_FROM_RAIL'
) {
  Logger.warn('安全性阻擋', {
    action: actionName,
    reason: 'invalid_content_script_request',
    error: validationError.error,
    senderId: sender?.id,
    tabId: sender?.tab?.id,
    result: 'blocked',
  });
}

function validateContentScriptActiveTab(activeTab, sendResponse) {
  if (isContentScriptActiveTabUsable(activeTab)) {
    return activeTab;
  }

  sendNoActiveTabResponse(sendResponse);
  return null;
}

function isContentScriptActiveTabUsable(activeTab) {
  return Boolean(activeTab && typeof activeTab.url === 'string' && activeTab.url.trim().length > 0);
}

function sendNoActiveTabResponse(sendResponse) {
  sendResponse({
    success: false,
    error: ErrorHandler.formatUserMessage(ERROR_MESSAGES.TECHNICAL.NO_ACTIVE_TAB),
  });
}

function getContentExtractionValidation(result) {
  const normalizedResult = result ?? {};
  const blocks = normalizedResult.blocks;

  return {
    result,
    hasResult: Boolean(result),
    extractionStatus: normalizedResult.extractionStatus ?? 'missing',
    hasTitle: Boolean(normalizedResult.title),
    hasBlocks: Array.isArray(blocks),
    blocksCount: Array.isArray(blocks) ? blocks.length : 0,
    extractionError: normalizedResult.error ?? null,
  };
}

function isSuccessfulContentExtraction(validation) {
  return [
    validation.extractionStatus === 'success',
    validation.hasTitle,
    validation.hasBlocks,
  ].every(Boolean);
}

function logInvalidContentExtraction(activeTab, validation) {
  Logger.error('內容提取結果驗證失敗', {
    action: 'validateContent',
    hasResult: validation.hasResult,
    extractionStatus: validation.extractionStatus,
    hasTitle: validation.hasTitle,
    hasBlocks: validation.hasBlocks,
    blocksCount: validation.blocksCount,
    extractionError: validation.extractionError,
    hasPageUrl: Boolean(activeTab.url),
  });
}

function normalizeHighlightContentStyle(storedStyle) {
  if (typeof storedStyle !== 'string') {
    return DEFAULT_HIGHLIGHT_CONTENT_STYLE;
  }

  return VALID_HIGHLIGHT_STYLE_KEYS.has(storedStyle)
    ? storedStyle
    : DEFAULT_HIGHLIGHT_CONTENT_STYLE;
}

function shouldLookupOriginalSavedData({ savedData, migrated, hasStableUrl }) {
  return [!savedData, !migrated, hasStableUrl].every(Boolean);
}

function applyCreatedPageSuccessStatus(result, params) {
  const { normUrl, contentResult, destinationProfile } = params;
  result.imageCount = contentResult.blocks.filter(block => block.type === 'image').length;
  result.blockCount = contentResult.blocks.length;
  result.created = true;
  result.title = contentResult.title;
  Object.assign(
    result,
    buildSaveSuccessStatus(
      {
        notionPageId: result.pageId,
        notionUrl: result.url,
        title: contentResult.title,
      },
      {
        url: result.url,
        pageId: result.pageId,
        notionPageId: result.pageId,
        stableUrl: normUrl,
        destinationProfileId: destinationProfile?.id,
        destinationProfileName: destinationProfile?.name,
      }
    )
  );
}

function applyExistingPageSuccessStatus(result, savedData, extra) {
  const { stableUrl, destinationProfile, title, type, highlights, contentResult } = extra;
  if (type === 'highlight') {
    result.highlightCount = highlights.length;
    result.highlightsUpdated = true;
    result.title = title;
  } else {
    result.imageCount = contentResult.blocks.filter(block => block.type === 'image').length;
    result.blockCount = contentResult.blocks.length;
    result.updated = true;
    result.title = title;
  }
  Object.assign(
    result,
    buildSaveSuccessStatus(
      {
        ...savedData,
        title,
      },
      {
        url: savedData.notionUrl,
        pageId: savedData.notionPageId,
        notionPageId: savedData.notionPageId,
        stableUrl,
        destinationProfileId: destinationProfile?.id,
        destinationProfileName: destinationProfile?.name,
      }
    )
  );
}

async function loadHighlightContentStyle() {
  try {
    const syncConfig = await chrome.storage.sync.get({
      highlightContentStyle: DEFAULT_HIGHLIGHT_CONTENT_STYLE,
    });
    return normalizeHighlightContentStyle(syncConfig?.highlightContentStyle);
  } catch (error) {
    Logger.warn('讀取同步樣式失敗，使用預設值', {
      action: 'getHighlightContentStyle',
      error: error?.message ?? error,
    });
    return DEFAULT_HIGHLIGHT_CONTENT_STYLE;
  }
}

// ============================================================================
// 工廠函數
// ============================================================================

/**
 * 創建 Save Handlers
 *
 * @param {object} services - 服務實例集合
 * @returns {object} 處理函數映射
 */
export function createSaveHandlers(services) {
  const {
    notionService,
    storageService,
    injectionService,
    pageContentService,
    tabService,
    migrationService, // Added MigrationService
  } = services;
  const destinationProfileResolver = resolveDestinationProfileResolver(services);

  if (
    typeof tabService?.confirmRemotePageMissing !== 'function' ||
    typeof tabService?.resetRemotePageMissingState !== 'function'
  ) {
    throw new TypeError(
      'createSaveHandlers requires tabService.confirmRemotePageMissing and resetRemotePageMissingState functions'
    );
  }

  /**
   * 連續不存在確認：false/false 才允許清理
   * 委託 TabService，確保背景自動同步與 Popup 查詢共用同一套狀態。
   *
   * @param {string|null|undefined} notionPageId
   * @param {boolean|null} exists
   * @returns {{ shouldDelete: boolean, deletionPending: boolean }}
   */
  function resolveDeletionConfirmation(notionPageId, exists) {
    if (exists === false) {
      return tabService.confirmRemotePageMissing(notionPageId);
    }

    return tabService.resetRemotePageMissingState(notionPageId);
  }

  async function clearNotionStateWithCanonicalPath(pageUrl, source, expectedPageId) {
    return await storageService.clearNotionStateWithRetry(pageUrl, { source, expectedPageId });
  }

  async function resolveDeletionCleanupUrl(activeTab, fallbackUrl) {
    const tabId = activeTab?.id;
    const tabUrl = activeTab?.url || fallbackUrl;

    if (!canResolveDeletionCleanupUrl(tabId, tabUrl)) {
      return fallbackUrl;
    }

    try {
      const refreshed = await tabService.resolveTabUrl(tabId, tabUrl);
      return refreshed?.stableUrl || fallbackUrl;
    } catch (error) {
      logDeletionCleanupUrlFallback(fallbackUrl, error);
      return fallbackUrl;
    }
  }

  function canResolveDeletionCleanupUrl(tabId, tabUrl) {
    return Boolean(tabId && tabUrl && typeof tabService.resolveTabUrl === 'function');
  }

  async function resolveDestinationProfile(request, sendResponse, config) {
    if (!destinationProfileResolver) {
      sendResponse({
        success: false,
        error: '保存目的地服務無法使用，請重新整理後再試。',
      });
      return null;
    }

    try {
      return await destinationProfileResolver.resolveProfileForSave(request?.profileId);
    } catch (error) {
      const errorCode = getDestinationProfileErrorCode(error);
      const legacyId = config.notionDataSourceId || config.notionDatabaseId;
      // 尚未建立任何目標時，沿用 direct 初次設定的提示順序（憑證、保存目標）。
      if (!request?.profileId && errorCode === 'DESTINATION_PROFILE_NOT_CONFIGURED') {
        return {
          id: DEFAULT_PROFILE_ID,
          name: '預設',
          notionDataSourceId: legacyId,
          notionDataSourceType: config.notionDataSourceType === 'page' ? 'page' : 'database',
        };
      }

      const safeError = sanitizeApiError(error, 'resolveDestinationProfile');
      Logger.warn('解析保存目的地失敗', {
        action: 'resolveDestinationProfile',
        errorCode,
        error: safeError,
      });
      sendResponse({
        success: false,
        error: formatDestinationProfileResolveError(error),
        errorCode,
      });
      return null;
    }
  }

  /**
   * 驗證請求並獲取配置
   *
   * @param {object} sender - 請求發送者
   * @param {Function} sendResponse - 回應函數
   * @param {object} request - 保存請求
   * @returns {Promise<object|null>} 配置對象或 null
   */
  async function validateRequestAndGetConfig(sender, sendResponse, request) {
    const validationError = validateInternalRequest(sender);
    if (validationError) {
      logInvalidSavePageRequest(sender, validationError);
      sendResponse(validationError);
      return null;
    }

    const activeTab = await getActiveTab();

    if (isRestrictedInjectionUrl(activeTab.url)) {
      sendRestrictedPageResponse(activeTab.url, sendResponse, { log: true });
      return null;
    }

    return loadSaveConfig(activeTab, request, sendResponse);
  }

  async function loadSaveConfig(activeTab, request, sendResponse) {
    const config = await storageService.getConfig(DATA_SOURCE_KEYS);
    const destinationProfile = await resolveDestinationProfile(request, sendResponse, config);
    if (!destinationProfile) {
      return null;
    }
    const { token: apiKey } = await getActiveNotionToken();
    if (!apiKey) {
      sendResponse({
        success: false,
        error: ErrorHandler.formatUserMessage(ERROR_MESSAGES.TECHNICAL.MISSING_API_KEY),
      });
      return null;
    }
    if (!destinationProfile.notionDataSourceId) {
      sendResponse({
        success: false,
        errorCode: 'DESTINATION_PROFILE_NOT_CONFIGURED',
        error: DESTINATION_PROFILE_ERRORS.DESTINATION_PROFILE_NOT_CONFIGURED.message,
      });
      return null;
    }
    return {
      activeTab,
      destinationProfile,
      explicitProfileId:
        request?.explicitProfileSelection === true &&
        typeof request?.profileId === 'string' &&
        request.profileId.trim()
          ? request.profileId.trim()
          : null,
      apiKey,
      dataSourceId: destinationProfile.notionDataSourceId,
      dataSourceType: destinationProfile.notionDataSourceType,
    };
  }

  /**
   * 驗證 Toolbar (Content Script) 請求並獲取配置
   * 邏輯與 validateRequestAndGetConfig 相同，但使用 Content Script 安全性驗證，
   * 且 activeTab 從 sender.tab 獲取（而非查詢活動標籤頁）。
   *
   * @param {object} sender - 請求發送者
   * @param {Function} sendResponse - 回應函數
   * @param {string} [actionName] - 動作名稱，預設為 'SAVE_PAGE_FROM_RAIL'
   * @returns {Promise<object|null>} 配置對象或 null
   */
  async function _validateContentScriptSaveRequestAndGetConfig(
    sender,
    sendResponse,
    actionName = 'SAVE_PAGE_FROM_RAIL'
  ) {
    // Content Script 安全性驗證
    const validationError = validateContentScriptRequest(sender);
    if (validationError) {
      logInvalidContentScriptSaveRequest(sender, validationError, actionName);
      sendResponse(validationError);
      return null;
    }

    const activeTab = validateContentScriptActiveTab(sender.tab, sendResponse);
    if (!activeTab) {
      return null;
    }

    if (isRestrictedInjectionUrl(activeTab.url)) {
      sendRestrictedPageResponse(activeTab.url, sendResponse);
      return null;
    }

    return loadSaveConfig(activeTab, {}, sendResponse);
  }

  /**
   * 解析頁面數據與回退查詢
   *
   * @param {object} activeTab - 活動標籤頁
   * @returns {Promise<object>} 解析結果
   */
  async function resolvePageData(activeTab) {
    const {
      stableUrl: normUrl,
      originalUrl,
      migrated,
      hasStableUrl,
    } = await tabService.resolveTabUrl(activeTab.id, activeTab.url || '', migrationService);

    let savedData = await storageService.getSavedPageData(normUrl);
    let resolvedUrl = normUrl;

    if (shouldLookupOriginalSavedData({ savedData, migrated, hasStableUrl })) {
      const originalData = await storageService.getSavedPageData(originalUrl);
      if (originalData) {
        savedData = originalData;
        resolvedUrl = originalUrl;
      }
    }

    return { savedData, normUrl, originalUrl, resolvedUrl, migrated };
  }

  /**
   * 提取並驗證頁面內容
   *
   * @param {object} activeTab - 活動標籤頁
   * @param {Function} sendResponse - 回應函數
   * @returns {Promise<object|null>} 提取結果或 null
   */
  async function extractPageContent(activeTab, sendResponse) {
    await injectionService.injectHighlighter(activeTab.id);
    const highlights = await injectionService.collectHighlights(activeTab.id);

    Logger.log('收集到的標註數據', { action: 'collectHighlights', count: highlights.length });

    const result = await extractContentSafely(activeTab.id);
    const validation = getContentExtractionValidation(result);

    if (isSuccessfulContentExtraction(validation)) {
      return { result, highlights };
    }

    logInvalidContentExtraction(activeTab, validation);
    sendResponse({ success: false, error: getExtractionErrorMessage(result) });
    return null;
  }

  async function extractContentSafely(tabId) {
    try {
      const result = await pageContentService.extractContent(tabId);
      Logger.log('內容提取成功', { action: 'extractContent' });
      return result;
    } catch (error) {
      Logger.error('內容提取發生異常', {
        action: 'extractContent',
        error: error?.message ?? error,
        stack: error?.stack,
      });
      return null;
    }
  }

  async function recordUrlAlias(originalUrl, normUrl) {
    if (!originalUrl || originalUrl === normUrl) {
      return;
    }
    await storageService.setUrlAlias(originalUrl, normUrl).catch(error => {
      Logger.warn('設定 URL alias 失敗（不影響主流程）', {
        action: 'setUrlAlias',
        error: error?.message ?? error,
      });
    });
  }

  async function removeStaleOriginalSavedData(originalUrl, normUrl, pageId) {
    if (!originalUrl || originalUrl === normUrl) {
      return;
    }
    const staleData = await storageService.getSavedPageData(originalUrl);
    if (staleData && !hasPendingLegacyManagedSave(staleData) && staleData.notionPageId !== pageId) {
      await storageService.removeSavedPageData(originalUrl).catch(error => {
        Logger.warn('清除 originalUrl 舊 savedData 失敗（不影響主流程）', {
          action: 'cleanStaleOriginalUrl',
          error: error?.message ?? error,
        });
      });
    }
  }

  async function createDirectPage(params) {
    const { pageData } = notionService.buildPageData(buildCreatePageOptions(params));
    return notionService.createPage(pageData, {
      autoBatch: true,
      allBlocks: params.contentResult.blocks,
      apiKey: params.apiKey,
    });
  }

  async function performPendingLegacyCreatePage(params) {
    let createResult = null;
    const update = await storageService.setSavedPageData(params.normUrl, async current => {
      if (!matchesPendingLegacyManagedSave(current, params.savedData)) {
        return null;
      }

      createResult = await createDirectPage(params);
      if (!createResult?.success || !createResult.pageId) {
        return null;
      }

      return createdPageMapping(params.contentResult, createResult, params.destinationProfile);
    });

    if (update) {
      return createResult;
    }
    if (createResult && !createResult.success) {
      return createResult;
    }
    return {
      success: false,
      errorCode: 'MANAGED_SAVE_UNKNOWN',
      error: ERROR_MESSAGES.PATTERNS.MANAGED_SAVE_UNKNOWN,
    };
  }

  /**
   * 執行頁面創建（單次嘗試）
   *
   * @param {object} params - 參數對象
   * @param {string} params.normUrl - 正規化的 URL
   * @param {string} params.dataSourceId - Notion 數據源 ID
   * @param {string} params.dataSourceType - 數據源類型
   * @param {object} params.contentResult - 內容提取結果
   * @returns {Promise<object>} 保存結果
   */
  async function performCreatePage(params) {
    const { normUrl, originalUrl, contentResult, activeTabId, destinationProfile } = params;
    const hasPendingSave = hasPendingLegacyManagedSave(params.savedData);
    const result = hasPendingSave
      ? await performPendingLegacyCreatePage(params)
      : await createDirectPage(params);

    if (result.success) {
      if (!hasPendingSave) {
        await storageService.setSavedPageData(
          normUrl,
          createdPageMapping(contentResult, result, destinationProfile)
        );
        await recordUrlAlias(originalUrl, normUrl);
        await removeStaleOriginalSavedData(originalUrl, normUrl, result.pageId);
      }
      applyCreatedPageSuccessStatus(result, params);

      // [New] 混合式推播 (Hybrid Push) 策略：主動通知 Toolbar 刷新 UI
      sendPageSaveHint(activeTabId, true);
    }

    return result;
  }

  async function persistUpdatedSavedData({ savedData, normUrl, title, destinationProfile }) {
    await storageService.setSavedPageData(normUrl, {
      ...savedData,
      title,
      lastUpdated: Date.now(),
      destinationProfileId: destinationProfile?.id ?? savedData.destinationProfileId ?? null,
    });
  }

  async function handleHighlightOnlyUpdate(params) {
    const {
      savedData,
      highlights,
      normUrl,
      sendResponse,
      apiKey,
      activeTabId,
      destinationProfile,
    } = params;

    const highlightBlocks = buildHighlightBlocks(highlights);
    const result = await notionService.updateHighlightsSection(
      savedData.notionPageId,
      highlightBlocks,
      { apiKey }
    );

    if (result.success) {
      await persistUpdatedSavedData({
        savedData,
        normUrl,
        title: savedData.title,
        destinationProfile,
      });
      applyExistingPageSuccessStatus(result, savedData, {
        stableUrl: normUrl,
        destinationProfile,
        title: savedData.title,
        type: 'highlight',
        highlights,
      });
      sendPageSaveHint(activeTabId, true);
      sendResponse(result);
    } else {
      sendErrorResponse(result, sendResponse, activeTabId);
    }
  }

  async function handleFullContentRefresh(params) {
    const {
      savedData,
      contentResult,
      normUrl,
      sendResponse,
      apiKey,
      activeTabId,
      destinationProfile,
    } = params;

    const result = await notionService.refreshPageContent(
      savedData.notionPageId,
      contentResult.blocks,
      { updateTitle: true, title: contentResult.title, apiKey }
    );

    if (result.success) {
      await persistUpdatedSavedData({
        savedData,
        normUrl,
        title: contentResult.title,
        destinationProfile,
      });
      applyExistingPageSuccessStatus(result, savedData, {
        stableUrl: normUrl,
        destinationProfile,
        title: contentResult.title,
        type: 'refresh',
        contentResult,
      });
      sendPageSaveHint(activeTabId, true);
      sendResponse(result);
    } else {
      sendErrorResponse(result, sendResponse, activeTabId);
    }
  }

  /**
   * 處理現有頁面的更新邏輯
   *
   * @param {object} params - 參數對象
   * @returns {Promise<void>}
   * @private
   */
  async function _handleExistingPageUpdate(params) {
    if (params.highlights.length > 0) {
      return handleHighlightOnlyUpdate(params);
    }
    return handleFullContentRefresh(params);
  }

  /**
   * 處理頁面重新創建邏輯
   *
   * @param {object} params - 參數對象
   * @returns {Promise<object>}
   * @private
   */
  async function _handlePageRecreation(params) {
    const { normUrl, resolvedUrl } = params;
    Logger.log('Notion 頁面已被刪除，正在清理本地狀態並重新創建', {
      action: 'recreatePage',
      hasNormalizedUrl: Boolean(normUrl),
    });

    // 只清理頁面 metadata（notionPageId 等），保留本地標註
    // Highlight-First：標註獨立於 Notion 頁面生命週期
    const clearResult = await clearNotionStateWithCanonicalPath(
      resolvedUrl,
      'saveHandlers._handlePageRecreation',
      params.savedData.notionPageId
    );
    if (clearResult.skipped) {
      Logger.warn('重建前清理略過：本地 notion 綁定已變更，取消本次重建', {
        action: 'recreatePage',
        operation: 'clearNotionStateWithCanonicalPath',
        hasNormalizedUrl: Boolean(normUrl),
        reason: clearResult.reason,
        result: 'cleanup_skipped',
      });
      return {
        success: false,
        error: ERROR_MESSAGES.USER_MESSAGES.CHECK_PAGE_EXISTENCE_FAILED,
      };
    }
    if (!clearResult.cleared) {
      Logger.error('重建頁面前清除本地 Notion 狀態失敗，改以內部自癒處理', {
        action: 'recreatePage',
        operation: 'clearNotionStateWithCanonicalPath',
        hasNormalizedUrl: Boolean(normUrl),
        attempts: clearResult.attempts,
        error: clearResult.error,
      });
      // Re-arm: 清除失敗，恢復 pending token 供下次重試
      tabService.confirmRemotePageMissing(params.savedData.notionPageId);
    }

    return await performCreatePage(params);
  }

  /**
   * 處理新頁面創建邏輯
   *
   * @param {object} params - 參數對象
   * @returns {Promise<void>}
   * @private
   */
  async function _handleNewPageCreation(params) {
    const { sendResponse, activeTabId } = params;
    const result = await performCreatePage(params);

    if (result.success) {
      sendResponse(result);
    } else {
      sendErrorResponse(result, sendResponse, activeTabId);
    }
  }

  function handleUnknownPageExistence(savedData, sendResponse) {
    resolveDeletionConfirmation(savedData.notionPageId, null);
    Logger.warn('無法確認 Notion 頁面存在性', {
      action: 'checkPageExists',
      pageId: savedData.notionPageId?.slice(0, 4) ?? 'unknown',
      result: 'aborted',
    });
    sendResponse({
      success: false,
      error: ERROR_MESSAGES.USER_MESSAGES.CHECK_PAGE_EXISTENCE_FAILED,
    });
  }

  async function handleDeletedRemotePage(params, deletionCheck) {
    const { savedData, sendResponse, activeTabId } = params;
    if (hasPendingLegacyManagedSave(savedData)) {
      sendUnknownSaveResponse(sendResponse);
      return;
    }
    if (deletionCheck.shouldDelete) {
      const result = await _handlePageRecreation(params);
      if (result.success) {
        result.recreated = true;
        sendResponse(result);
      } else {
        sendErrorResponse(result, sendResponse, activeTabId);
      }
    } else {
      Logger.warn('首次檢測頁面不存在，暫不清理本地狀態', {
        action: 'checkPageExists',
        pageId: savedData.notionPageId?.slice(0, 4) ?? 'unknown',
      });
      sendResponse({
        success: false,
        deletionPending: true,
        error: ERROR_MESSAGES.USER_MESSAGES.CHECK_PAGE_EXISTENCE_FAILED,
      });
    }
  }

  /**
   * 根據頁面狀態決定並執行保存操作
   *
   * @param {object} params - 參數對象
   */
  async function determineAndExecuteSaveAction(params) {
    const { savedData, apiKey, sendResponse, destinationProfile } = params;

    if (shouldCreatePageForDestination(savedData, destinationProfile)) {
      await _handleNewPageCreation(params);
      return;
    }

    const pageExists = await notionService.checkPageExists(savedData.notionPageId, { apiKey });

    if (pageExists === null) {
      handleUnknownPageExistence(savedData, sendResponse);
      return;
    }

    const deletionCheck = resolveDeletionConfirmation(savedData.notionPageId, pageExists);

    if (pageExists) {
      await _handleExistingPageUpdate(params);
    } else {
      await handleDeletedRemotePage(params, deletionCheck);
    }
  }

  async function resolveSavedDataForOpenPage(pageUrl) {
    const activeTab = await getActiveTab();
    const { stableUrl, originalUrl } = await tabService.resolveTabUrl(activeTab.id, pageUrl);

    let savedData = await storageService.getSavedPageData(stableUrl);

    if (!savedData?.notionPageId && originalUrl !== stableUrl) {
      savedData = await storageService.getSavedPageData(originalUrl);
    }

    return savedData;
  }

  async function _loadStatusContext(activeTab) {
    return resolvePageData(activeTab);
  }

  async function selectedOtherTarget(savedData, configData) {
    const { explicitProfileId, destinationProfile } = configData;
    if (
      !explicitProfileId ||
      explicitProfileId !== destinationProfile.id ||
      !savedData.managedOperationProfileId
    ) {
      return false;
    }
    // 有舊頁時 destinationProfileId 屬於上次成功的保存，不一定是未決操作的目標。
    const pendingId = savedData.notionPageId
      ? await destinationProfileResolver.resolveLegacyTarget(savedData.managedOperationProfileId)
      : savedData.destinationProfileId;
    return Boolean(pendingId && pendingId !== explicitProfileId);
  }

  /**
   * 執行完整的頁面保存流程（兩個保存入口共用）
   *
   * 封裝了從 URL 解析到最終保存的完整後段邏輯：
   * resolvePageData → extractPageContent → processContentResult → determineAndExecuteSaveAction
   *
   * @param {object} activeTab - 活動標籤頁
   * @param {object} configData - 驗證階段返回的配置數據 { config, dataSourceId, dataSourceType }
   * @param {Function} sendResponse - 回應函數
   * @returns {Promise<void>}
   */
  async function _runSaveFlow(activeTab, configData, sendResponse) {
    const { dataSourceId, dataSourceType, apiKey, destinationProfile } = configData;

    const { savedData, normUrl, originalUrl, resolvedUrl } = await resolvePageData(activeTab);
    const pending = hasPendingLegacyManagedSave(savedData);
    if (pending && !(await selectedOtherTarget(savedData, configData))) {
      sendUnknownSaveResponse(sendResponse);
      return;
    }
    const extractionData = await extractPageContent(activeTab, sendResponse);
    if (!extractionData) {
      return;
    }
    const { result, highlights } = extractionData;

    const highlightContentStyle = await loadHighlightContentStyle();
    const contentResult = processContentResult(result, highlights, highlightContentStyle);

    await determineAndExecuteSaveAction({
      savedData,
      normUrl: pending ? resolvedUrl : normUrl,
      originalUrl,
      resolvedUrl,
      dataSourceId,
      dataSourceType,
      contentResult,
      highlights,
      apiKey,
      activeTabId: activeTab.id,
      destinationProfile,
      sendResponse,
    });
  }

  async function recoverLegacyManagedSave(request, sender, sendResponse) {
    const validationError = validateInternalRequest(sender);
    if (validationError) {
      sendResponse(validationError);
      return;
    }

    try {
      await runLegacyRecovery(request, sendResponse);
    } catch (error) {
      const safeMessage = sanitizeApiError(error, 'legacy_managed_save_recovery');
      sendResponse({
        success: false,
        errorCode: error?.code || 'LEGACY_MANAGED_SAVE_RECOVERY_FAILED',
        error: ErrorHandler.formatUserMessage(safeMessage),
      });
    }
  }

  async function resolveLegacyRecoveryDestination(profileId, sendResponse) {
    try {
      const profile = await destinationProfileResolver.resolveProfileForSave(profileId);
      if (!profile) {
        sendResponse({
          success: false,
          errorCode: 'LEGACY_MANAGED_SAVE_LOCAL_DESTINATION_REQUIRED',
        });
      }
      return profile;
    } catch (error) {
      sendResponse({
        success: false,
        errorCode: getDestinationProfileErrorCode(error),
        error: formatDestinationProfileResolveError(error),
      });
      return null;
    }
  }

  async function prepareLegacyRecoveryCreate(destinationProfile, activeTab, sendResponse) {
    if (!destinationProfile.notionDataSourceId) {
      sendResponse({
        success: false,
        errorCode: 'DESTINATION_PROFILE_NOT_CONFIGURED',
        error: DESTINATION_PROFILE_ERRORS.DESTINATION_PROFILE_NOT_CONFIGURED.message,
      });
      return null;
    }
    const token = await getActiveNotionToken();
    const apiKey = token?.token;
    if (!apiKey) {
      sendResponse({
        success: false,
        error: ErrorHandler.formatUserMessage(ERROR_MESSAGES.TECHNICAL.MISSING_API_KEY),
      });
      return null;
    }
    const extractionData = await extractPageContent(activeTab, sendResponse);
    if (!extractionData) {
      return null;
    }
    const highlightContentStyle = await loadHighlightContentStyle();
    return {
      apiKey,
      contentResult: processContentResult(
        extractionData.result,
        extractionData.highlights,
        highlightContentStyle
      ),
    };
  }

  async function runLegacyRecovery(request, sendResponse) {
    const activeTab = await getActiveTab();
    if (isRestrictedInjectionUrl(activeTab.url)) {
      sendRestrictedPageResponse(activeTab.url, sendResponse, { log: true });
      return;
    }

    const pageContext = await resolvePageData(activeTab);
    const recovery = normalizeLegacyRecoveryRequest(request, pageContext.normUrl);
    if (!recovery) {
      sendResponse({ success: false, errorCode: 'LEGACY_MANAGED_SAVE_STALE' });
      return;
    }
    const destinationProfile = await resolveLegacyRecoveryDestination(
      recovery.profileId,
      sendResponse
    );
    if (!destinationProfile) {
      return;
    }
    const { mode } = recovery;
    const boundPageId = mode === 'bind' ? getNotionPageIdFromUrl(recovery.notionPageUrl) : null;
    const validationError = getLegacyRecoveryValidationError(recovery, boundPageId);
    if (validationError) {
      sendResponse({ success: false, errorCode: validationError });
      return;
    }

    let createParams = {};
    if (mode === 'create') {
      createParams = await prepareLegacyRecoveryCreate(destinationProfile, activeTab, sendResponse);
      if (!createParams) {
        return;
      }
    }

    let createResult = null;
    const update = await storageService.setSavedPageData(pageContext.resolvedUrl, async current => {
      if (!matchesLegacyRecoveryRequest(current, recovery)) {
        return null;
      }

      if (mode === 'bind') {
        return {
          notionPageId: boundPageId,
          notionUrl: recovery.notionPageUrl,
          title: current.title,
          savedAt: current.savedAt ?? Date.now(),
          lastVerifiedAt: null,
          destinationProfileId: destinationProfile.id,
          clearManagedOperation: true,
        };
      }

      createResult = await createDirectPage({
        normUrl: pageContext.normUrl,
        dataSourceId: destinationProfile.notionDataSourceId,
        dataSourceType: destinationProfile.notionDataSourceType,
        ...createParams,
      });
      if (!createResult?.success || !createResult.pageId) {
        return null;
      }

      return {
        ...createdPageMapping(createParams.contentResult, createResult, destinationProfile),
        clearManagedOperation: true,
      };
    });

    sendLegacyRecoveryResult({ update, createResult, destinationProfile, activeTab }, sendResponse);
  }

  async function _handleContentScriptSave({
    sender,
    sendResponse,
    actionName,
    errorScope,
    logMessage,
  }) {
    try {
      const configData = await _validateContentScriptSaveRequestAndGetConfig(
        sender,
        sendResponse,
        actionName
      );
      if (!configData) {
        return;
      }

      await _runSaveFlow(configData.activeTab, configData, sendResponse);
    } catch (error) {
      Logger.error(logMessage, {
        action: actionName,
        error: error?.message ?? error,
        result: 'failed',
      });
      const safeMessage = sanitizeApiError(error, errorScope);
      sendResponse({ success: false, error: ErrorHandler.formatUserMessage(safeMessage) });
    }
  }

  return {
    /**
     * 保存頁面
     *
     * @param {object} request - 請求對象
     * @param {chrome.runtime.MessageSender} sender - 發送者信息
     * @param {Function} sendResponse - 回應函數
     */
    [RUNTIME_ACTIONS.SAVE_PAGE]: async (request, sender, sendResponse) => {
      try {
        const configData = await validateRequestAndGetConfig(sender, sendResponse, request);
        if (!configData) {
          return;
        }

        await _runSaveFlow(configData.activeTab, configData, sendResponse);
      } catch (error) {
        Logger.error('保存頁面時發生未預期錯誤', {
          action: 'savePage',
          error: error?.message ?? error,
        });
        const safeMessage = sanitizeApiError(error, 'save_page_unknown');
        sendResponse({ success: false, error: ErrorHandler.formatUserMessage(safeMessage) });
      }
    },
    [RUNTIME_ACTIONS.RECOVER_LEGACY_MANAGED_SAVE]: recoverLegacyManagedSave,

    /**
     * 從 Toolbar (Content Script) 保存頁面 (Legacy Alias)
     * 與 SAVE_PAGE_FROM_RAIL 邏輯完全一致
     *
     * @param {object} request - 請求對象
     * @param {chrome.runtime.MessageSender} sender - 發送者信息
     * @param {Function} sendResponse - 回應函數
     */
    [RUNTIME_ACTIONS.SAVE_PAGE_FROM_TOOLBAR]: async (request, sender, sendResponse) => {
      await _handleContentScriptSave({
        sender,
        sendResponse,
        actionName: 'SAVE_PAGE_FROM_TOOLBAR',
        errorScope: 'save_page_toolbar',
        logMessage: '從 Toolbar 保存頁面時發生錯誤',
      });
    },

    /**
     * 從 Floating Rail 保存頁面
     * 與 SAVE_PAGE_FROM_TOOLBAR 邏輯完全一致，但專為 Rail-native 呼叫設計
     *
     * @param {object} request - 請求對象
     * @param {chrome.runtime.MessageSender} sender - 發送者信息
     * @param {Function} sendResponse - 回應函數
     */
    [RUNTIME_ACTIONS.SAVE_PAGE_FROM_RAIL]: async (request, sender, sendResponse) => {
      await _handleContentScriptSave({
        sender,
        sendResponse,
        actionName: 'SAVE_PAGE_FROM_RAIL',
        errorScope: 'save_page_rail',
        logMessage: '從 Floating Rail 保存頁面時發生錯誤',
      });
    },

    /**
     * 打開 Notion 頁面
     *
     * @param {object} request - 請求對象
     * @param {chrome.runtime.MessageSender} sender - 發送者信息
     * @param {Function} sendResponse - 回應函數
     */
    [RUNTIME_ACTIONS.OPEN_NOTION_PAGE]: async (request, sender, sendResponse) => {
      try {
        const validated = validateOpenNotionPageRequest(sender, request, sendResponse);
        if (!validated) {
          return;
        }

        const savedData = await resolveSavedDataForOpenPage(validated.pageUrl);
        if (!savedData?.notionPageId) {
          sendResponse({
            success: false,
            error: ERROR_MESSAGES.USER_MESSAGES.PAGE_NOT_SAVED_TO_NOTION,
          });
          return;
        }

        const notionUrl = resolveNotionUrlForSavedData(savedData);
        if (!notionUrl) {
          sendResponse({ success: false, error: ERROR_MESSAGES.USER_MESSAGES.NO_NOTION_PAGE_URL });
          return;
        }

        await openResolvedNotionPage(notionUrl, sendResponse);
      } catch (error) {
        Logger.error('打開 Notion 頁面失敗', {
          action: 'openNotionPage',
          error: error?.message ?? error,
        });
        const safeMessage = sanitizeApiError(error, 'open_page');
        sendResponse({ success: false, error: ErrorHandler.formatUserMessage(safeMessage) });
      }
    },

    /**
     * 檢查頁面是否存在
     *
     * @param {object} request - 請求對象
     * @param {chrome.runtime.MessageSender} sender - 發送者信息
     * @param {Function} sendResponse - 回應函數
     */
    [RUNTIME_ACTIONS.CHECK_NOTION_PAGE_EXISTS]: async (request, sender, sendResponse) => {
      try {
        // 安全性驗證：確保請求來自擴充功能內部 (Popup)
        const validationError = validateInternalRequest(sender);
        if (validationError) {
          sendResponse(validationError);
          return;
        }

        const { pageId } = request;
        if (!pageId) {
          sendResponse({
            success: false,
            error: ErrorHandler.formatUserMessage(ERROR_MESSAGES.TECHNICAL.MISSING_PAGE_ID),
          });
          return;
        }

        const apiKey = await ensureNotionApiKey();

        const exists = await notionService.checkPageExists(pageId, { apiKey });
        sendResponse({ success: true, exists });
      } catch (error) {
        const safeMessage = sanitizeApiError(error, 'check_page_exists');
        sendResponse({ success: false, error: ErrorHandler.formatUserMessage(safeMessage) });
      }
    },

    /**
     * 檢查頁面保存狀態
     *
     * @param {object} request - 請求對象
     * @param {chrome.runtime.MessageSender} sender - 發送者信息
     * @param {Function} sendResponse - 回應函數
     * @returns {Promise<void>}
     */
    [RUNTIME_ACTIONS.CHECK_PAGE_STATUS]: async (request, sender, sendResponse) => {
      try {
        const validationError = _validateCheckPageStatusSender(sender);
        if (validationError) {
          sendResponse(validationError);
          return;
        }

        const activeTab = await _resolveStatusTab(sender);

        // Phase 2: 統一 URL 解析 + 自動遷移
        // 使用 resolvePageData 复用逻辑，减少 cognitive complexity
        const {
          normUrl,
          savedData,
          migrated: migratedFromOldKey,
          resolvedUrl,
        } = await _loadStatusContext(activeTab);

        if (hasPendingLegacyManagedSave(savedData)) {
          sendResponse(buildLegacyManagedSaveRecoveryStatus(savedData, normUrl));
          return;
        }

        // Debug Log for forceRefresh
        if (request.forceRefresh) {
          Logger.log('強制刷新頁面狀態', {
            action: 'checkPageStatus',
            hasNormalizedUrl: Boolean(normUrl),
            migrated: migratedFromOldKey,
          });
        }

        const statusResult = await resolveSaveStatus(
          {
            savedData,
            normUrl,
            resolvedUrl,
            migratedFromOldKey,
            forceRefresh: request.forceRefresh,
          },
          {
            notionService,
            storageService,
            tabService,
            getActiveToken: getActiveNotionToken,
            resolveCleanupUrl: async () => resolveDeletionCleanupUrl(activeTab, resolvedUrl),
            logger: Logger,
          }
        );

        if (statusResult.statusKind === SAVE_STATUS_KINDS.DELETED_REMOTE) {
          try {
            chrome.action.setBadgeText({ text: '', tabId: activeTab.id });
          } catch {
            /* ignore */
          }
        }

        sendResponse(statusResult);
      } catch (error) {
        Logger.error('檢查頁面狀態時出錯', {
          action: 'checkPageStatus',
          error: error?.message ?? error,
        });
        const safeMessage = sanitizeApiError(error, 'check_page_status');
        sendResponse({ success: false, error: ErrorHandler.formatUserMessage(safeMessage) });
      }
    },

    /**
     * 處理來自 Content Script 的日誌轉發
     * 用於將 Content Script 的日誌集中到 Background Console
     *
     * @param {object} request - 請求對象
     * @param {chrome.runtime.MessageSender} sender - 發送者信息
     * @param {Function} sendResponse - 回應函數
     */
    devLogSink: (request, sender, sendResponse) => {
      try {
        // 安全性驗證：確保請求來自我們自己的 content script
        const validationError = validateContentScriptRequest(sender);
        if (validationError) {
          sendResponse(validationError);
          return;
        }

        const level = normalizeClientLogLevel(request.level);
        const message = request.message || '';
        const args = Array.isArray(request.args) ? request.args : [];

        forwardClientLog(level, message, args);

        sendResponse({ success: true });
      } catch (error) {
        // 日誌處理不應崩潰
        const safeMessage = sanitizeApiError(error, 'dev_log_sink');
        Logger.error('[ClientLog] dev_log_sink:', safeMessage);
        sendResponse({ success: false, error: ErrorHandler.formatUserMessage(safeMessage) });
      }
    },
  };
}

function normalizeClientLogLevel(level) {
  if (CLIENT_LOG_LEVELS.has(level) && typeof Logger[level] === 'function') {
    return level;
  }

  return 'log';
}

function forwardClientLog(level, message, args) {
  const logMessage = `[ClientLog] ${message}`;
  Logger[level](logMessage, ...args);
  const context = {
    ...parseArgsToContext(args),
    action: 'devLogSink',
    result: 'success',
  };
  Logger.addLogToBuffer({
    level,
    message: logMessage,
    context,
    source: 'content_script',
  });
}
