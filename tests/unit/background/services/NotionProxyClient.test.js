import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotionProxyClient } from '../../../../scripts/background/services/NotionProxyClient.js';
import { buildAccountAuthHeaders } from '../../../../scripts/auth/accountSession.js';
import { BUILD_ENV } from '../../../../scripts/config/env/index.js';

vi.mock('../../../../scripts/config/env/index.js', () => ({
  BUILD_ENV: { ENABLE_ACCOUNT: true },
}));
vi.mock('../../../../scripts/auth/accountSession.js', () => ({
  buildAccountAuthHeaders: vi.fn(async () => ({ Authorization: 'Bearer synthetic-session' })),
}));

describe('NotionProxyClient', () => {
  const client = new NotionProxyClient();
  const origin = 'https://save-to-notion-api.bulldrive.workers.dev';
  const base = `${origin}/v1/account/notion`;
  const callback = 'https://ext-id.chromiumapp.org/';
  const provider = vi.fn();
  const launchWebAuthFlow = vi.fn();

  beforeEach(() => {
    BUILD_ENV.OAUTH_SERVER_URL = origin;
    buildAccountAuthHeaders.mockClear();
    provider.mockReset();
    launchWebAuthFlow.mockReset();
    vi.stubGlobal('fetch', provider);
    vi.stubGlobal('chrome', {
      runtime: { id: 'ext-id' },
      identity: { getRedirectURL: () => callback, launchWebAuthFlow },
    });
  });

  afterEach(() => {
    BUILD_ENV.ENABLE_ACCOUNT = true;
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('does not send page content without an account session', async () => {
    buildAccountAuthHeaders.mockResolvedValueOnce({});
    await expect(client.save({ title: 'Synthetic title', blocks: [] })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
    expect(provider).not.toHaveBeenCalled();
  });

  it('sends page data only in the body of the managed save POST', async () => {
    const page = {
      profileId: 'profile',
      operationId: 'op',
      title: 'Test page',
      sourceUrl: 'https://source.example.test/article?mode=read#section',
      blocks: [],
    };
    provider.mockResolvedValueOnce(Response.json({ pageId: 'saved' }));
    await client.save(page);
    expect(provider).toHaveBeenCalledWith(
      new URL(`${base}/save`),
      expect.objectContaining({ method: 'POST', body: JSON.stringify(page), redirect: 'error' })
    );
  });

  it('reports a timeout when a save stalls after headers without repeating the write', async () => {
    vi.useFakeTimers();
    provider.mockImplementationOnce(async (_url, { signal }) => ({
      ok: true,
      status: 200,
      json: () =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        }),
    }));
    const save = client.save({ profileId: 'profile', operationId: 'op', blocks: [] });
    await Promise.all([
      expect(save).rejects.toMatchObject({ code: 'TIMEOUT' }),
      vi.advanceTimersByTimeAsync(15_000),
    ]);
    expect(provider).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('retains the HTTP status even if the Worker error response is not JSON', async () => {
    provider.mockResolvedValueOnce(new Response('unavailable', { status: 503 }));
    await expect(client.getConnection()).rejects.toMatchObject({
      code: 'PROXY_REQUEST_FAILED',
      status: 503,
    });
  });

  it('excludes raw error messages from managed requests', async () => {
    provider.mockResolvedValueOnce(
      Response.json({ error_code: 'INVALID_OPERATION', message: 'private-title' }, { status: 409 })
    );
    await expect(client.save({ profileId: 'profile', operationId: 'op' })).rejects.toMatchObject({
      code: 'INVALID_OPERATION',
      status: 409,
      message: expect.not.stringContaining('private-title'),
    });
  });

  it('keeps a hostile profile identifier inside the configured Worker origin', async () => {
    provider.mockResolvedValueOnce(Response.json({ connected: false }));
    const profileId = 'https://attacker.example/path?x=1&profile_id=other#fragment';
    await client.disconnect(profileId);
    const [requestUrl] = provider.mock.calls[0];
    expect(requestUrl.origin).toBe(origin);
    expect(requestUrl.pathname).toBe('/v1/account/notion/connection');
    expect([...requestUrl.searchParams]).toEqual([['profile_id', profileId]]);
    expect(requestUrl.hash).toBe('');
  });

  it('keeps managed requests under the configured Worker path prefix', async () => {
    BUILD_ENV.OAUTH_SERVER_URL = `${origin}/proxy///`;
    provider.mockResolvedValueOnce(Response.json({ connected: true }));
    await client.getConnection();
    expect(provider.mock.calls[0][0].href).toBe(`${origin}/proxy/v1/account/notion/connection`);
  });

  it.each([
    'file:///proxy',
    'not-a-url',
    'http://localhost:8787',
    origin.replace('https:', 'http:'),
    'https://other.bulldrive.workers.dev',
    `${origin}.example.test`,
    `${origin}:8443`,
    origin.replace('://', '://user@'),
    origin.replace('://', '://:synthetic@'),
    `blob:${origin}/id`,
    `${origin}/?debug=1`,
    `${origin}/#callback`,
    `${origin}/?`,
    `${origin}/#`,
  ])('rejects %s before requesting account authorization', async url => {
    BUILD_ENV.OAUTH_SERVER_URL = url;
    await expect(client.getConnection()).rejects.toMatchObject({ code: 'INVALID_ENDPOINT' });
    expect(buildAccountAuthHeaders).not.toHaveBeenCalled();
    expect(provider).not.toHaveBeenCalled();
  });

  it.each([{ ENABLE_ACCOUNT: false }, { OAUTH_SERVER_URL: '' }, { OAUTH_SERVER_URL: undefined }])(
    'does not contact a disabled Worker: %o',
    async settings => {
      Object.assign(BUILD_ENV, settings);
      await expect(client.getConnection()).rejects.toMatchObject({ code: 'PILOT_DISABLED' });
      expect(provider).not.toHaveBeenCalled();
    }
  );

  it.each(['', '   ', 'a'.repeat(101), null])(
    'rejects invalid reservation profile %s locally',
    async profileId => {
      await expect(client.reserveOperation({ profileId })).rejects.toMatchObject({
        code: 'INVALID_PROFILE',
      });
      expect(buildAccountAuthHeaders).not.toHaveBeenCalled();
      expect(provider).not.toHaveBeenCalled();
    }
  );

  it('reserves with just the authenticated profile and propagates a refusal', async () => {
    const operation = { operation_id: 'reserved', expires_at: '2026-12-29T00:00:00Z' };
    provider
      .mockResolvedValueOnce(Response.json(operation))
      .mockResolvedValueOnce(Response.json({ error_code: 'RESERVATION_LIMIT' }, { status: 429 }));
    const input = { profileId: 'profile', operationId: 'ignored', blocks: ['private'] };
    await expect(client.reserveOperation(input)).resolves.toEqual(operation);
    expect(provider).toHaveBeenCalledWith(
      new URL(`${base}/operations`),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ profileId: 'profile' }),
        headers: expect.objectContaining({ Authorization: 'Bearer synthetic-session' }),
      })
    );
    await expect(client.reserveOperation(input)).rejects.toMatchObject({
      code: 'RESERVATION_LIMIT',
      status: 429,
    });
    expect(provider).toHaveBeenCalledTimes(2);
  });

  it('limits disconnect to the registered profile and requires connected: false from the Worker', async () => {
    provider.mockResolvedValueOnce(Response.json({ connected: false }));
    await client.disconnect('profile/a');
    expect(provider).toHaveBeenCalledWith(
      new URL(`${base}/connection?profile_id=profile%2Fa`),
      expect.objectContaining({
        method: 'DELETE',
        cache: 'no-store',
        redirect: 'error',
        headers: expect.objectContaining({ Authorization: 'Bearer synthetic-session' }),
      })
    );
    provider.mockResolvedValueOnce(Response.json({}));
    await expect(client.disconnect('profile/a')).rejects.toMatchObject({
      code: 'DISCONNECT_UNCONFIRMED',
    });
    await expect(client.disconnect('')).rejects.toMatchObject({ code: 'INVALID_PROFILE' });
    expect(provider).toHaveBeenCalledTimes(2);
  });

  it('binds OAuth start to the extension ID and passes its authorization URL to Chrome', async () => {
    const authorizationUrl = 'https://api.notion.com/v1/oauth/authorize?state=synthetic';
    provider
      .mockResolvedValueOnce(Response.json({ authorization_url: authorizationUrl }))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          connection_id: 'new-connection',
          profile_id: 'new-profile',
          account_user_id: 'account-user-1',
        }),
      });
    launchWebAuthFlow.mockResolvedValueOnce(
      `${callback}?managed_ticket=synthetic-ticket&ext_id=ext-id`
    );

    await expect(client.setupProfile()).resolves.toEqual({
      connection_id: 'new-connection',
      profile_id: 'new-profile',
      account_user_id: 'account-user-1',
    });

    expect(provider).toHaveBeenNthCalledWith(
      1,
      new URL(`${base}/oauth/start?ext_id=ext-id`),
      expect.any(Object)
    );
    expect(launchWebAuthFlow).toHaveBeenCalledWith({ url: authorizationUrl, interactive: true });
  });

  it.each([
    'https://wrong.example.test/?managed_ticket=fake&ext_id=ext-id',
    `${callback}wrong-path?managed_ticket=fake&ext_id=ext-id`,
    'not-a-url?managed_ticket=fake&ext_id=ext-id',
    `${callback}?ext_id=ext-id`,
    `${callback}?managed_ticket=fake&ext_id=other`,
  ])('rejects an invalid callback %s before completion', async redirect => {
    provider.mockResolvedValueOnce(
      Response.json({ authorization_url: 'https://api.notion.com/v1/oauth/authorize' })
    );
    launchWebAuthFlow.mockResolvedValueOnce(redirect);
    await expect(client.setupProfile()).rejects.toMatchObject({ code: 'OAUTH_CALLBACK_INVALID' });
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it('completes the managed ticket before registering the profile', async () => {
    provider
      .mockResolvedValueOnce(
        Response.json({ authorization_url: 'https://api.notion.com/v1/oauth/authorize' })
      )
      .mockResolvedValueOnce(
        Response.json({
          connection_id: 'new-connection',
          profile_id: 'new-profile',
          account_user_id: 'account-user-1',
        })
      );
    launchWebAuthFlow.mockResolvedValueOnce(
      `${callback}?managed_ticket=synthetic-ticket&ext_id=ext-id`
    );
    await expect(client.setupProfile()).resolves.toEqual({
      connection_id: 'new-connection',
      profile_id: 'new-profile',
      account_user_id: 'account-user-1',
    });
    expect(provider).toHaveBeenNthCalledWith(
      1,
      new URL(`${base}/oauth/start?ext_id=ext-id`),
      expect.any(Object)
    );
    expect(launchWebAuthFlow).toHaveBeenCalledWith({
      url: 'https://api.notion.com/v1/oauth/authorize',
      interactive: true,
    });
    expect(provider).toHaveBeenNthCalledWith(
      2,
      new URL(`${base}/oauth/complete-profile`),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ ticket: 'synthetic-ticket' }),
      })
    );
    expect(provider).toHaveBeenCalledTimes(2);
  });
});
