import { DRIVE_HISTORY_ENDPOINTS, requestDriveHistory } from './driveHistoryRequest.js';

export async function listDriveSnapshotHistory({ limit = 10, pageToken = null, signal } = {}) {
  return requestDriveHistory(
    DRIVE_HISTORY_ENDPOINTS.SNAPSHOTS,
    signal ? { signal } : undefined,
    'GET /drive/snapshots',
    { limit, pageToken }
  );
}

export async function updateDriveSnapshotHistoryRetention(retentionLimit) {
  if (!Number.isInteger(retentionLimit) || retentionLimit < 1 || retentionLimit > 10) {
    throw new Error('Drive history retention must be between 1 and 10');
  }
  return requestDriveHistory(
    DRIVE_HISTORY_ENDPOINTS.RETENTION,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ retention_limit: retentionLimit }),
    },
    'PUT /drive/snapshot/history-settings'
  );
}
