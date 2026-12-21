/**
 * @vitest-environment node
 */

import { vi } from 'vitest';

describe('Logger production background build', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalLogger = globalThis.Logger;

  beforeEach(() => {
    vi.resetModules();
    process.env.NODE_ENV = 'production';
    globalThis.__BACKGROUND_BUILD__ = true;
    globalThis.chrome = { runtime: { id: 'worker', getManifest: () => ({ version: '1.0.0' }) } };
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    globalThis.Logger = originalLogger;
    delete globalThis.__BACKGROUND_BUILD__;
    delete globalThis.self;
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.addEventListener;
  });

  test('沒有 self 或 window 時仍將正式版 Logger 掛到全域', async () => {
    const { default: Logger } = await import('../../../scripts/utils/Logger.js');
    expect(globalThis.Logger).toBe(Logger);
  });

  test('背景旗標優先於頁面環境，只註冊 worker 的錯誤監聽器', async () => {
    const onWorkerEvent = vi.fn();
    globalThis.self = { addEventListener: onWorkerEvent };
    globalThis.window = globalThis;
    globalThis.document = { addEventListener: vi.fn() };
    globalThis.addEventListener = vi.fn();

    const { default: Logger } = await import('../../../scripts/utils/Logger.js');
    expect(Logger.getBuffer()).not.toBeNull();
    expect(onWorkerEvent).toHaveBeenCalledWith('error', expect.any(Function));
    expect(onWorkerEvent).toHaveBeenCalledWith('unhandledrejection', expect.any(Function));
    expect(globalThis.document.addEventListener).not.toHaveBeenCalled();
    expect(globalThis.addEventListener).not.toHaveBeenCalled();
  });
});
