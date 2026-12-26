import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotionProxyClient } from '../../../../scripts/background/services/NotionProxyClient.js';
import { buildAccountAuthHeaders } from '../../../../scripts/auth/accountSession.js';

vi.mock('../../../../scripts/config/env/index.js', () => ({
  BUILD_ENV: { ENABLE_ACCOUNT: true, OAUTH_SERVER_URL: 'https://worker.example.test/' },
}));
vi.mock('../../../../scripts/auth/accountSession.js', () => ({
  buildAccountAuthHeaders: vi.fn(async () => ({ Authorization: 'Bearer synthetic-session' })),
}));

describe('NotionProxyClient', () => {
  const client = new NotionProxyClient();
  const base = 'https://worker.example.test/v1/account/notion';
  const callback = 'https://ext-id.chromiumapp.org/';
  const provider = vi.fn();
  const launchWebAuthFlow = vi.fn();

  beforeEach(() => {
    provider.mockReset();
    launchWebAuthFlow.mockReset();
    vi.stubGlobal('fetch', provider);
    vi.stubGlobal('chrome', {
      runtime: { id: 'ext-id' },
      identity: { getRedirectURL: () => callback, launchWebAuthFlow },
    });
  });

  afterEach(() => {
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

  it('keeps a hostile profile identifier inside the configured Worker origin', async () => {
    provider.mockResolvedValueOnce(Response.json({ connected: false }));
    await client.disconnect('https://attacker.example/path');
    const [requestUrl] = provider.mock.calls[0];
    expect(new URL(requestUrl.toString()).origin).toBe('https://worker.example.test');
    expect(new URL(requestUrl.toString()).searchParams.get('profile_id')).toBe(
      'https://attacker.example/path'
    );
  });

  it('limits disconnect to the registered profile and requires connected: false from the Worker', async () => {
    provider.mockResolvedValueOnce(Response.json({ connected: false }));
    await client.disconnect('profile/a');
    expect(provider).toHaveBeenCalledWith(
      new URL(`${base}/connection?profile_id=profile%2Fa`),
      expect.objectContaining({
        method: 'DELETE',
        cache: 'no-store',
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

  it.each(['https://wrong.example.test/', `${callback}wrong-path`, 'not-a-url'])(
    'rejects a ticket from %s before completion',
    async redirect => {
      provider.mockResolvedValueOnce(
        Response.json({ authorization_url: 'https://api.notion.com/v1/oauth/authorize' })
      );
      launchWebAuthFlow.mockResolvedValueOnce(`${redirect}?managed_ticket=fake&ext_id=ext-id`);
      await expect(client.setupProfile()).rejects.toMatchObject({ code: 'OAUTH_CALLBACK_INVALID' });
      expect(provider).toHaveBeenCalledTimes(1);
    }
  );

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
