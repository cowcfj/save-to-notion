/* global fetch */

import { ACCOUNT_API } from '../../config/extension/accountApi.js';
import { BUILD_ENV } from '../../config/env/index.js';
import { buildAccountAuthHeaders } from '../../auth/accountSession.js';

const REQUEST_TIMEOUT_MS = 15_000;

export class NotionProxyClientError extends Error {
  constructor(message, code, status = 0) {
    super(message);
    this.name = 'NotionProxyClientError';
    this.code = code;
    this.status = status;
  }
}

function getBaseUrl() {
  if (typeof BUILD_ENV.OAUTH_SERVER_URL !== 'string') {
    return '';
  }
  let endIndex = BUILD_ENV.OAUTH_SERVER_URL.length;
  while (endIndex > 0 && BUILD_ENV.OAUTH_SERVER_URL[endIndex - 1] === '/') {
    endIndex -= 1;
  }
  return BUILD_ENV.OAUTH_SERVER_URL.slice(0, endIndex);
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

async function requestJson(path, options = {}) {
  const baseUrl = getBaseUrl();
  if (!baseUrl || BUILD_ENV.ENABLE_ACCOUNT !== true) {
    throw new NotionProxyClientError('Managed Notion is disabled', 'PILOT_DISABLED');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const headers = await buildAccountAuthHeaders();
    if (!headers.Authorization) {
      throw new NotionProxyClientError('請先登入帳號。', 'UNAUTHORIZED');
    }
    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      cache: 'no-store',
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
    return requestJson(ACCOUNT_API.NOTION_CONNECTION);
  }

  async disconnect(profileId) {
    if (typeof profileId !== 'string' || !profileId.trim() || profileId.length > 100) {
      throw new NotionProxyClientError('Invalid managed profile', 'INVALID_PROFILE');
    }
    const path = `${ACCOUNT_API.NOTION_CONNECTION}?profile_id=${encodeURIComponent(profileId)}`;
    const result = await requestJson(path, { method: 'DELETE' });
    if (result?.connected !== false) {
      throw new NotionProxyClientError(
        'Managed disconnect was not confirmed',
        'DISCONNECT_UNCONFIRMED'
      );
    }
    return result;
  }

  async save({ profileId, operationId, title, sourceUrl, blocks }) {
    return requestJson(ACCOUNT_API.NOTION_SAVE, {
      method: 'POST',
      body: JSON.stringify({ profileId, operationId, title, sourceUrl, blocks }),
    });
  }

  async registerProfile() {
    return requestJson(ACCOUNT_API.NOTION_PROFILE, { method: 'PUT' });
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

    const startPath = `${ACCOUNT_API.NOTION_OAUTH_START}?ext_id=${encodeURIComponent(extensionRuntime.id)}`;
    const startResult = await requestJson(startPath);
    const ticket = await getManagedOAuthTicket(startResult, extensionRuntime, identity);
    const result = await requestJson(ACCOUNT_API.NOTION_OAUTH_COMPLETE, {
      method: 'POST',
      body: JSON.stringify({ ticket }),
    });
    if (typeof result?.connection_id !== 'string' || !result.connection_id.trim()) {
      throw new NotionProxyClientError(
        'Managed OAuth completion failed',
        'OAUTH_COMPLETION_INVALID'
      );
    }
    return await this.registerProfile();
  }
}
