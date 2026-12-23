import { BUILD_ENV } from '../config/env/index.js';
import { DRIVE_SYNC_ERROR_CODES } from '../config/extension/driveSyncErrorCodes.js';
import { buildAccountAuthHeaders } from './accountSession.js';

/* eslint-disable complexity */
const SNAPSHOTS_PATH = '/v1/account/drive/snapshots';
const HISTORY_SETTINGS_PATH = '/v1/account/drive/snapshot/history-settings';
const ALLOWED_HISTORY_PATHS = new Set([SNAPSHOTS_PATH, HISTORY_SETTINGS_PATH]);
const INVALID_PATH_ERROR = 'Invalid Drive history path';

function resolveHistoryUrl(path) {
  const base = new URL(BUILD_ENV.OAUTH_SERVER_URL);
  if (
    typeof path !== 'string' ||
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.includes('#')
  ) {
    throw new Error(INVALID_PATH_ERROR);
  }

  const requestUrl = new URL(path, base.origin);
  let basePath = base.pathname;
  while (basePath.length > 1 && basePath.endsWith('/')) {
    basePath = basePath.slice(0, -1);
  }
  if (basePath === '/') {
    basePath = '';
  }
  const expectedPath = `${basePath}${requestUrl.pathname}`;
  const allowedQueryKeys = new Set(['limit', 'pageToken']);
  let hasUnsupportedQueryKey = false;
  for (const key of requestUrl.searchParams.keys()) {
    if (!allowedQueryKeys.has(key)) {
      hasUnsupportedQueryKey = true;
      break;
    }
  }
  if (
    !ALLOWED_HISTORY_PATHS.has(requestUrl.pathname) ||
    requestUrl.origin !== base.origin ||
    hasUnsupportedQueryKey ||
    (requestUrl.search && requestUrl.pathname !== SNAPSHOTS_PATH)
  ) {
    throw new Error(INVALID_PATH_ERROR);
  }
  const target = new URL(`${expectedPath}${requestUrl.search}`, base.origin);
  if (
    target.origin !== base.origin ||
    target.pathname !== expectedPath ||
    !ALLOWED_HISTORY_PATHS.has(requestUrl.pathname)
  ) {
    throw new Error(INVALID_PATH_ERROR);
  }
  return target.toString();
}

export async function requestDriveHistory(path, options, context) {
  const url = resolveHistoryUrl(path);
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
