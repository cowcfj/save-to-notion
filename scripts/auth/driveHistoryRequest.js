import { BUILD_ENV } from '../config/env/index.js';
import { DRIVE_SYNC_ERROR_CODES } from '../config/extension/driveSyncErrorCodes.js';
import { buildAccountAuthHeaders } from './accountSession.js';

/* eslint-disable complexity */
export async function requestDriveHistory(path, options, context) {
  const authHeaders = await buildAccountAuthHeaders();
  if (typeof authHeaders.Authorization !== 'string' || authHeaders.Authorization.trim() === '') {
    throw new Error('臨時登入失效');
  }
  const request = options
    ? { ...options, headers: { ...authHeaders, ...options.headers } }
    : { headers: authHeaders };
  const response = await fetch(`${BUILD_ENV.OAUTH_SERVER_URL}${path}`, request);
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
