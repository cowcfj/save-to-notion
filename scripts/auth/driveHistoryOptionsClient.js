import { ACCOUNT_API } from '../config/extension/accountApi.js';
import { requestDriveHistory } from './driveHistoryRequest.js';

export async function listDriveSnapshotHistory({ limit = 10, pageToken = null, signal } = {}) {
  const query = new URLSearchParams({ limit: String(limit) });
  if (pageToken) {
    query.set('pageToken', pageToken);
  }
  return requestDriveHistory(
    `${ACCOUNT_API.DRIVE_SNAPSHOTS}?${query.toString()}`,
    signal ? { signal } : undefined,
    'GET /drive/snapshots'
  );
}

export async function updateDriveSnapshotHistoryRetention(retentionLimit) {
  if (!Number.isInteger(retentionLimit) || retentionLimit < 1 || retentionLimit > 10) {
    throw new Error('Drive history retention must be between 1 and 10');
  }
  return requestDriveHistory(
    ACCOUNT_API.DRIVE_SNAPSHOT_HISTORY_SETTINGS,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ retention_limit: retentionLimit }),
    },
    'PUT /drive/snapshot/history-settings'
  );
}
