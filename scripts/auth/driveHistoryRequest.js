import { BUILD_ENV } from '../config/env/index.js';
import { DRIVE_SYNC_ERROR_CODES } from '../config/extension/driveSyncErrorCodes.js';
import { buildAccountAuthHeaders } from './accountSession.js';

/* eslint-disable complexity */
const SNAPSHOTS_PATH = '/v1/account/drive/snapshots';
const HISTORY_SETTINGS_PATH = '/v1/account/drive/snapshot/history-settings';
export const DRIVE_HISTORY_ENDPOINTS = Object.freeze({
  SNAPSHOTS: 'snapshots',
  RETENTION: 'retention',
});
const INVALID_ENDPOINT_ERROR = 'Invalid Drive history endpoint';

function resolveHistoryUrl(endpoint, query = {}) {
  const base = new URL(BUILD_ENV.OAUTH_SERVER_URL);
  let basePath = base.pathname;
  while (basePath.length > 1 && basePath.endsWith('/')) {
    basePath = basePath.slice(0, -1);
  }
  if (basePath === '/') {
    basePath = '';
  }
  let endpointPath;
  if (endpoint === DRIVE_HISTORY_ENDPOINTS.SNAPSHOTS) {
    endpointPath = SNAPSHOTS_PATH;
  } else if (endpoint === DRIVE_HISTORY_ENDPOINTS.RETENTION) {
    endpointPath = HISTORY_SETTINGS_PATH;
  }
  if (
    !endpointPath ||
    (endpoint !== DRIVE_HISTORY_ENDPOINTS.SNAPSHOTS && Object.keys(query).length > 0)
  ) {
    throw new Error(INVALID_ENDPOINT_ERROR);
  }

  const target = new URL(`${basePath}${endpointPath}`, base.origin);
  if (endpoint === DRIVE_HISTORY_ENDPOINTS.SNAPSHOTS) {
    if (query.limit !== undefined) {
      target.searchParams.set('limit', String(query.limit));
    }
    if (query.pageToken) {
      target.searchParams.set('pageToken', query.pageToken);
    }
  }
  return target.toString();
}

export async function requestDriveHistory(endpoint, options, context, query) {
  const url = resolveHistoryUrl(endpoint, query);
  const authHeaders = await buildAccountAuthHeaders();
  if (typeof authHeaders.Authorization !== 'string' || authHeaders.Authorization.trim() === '') {
    throw new Error('臨時登入失效');
  }
  const request = options
    ? { ...options, headers: { ...authHeaders, ...options.headers } }
    : { headers: authHeaders };
  const response = await fetch(url, request);
  let json;
  try {
    json = await response.json();
  } catch {
    const error = new Error(`${context} returned invalid JSON`);
    error.code = DRIVE_SYNC_ERROR_CODES.UNKNOWN;
    throw error;
  }
  if (!response.ok) {
    const error = new Error(json?.message ?? `Drive request failed: ${response.status}`);
    error.code = json?.error_code ?? json?.code ?? DRIVE_SYNC_ERROR_CODES.UNKNOWN;
    error.status = response.status;
    throw error;
  }
  return json;
}
/* eslint-enable complexity */
