import { ACCOUNT_API } from '../../config/extension/accountApi.js';
import { BUILD_ENV } from '../../config/env/index.js';
import { buildAccountAuthHeaders } from '../../auth/accountSession.js';

const REQUEST_TIMEOUT_MS = 15_000;
const WORKER_ORIGIN = 'https://save-to-notion-api.bulldrive.workers.dev';

export class NotionProxyClientError extends Error {
  constructor(message, code, status = 0) {
    super(message);
    this.name = 'NotionProxyClientError';
    this.code = code;
    this.status = status;
  }
}

function parseUrl(value) {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function getWorkerPrefix() {
  const baseUrl = BUILD_ENV.OAUTH_SERVER_URL;
  if (typeof baseUrl !== 'string' || !baseUrl || BUILD_ENV.ENABLE_ACCOUNT !== true) {
    throw new NotionProxyClientError('Managed Notion is disabled', 'PILOT_DISABLED');
  }
  const endpoint = parseUrl(baseUrl);
  // 完整比對只允許指定的 HTTPS origin 和路徑，排除帳密、query 和 fragment。
  if (!endpoint || endpoint.href !== WORKER_ORIGIN + endpoint.pathname) {
    throw new NotionProxyClientError('Bad URL', 'INVALID_ENDPOINT');
  }
  let prefix = endpoint.pathname;
  while (prefix.endsWith('/')) {
    prefix = prefix.slice(0, -1);
  }
  return prefix;
}

function toProxyError(error) {
  if (error instanceof NotionProxyClientError) {
    return error;
  }
  if (error?.name === 'AbortError') {
    return new NotionProxyClientError('Managed Notion request timed out', 'TIMEOUT');
  }
  return new NotionProxyClientError('Managed Notion network request failed', 'NETWORK_ERROR');
}

async function readProxyResponse(response) {
  if (response.ok) {
    return response.json();
  }
  const body = await response.json().catch(error => {
    if (error?.name === 'AbortError') {
      throw error;
    }
    return null;
  });
  throw new NotionProxyClientError(
    typeof body?.message === 'string' ? body.message : 'Managed Notion request failed',
    typeof body?.error_code === 'string' ? body.error_code : 'PROXY_REQUEST_FAILED',
    response.status
  );
}

// 路由與方法只在模組初始化時綁定，執行時的資料只能進入 query 或 JSON body。
function managedRoute(path, method = 'GET') {
  return async ({ query, body } = {}) => {
    const endpoint = new URL(WORKER_ORIGIN);
    endpoint.pathname = getWorkerPrefix() + path;
    endpoint.search = new URLSearchParams(query).toString();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const headers = await buildAccountAuthHeaders();
      if (!headers.Authorization) {
        throw new NotionProxyClientError('請先登入帳號。', 'UNAUTHORIZED');
      }
      const response = await fetch(endpoint, {
        method,
        body: JSON.stringify(body),
        cache: 'no-store',
        redirect: 'error',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          ...headers,
        },
      });
      return await readProxyResponse(response);
    } catch (error) {
      throw toProxyError(error);
    } finally {
      clearTimeout(timeoutId);
    }
  };
}

const readConnection = managedRoute(ACCOUNT_API.NOTION_CONNECTION);
const deleteConnection = managedRoute(ACCOUNT_API.NOTION_CONNECTION, 'DELETE');
const savePage = managedRoute(ACCOUNT_API.NOTION_SAVE, 'POST');
const startOAuth = managedRoute(ACCOUNT_API.NOTION_OAUTH_START);
const completeProfile = managedRoute(ACCOUNT_API.NOTION_OAUTH_COMPLETE_PROFILE, 'POST');

async function getManagedOAuthTicket(startResult, extensionRuntime, identity) {
  if (
    typeof identity?.launchWebAuthFlow !== 'function' ||
    typeof identity.getRedirectURL !== 'function'
  ) {
    throw new NotionProxyClientError(
      'OAuth Identity API is unavailable',
      'OAUTH_IDENTITY_UNAVAILABLE'
    );
  }
  const callbackUrl = await identity.launchWebAuthFlow({
    url: startResult.authorization_url,
    interactive: true,
  });
  if (!callbackUrl) {
    throw new NotionProxyClientError('Managed Notion OAuth was cancelled', 'OAUTH_CANCELLED');
  }

  const callback = parseUrl(callbackUrl);
  if (callback) {
    const ticket = callback.searchParams.get('managed_ticket');
    const extensionId = callback.searchParams.get('ext_id');
    callback.search = '';
    if (
      ticket &&
      callback.href === identity.getRedirectURL() &&
      extensionId === extensionRuntime.id
    ) {
      return ticket;
    }
  }
  throw new NotionProxyClientError(
    'Managed Notion OAuth callback is invalid',
    'OAUTH_CALLBACK_INVALID'
  );
}

export class NotionProxyClient {
  async getConnection() {
    return readConnection();
  }

  async disconnect(profileId) {
    if (typeof profileId !== 'string' || !profileId.trim() || profileId.length > 100) {
      throw new NotionProxyClientError('Invalid managed profile', 'INVALID_PROFILE');
    }
    const result = await deleteConnection({ query: { profile_id: profileId } });
    if (result?.connected !== false) {
      throw new NotionProxyClientError(
        'Managed disconnect was not confirmed',
        'DISCONNECT_UNCONFIRMED'
      );
    }
    return result;
  }

  async save({ profileId, operationId, title, sourceUrl, blocks }) {
    return savePage({ body: { profileId, operationId, title, sourceUrl, blocks } });
  }

  async setupProfile() {
    const extensionRuntime = globalThis.chrome?.runtime;
    const identity = globalThis.chrome?.identity;
    if (typeof extensionRuntime?.id !== 'string' || !extensionRuntime.id) {
      throw new NotionProxyClientError(
        'Extension identity is unavailable',
        'EXTENSION_ID_UNAVAILABLE'
      );
    }

    const startResult = await startOAuth({ query: { ext_id: extensionRuntime.id } });
    const ticket = await getManagedOAuthTicket(startResult, extensionRuntime, identity);
    return completeProfile({ body: { ticket } });
  }
}
