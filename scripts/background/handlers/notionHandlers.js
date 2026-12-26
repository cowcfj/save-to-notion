/**
 * Notion Handlers
 *
 * 處理通用的 Notion API 請求，如搜索、驗證等。
 *
 * @module handlers/notionHandlers
 */

import { ErrorHandler } from '../../utils/ErrorHandler.js';
import { RUNTIME_ACTIONS } from '../../config/shared/runtimeActions.js';
import { validateInternalRequest } from '../../utils/securityUtils.js';
import { sanitizeApiError } from '../../utils/ApiErrorSanitizer.js';
import {
  getActiveNotionToken,
  refreshOAuthToken as refreshOAuthTokenCoordinator,
} from '../../utils/notionAuth.js';
import { ERROR_MESSAGES } from '../../config/messages/errorMessages.js';
import { NotionProxyClient } from '../services/NotionProxyClient.js';

const SEARCH_PARAM_FIELDS = ['query', 'filter', 'sort', 'page_size', 'start_cursor'];

function buildNotionSearchParams(request) {
  const source = request.searchParams ?? request;
  const params = {};
  for (const field of SEARCH_PARAM_FIELDS) {
    if (source[field] !== undefined) {
      params[field] = source[field];
    }
  }
  return params;
}

async function resolveSearchApiKey(apiKey) {
  if (apiKey) {
    return apiKey;
  }

  const active = await getActiveNotionToken();
  return active?.token ?? null;
}

function sendMissingApiKeyResponse(sendResponse) {
  sendResponse({
    success: false,
    error: ErrorHandler.formatUserMessage(ERROR_MESSAGES.TECHNICAL.API_KEY_NOT_CONFIGURED),
  });
}

async function searchNotionWithResolvedToken({ request, notionService, sendResponse }) {
  const params = buildNotionSearchParams(request);
  const resolvedApiKey = await resolveSearchApiKey(request.apiKey);

  if (!resolvedApiKey) {
    sendMissingApiKeyResponse(sendResponse);
    return;
  }

  const result = await notionService.search(params, { apiKey: resolvedApiKey });
  sendResponse({ success: true, data: result });
}

async function handleSearchNotion({ request, sender, sendResponse, notionService }) {
  // 安全驗證：確保請求來自擴充功能內部 (Options/Popup)
  const validationError = validateInternalRequest(sender);
  if (validationError) {
    sendResponse(validationError);
    return;
  }

  try {
    await searchNotionWithResolvedToken({ request, notionService, sendResponse });
  } catch (error) {
    const safeMessage = sanitizeApiError(error, 'search_notion');
    sendResponse({
      success: false,
      error: ErrorHandler.formatUserMessage(safeMessage),
    });
  }
}

export function createNotionHandlers({
  notionService,
  notionProxyClient = new NotionProxyClient(),
}) {
  return {
    /**
     * 搜索 Notion 資源 (Database/Page)
     *
     * @param {object} request
     * @param {chrome.runtime.MessageSender} sender
     * @param {Function} sendResponse
     */
    [RUNTIME_ACTIONS.SEARCH_NOTION]: async (request, sender, sendResponse) => {
      await handleSearchNotion({ request, sender, sendResponse, notionService });
    },

    /**
     * 刷新 OAuth Token（統一交由 Background 協調）
     *
     * @param {object} _request
     * @param {chrome.runtime.MessageSender} sender
     * @param {Function} sendResponse
     */
    [RUNTIME_ACTIONS.REFRESH_OAUTH_TOKEN]: async (_request, sender, sendResponse) => {
      const validationError = validateInternalRequest(sender);
      if (validationError) {
        sendResponse(validationError);
        return;
      }

      try {
        const token = await refreshOAuthTokenCoordinator();
        sendResponse({ success: Boolean(token), token: token ?? null });
      } catch (error) {
        const safeMessage = sanitizeApiError(error, 'refresh_oauth_token');
        sendResponse({
          success: false,
          token: null,
          error: ErrorHandler.formatUserMessage(safeMessage),
        });
      }
    },

    [RUNTIME_ACTIONS.MANAGED_NOTION_DISCONNECT]: async (request, sender, sendResponse) => {
      const validationError = validateInternalRequest(sender);
      if (validationError) {
        sendResponse(validationError);
        return;
      }

      try {
        await notionProxyClient.disconnect(request?.profileId);
        sendResponse({ success: true });
      } catch (error) {
        sendResponse({
          success: false,
          error: '無法解除託管連線，請稍後再試。',
          errorCode: error?.code || 'MANAGED_NOTION_DISCONNECT_FAILED',
        });
      }
    },

    [RUNTIME_ACTIONS.MANAGED_NOTION_SETUP]: async (_request, sender, sendResponse) => {
      const validationError = validateInternalRequest(sender);
      if (validationError) {
        sendResponse(validationError);
        return;
      }

      try {
        const result = await notionProxyClient.setupProfile();
        if (
          typeof result?.profile_id !== 'string' ||
          !result.profile_id.trim() ||
          result.profile_id.length > 100
        ) {
          sendResponse({
            success: false,
            error: '託管連線註冊未回傳有效識別碼，請稍後重試。',
            errorCode: 'PROFILE_ID_INVALID',
          });
          return;
        }
        if (typeof result?.account_user_id !== 'string' || !result.account_user_id.trim()) {
          sendResponse({
            success: false,
            error: '無法確認託管連線所屬帳號，請重新登入後再試。',
            errorCode: 'PROFILE_OWNER_INVALID',
          });
          return;
        }
        sendResponse({
          success: true,
          profileId: result.profile_id,
          accountUserId: result.account_user_id,
        });
      } catch (error) {
        const safeMessage = sanitizeApiError(error, 'managed_notion_setup');
        sendResponse({
          success: false,
          error: ErrorHandler.formatUserMessage(safeMessage),
          errorCode: error?.code || 'MANAGED_NOTION_SETUP_FAILED',
        });
      }
    },
  };
}
