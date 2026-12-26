import { ACCOUNT_API } from '../../config/extension/accountApi.js';
import { BUILD_ENV } from '../../config/env/index.js';
import { buildAccountAuthHeaders } from '../../auth/accountSession.js';

const REQUEST_TIMEOUT_MS = 15_000;
const { NOTION_CONNECTION, NOTION_SAVE, NOTION_OAUTH_START, NOTION_OAUTH_COMPLETE_PROFILE } =
  ACCOUNT_API;
const MANAGED_PATHS = new Set([
  NOTION_CONNECTION,
  NOTION_SAVE,
  NOTION_OAUTH_START,
  NOTION_OAUTH_COMPLETE_PROFILE,
]);

export class NotionProxyClientError extends Error {
  constructor(message, code, status = 0) {
    super(message);
    this.name = 'NotionProxyClientError';
    this.code = code;
    this.status = status;
  }
}

function getEndpoint(path, query) {
  const baseUrl = BUILD_ENV.OAUTH_SERVER_URL;
  if (typeof baseUrl !== 'string' || !baseUrl || BUILD_ENV.ENABLE_ACCOUNT !== true) {
    throw new NotionProxyClientError('Managed Notion is disabled', 'PILOT_DISABLED');
  }
  const endpoint = new URL(baseUrl);
  if (endpoint.search || endpoint.hash || !MANAGED_PATHS.has(path)) {
    throw new NotionProxyClientError('Bad URL', 'INVALID_ENDPOINT');
  }
  let prefix = endpoint.pathname;
  while (prefix.endsWith('/')) {
    prefix = prefix.slice(0, -1);
  }
  endpoint.pathname = prefix + path;
  endpoint.search = new URLSearchParams(query).toString();
  return endpoint;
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

async function requestJson(path, { query, ...options } = {}) {
  const endpoint = getEndpoint(path, query);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const headers = await buildAccountAuthHeaders();
    if (!headers.Authorization) {
      throw new NotionProxyClientError('請先登入帳號。', 'UNAUTHORIZED');
    }
    const response = await fetch(endpoint, {
      ...options,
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
}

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

  let callback;
  try {
    callback = new URL(callbackUrl);
  } catch {
    throw new NotionProxyClientError(
      'Managed Notion OAuth callback is invalid',
      'OAUTH_CALLBACK_INVALID'
    );
  }
  const ticket = callback.searchParams.get('managed_ticket');
  const extensionId = callback.searchParams.get('ext_id');
  callback.search = '';
  if (
    !ticket ||
    callback.href !== identity.getRedirectURL() ||
    extensionId !== extensionRuntime.id
  ) {
    throw new NotionProxyClientError(
      'Managed Notion OAuth callback is invalid',
      'OAUTH_CALLBACK_INVALID'
    );
  }
  return ticket;
}

export class NotionProxyClient {
  async getConnection() {
    return requestJson(NOTION_CONNECTION);
  }

  async disconnect(profileId) {
    if (typeof profileId !== 'string' || !profileId.trim() || profileId.length > 100) {
      throw new NotionProxyClientError('Invalid managed profile', 'INVALID_PROFILE');
    }
    const result = await requestJson(NOTION_CONNECTION, {
      method: 'DELETE',
      query: { profile_id: profileId },
    });
    if (result?.connected !== false) {
      throw new NotionProxyClientError(
        'Managed disconnect was not confirmed',
        'DISCONNECT_UNCONFIRMED'
      );
    }
    return result;
  }

  async save({ profileId, operationId, title, sourceUrl, blocks }) {
    return requestJson(NOTION_SAVE, {
      method: 'POST',
      body: JSON.stringify({ profileId, operationId, title, sourceUrl, blocks }),
    });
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

    const startResult = await requestJson(NOTION_OAUTH_START, {
      query: { ext_id: extensionRuntime.id },
    });
    const ticket = await getManagedOAuthTicket(startResult, extensionRuntime, identity);
    return requestJson(NOTION_OAUTH_COMPLETE_PROFILE, {
      method: 'POST',
      body: JSON.stringify({ ticket }),
    });
  }
}
