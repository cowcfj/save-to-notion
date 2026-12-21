import { describe, expect, test, vi } from 'vitest';
import { createChromeMock } from '../mocks/chrome.mjs';

const spyTarget = {
  value: () => 'original',
};

describe('Vitest setup 與共用 Chrome mock 基礎契約', () => {
  test('提供預設 jsdom URL、基礎 globals，且不注入未使用的 innerHTML helper', () => {
    expect(window.location.href).toBe('https://notion-chrome.test/');
    expect(typeof globalThis.CSS?.escape).toBe('function');
    expect(typeof globalThis.Logger?.log).toBe('function');
    expect(typeof globalThis.ImageUtils?.cleanImageUrl).toBe('function');
    expect(globalThis.createDOMFromHTML).toBeUndefined();
  });

  test('chrome.storage.local、sync、session 在 key 缺席時均支援 object defaults', async () => {
    await globalThis.chrome.storage.local.set({ savedLocal: 'yes' });
    await globalThis.chrome.storage.sync.set({ savedSync: 2 });
    await globalThis.chrome.storage.session.set({ savedSession: true });

    await expect(
      globalThis.chrome.storage.local.get({ savedLocal: 'fallback', missingLocal: 'default-local' })
    ).resolves.toEqual({ savedLocal: 'yes', missingLocal: 'default-local' });

    await expect(
      globalThis.chrome.storage.sync.get({ savedSync: 0, missingSync: 'default-sync' })
    ).resolves.toEqual({ savedSync: 2, missingSync: 'default-sync' });

    await expect(
      globalThis.chrome.storage.session.get({ savedSession: false, missingSession: 42 })
    ).resolves.toEqual({ savedSession: true, missingSession: 42 });
  });

  test('chrome.runtime.sendMessage 支援 Promise 與 callback 雙模式', async () => {
    const callback = vi.fn();
    const response = await globalThis.chrome.runtime.sendMessage({ action: 'ping' }, callback);

    expect(response).toEqual({ success: true });
    expect(callback).toHaveBeenCalledWith({ success: true });
  });

  test('createChromeMock._reset() 原地還原被覆寫或刪除的命名空間、方法與儲存狀態', async () => {
    const mockChrome = createChromeMock();
    const originalStorage = mockChrome.storage;
    const originalSendMessage = mockChrome.runtime.sendMessage;

    await mockChrome.storage.local.set({ token: 'secret' });
    mockChrome.storage.sync.get.mockResolvedValue({ hijacked: true });
    delete mockChrome.tabs.query;
    mockChrome.runtime = { lastError: { message: 'replaced' } };
    mockChrome.extraProp = 'leak';

    mockChrome._reset();

    expect(mockChrome.storage).toBe(originalStorage);
    expect(mockChrome.runtime.sendMessage).toBe(originalSendMessage);
    expect(mockChrome.extraProp).toBeUndefined();
    expect(mockChrome.runtime.lastError).toBeUndefined();
    expect(mockChrome.runtime.id).toBe('mock-extension-id');
    await expect(mockChrome.storage.local.get({ token: 'empty' })).resolves.toEqual({
      token: 'empty',
    });
    await expect(mockChrome.storage.sync.get({ k: 'v' })).resolves.toEqual({ k: 'v' });
    await expect(mockChrome.tabs.query({})).resolves.toHaveLength(1);
  });

  test('跨測試隔離（階段 1）：刻意覆寫 shared chrome methods、屬性、DOM 與 spyOn', async () => {
    await globalThis.chrome.storage.local.set({ leakedKey: 'stale' });
    globalThis.chrome.storage.sync.get.mockResolvedValue({ polluted: true });
    globalThis.chrome.tabs.query = vi.fn().mockResolvedValue([{ id: 999 }]);
    globalThis.chrome.runtime.lastError = { message: 'leaked error' };
    globalThis.chrome.runtime.id = 'mutated-id';
    globalThis.chrome.runtime.sendMessage = undefined;
    globalThis.chrome.customLeak = 'should-not-persist';
    vi.spyOn(spyTarget, 'value').mockReturnValue('mocked');

    const node = document.createElement('div');
    node.textContent = 'leaked-dom';
    document.body.append(node);

    expect(await globalThis.chrome.storage.sync.get('any')).toEqual({ polluted: true });
    expect(await globalThis.chrome.tabs.query({})).toEqual([{ id: 999 }]);
    expect(spyTarget.value()).toBe('mocked');
  });

  test('跨測試隔離（階段 2）：所有 shared chrome 方法、實作、儲存、DOM 與 spyOn 均已還原', async () => {
    await expect(
      globalThis.chrome.storage.local.get({ leakedKey: 'clean-default' })
    ).resolves.toEqual({ leakedKey: 'clean-default' });

    await expect(globalThis.chrome.storage.sync.get({ freshKey: 'ok' })).resolves.toEqual({
      freshKey: 'ok',
    });

    await expect(globalThis.chrome.tabs.query({})).resolves.toEqual([
      {
        id: 1,
        url: 'https://example.com/article',
        title: 'Test Article',
        active: true,
      },
    ]);

    expect(globalThis.chrome.runtime.lastError).toBeUndefined();
    expect(globalThis.chrome.runtime.id).toBe('mock-extension-id');
    await expect(globalThis.chrome.runtime.sendMessage({ action: 'verify' })).resolves.toEqual({
      success: true,
    });
    expect(globalThis.chrome.customLeak).toBeUndefined();
    expect(spyTarget.value()).toBe('original');
    expect(document.body.childNodes).toHaveLength(0);
  });
});
