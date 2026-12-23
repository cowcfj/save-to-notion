/**
 * @vitest-environment node
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const env = { BUILD_ENV: { OAUTH_SERVER_URL: 'https://worker.test/proxy' } };
const session = { buildAccountAuthHeaders: vi.fn() };
vi.doMock('../../scripts/config/env/index.js', () => env);
vi.doMock('../../scripts/auth/accountSession.js', () => session);

const { requestDriveHistory } = await import('../../scripts/auth/driveHistoryRequest.js');

describe('requestDriveHistory', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
    session.buildAccountAuthHeaders.mockResolvedValue({ Authorization: 'Bearer token' });
  });

  it.each([
    'https://attacker.test/v1/account/drive/snapshots',
    '//attacker.test/v1/account/drive/snapshots',
    '/v1/account/drive/snapshots/extra',
    '/v1/account/drive/snapshots?redirect=https://attacker.test',
  ])('rejects unexpected path %s before fetching', async path => {
    await expect(requestDriveHistory(path, undefined, 'history')).rejects.toThrow(
      'Invalid Drive history path'
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects an empty authorization header', async () => {
    session.buildAccountAuthHeaders.mockResolvedValue({ Authorization: '  ' });
    await expect(
      requestDriveHistory('/v1/account/drive/snapshots', undefined, 'history')
    ).rejects.toThrow('臨時登入失效');
  });

  it('preserves a configured base path and returns successful JSON', async () => {
    fetch.mockResolvedValue({ ok: true, json: async () => ({ items: [] }) });
    await expect(
      requestDriveHistory(
        '/v1/account/drive/snapshots?limit=10&pageToken=next',
        undefined,
        'history'
      )
    ).resolves.toEqual({ items: [] });
    expect(fetch).toHaveBeenCalledWith(
      'https://worker.test/proxy/v1/account/drive/snapshots?limit=10&pageToken=next',
      expect.objectContaining({ headers: { Authorization: 'Bearer token' } })
    );
  });

  it('maps malformed JSON and non-2xx responses', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => {
        throw new Error('bad json');
      },
    });
    await expect(
      requestDriveHistory('/v1/account/drive/snapshots', undefined, 'history')
    ).rejects.toMatchObject({ code: 'UNKNOWN' });

    fetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ error_code: 'DRIVE_HISTORY_VERSION_NOT_FOUND' }),
    });
    await expect(
      requestDriveHistory('/v1/account/drive/snapshots', undefined, 'history')
    ).rejects.toMatchObject({ status: 404, code: 'DRIVE_HISTORY_VERSION_NOT_FOUND' });
  });
});
