/**
 * @vitest-environment node
 */

import { afterEach, beforeEach, describe, expect, vi, test } from 'vitest';
import { snapshotGlobals } from './rootUtilsHarness.mjs';

function makeChromeMock({ versionName = '1.0.0-dev', storageDebugValue, sendMessageImpl } = {}) {
  return {
    runtime: {
      id: 'native-logger-test',
      getManifest: vi.fn().mockReturnValue({
        version: '1.0.0',
        version_name: versionName,
      }),
      sendMessage:
        sendMessageImpl ??
        vi.fn((_message, callback) => {
          callback?.();
        }),
      lastError: null,
    },
    storage: {
      sync: {
        get: vi.fn((_keys, callback) => {
          callback(storageDebugValue === undefined ? {} : { enableDebugLogs: storageDebugValue });
        }),
      },
      session: {
        get: vi.fn().mockResolvedValue({}),
        set: vi.fn().mockResolvedValue(undefined),
      },
      onChanged: {
        addListener: vi.fn(),
      },
    },
    alarms: {
      create: vi.fn(),
      clear: vi.fn(),
      onAlarm: {
        addListener: vi.fn(),
        removeListener: vi.fn(),
      },
    },
  };
}

function installBackgroundRuntime(options) {
  globalThis.self = {
    addEventListener: vi.fn(),
  };
  globalThis.chrome = makeChromeMock(options);
}

function installContentScriptRuntime(options) {
  const runtimeGlobal = {
    addEventListener: vi.fn(),
  };
  globalThis.self = runtimeGlobal;
  globalThis.window = runtimeGlobal;
  globalThis.chrome = makeChromeMock(options);
}

async function importFreshLogger() {
  vi.resetModules();
  return import('../../../scripts/utils/Logger.js');
}

let consoleSpies;
let restoreGlobals;

beforeEach(() => {
  restoreGlobals = snapshotGlobals([
    'chrome',
    'self',
    'window',
    'Logger',
    '__BACKGROUND_BUILD__',
    '__CONTENT_SCRIPT_BUILD__',
  ]);
  consoleSpies = {
    debug: vi.spyOn(console, 'debug').mockImplementation(() => {}),
    log: vi.spyOn(console, 'log').mockImplementation(() => {}),
    info: vi.spyOn(console, 'info').mockImplementation(() => {}),
    warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
    error: vi.spyOn(console, 'error').mockImplementation(() => {}),
  };
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  restoreGlobals();
});

describe('Logger native ESM depth coverage', () => {
  test('production background builds expose Logger on the worker global', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    globalThis.__BACKGROUND_BUILD__ = true;

    try {
      installBackgroundRuntime({ versionName: '1.0.0' });
      const { default: Logger } = await importFreshLogger();

      expect(globalThis.Logger).toBe(Logger);
    } finally {
      process.env.NODE_ENV = previousNodeEnv;
    }
  });

  test('debug-level methods dispatch only when debug mode is enabled', async () => {
    installBackgroundRuntime({ versionName: '1.0.0' });
    const { default: Logger } = await importFreshLogger();

    Logger.debug('hidden debug');
    Logger.log('hidden log');
    Logger.info('hidden info');
    expect(consoleSpies.debug).not.toHaveBeenCalled();
    expect(consoleSpies.log).not.toHaveBeenCalled();
    expect(consoleSpies.info).not.toHaveBeenCalledWith(
      expect.stringContaining('[INFO]'),
      'hidden info'
    );

    const onChanged = chrome.storage.onChanged.addListener.mock.calls[0][0];
    onChanged({ enableDebugLogs: { newValue: true } }, 'sync');

    Logger.debug('visible debug', { feature: 'native' });
    Logger.log('visible log');
    Logger.info('visible info');

    expect(consoleSpies.debug).toHaveBeenCalledWith(
      expect.stringContaining('[DEBUG]'),
      'visible debug',
      { feature: 'native' }
    );
    expect(consoleSpies.log).toHaveBeenCalledWith(expect.stringContaining('[LOG]'), 'visible log');
    expect(consoleSpies.info).toHaveBeenCalledWith(
      expect.stringContaining('[INFO]'),
      'visible info'
    );
  });

  test('warn and error write sanitized background entries into LogBuffer', async () => {
    installBackgroundRuntime({ versionName: '1.0.0-dev' });
    const { default: Logger } = await importFreshLogger();

    Logger.warn('token secret_abc123', {
      url: 'https://example.com/page?token=abc&utm_source=x',
      headers: {
        Accept: 'application/json',
        Authorization: 'Bearer secret',
      },
    });
    Logger.error('[Uncaught Exception] failure secret_abc123', new Error('boom'));

    const buffer = Logger.getBuffer();
    expect(buffer).not.toBeNull();
    const entries = buffer.getAll();
    const warnEntry = entries.find(entry => entry.level === 'warn');
    const errorEntry = entries.find(entry => entry.level === 'error');

    expect(warnEntry).toEqual(
      expect.objectContaining({
        source: 'background',
        message: expect.stringContaining('[REDACTED_TOKEN]'),
      })
    );
    expect(warnEntry.context).toEqual(
      expect.objectContaining({
        url: 'https://example.com/page?token=[REDACTED_TOKEN]',
        headers: {
          Accept: 'application/json',
          Authorization: '[REDACTED_HEADER]',
        },
      })
    );
    expect(errorEntry.message).toContain('[Uncaught Exception] failure');
    expect(errorEntry.context).toEqual(
      expect.objectContaining({
        message: 'boom',
        name: '[REDACTED_TITLE]',
        stack: expect.stringContaining('Error: boom'),
      })
    );
  });

  test('addLogToBuffer preserves source and sanitizes context before pushing', async () => {
    installBackgroundRuntime({ versionName: '1.0.0-dev' });
    const { default: Logger } = await importFreshLogger();

    Logger.addLogToBuffer({
      level: 'info',
      message: 'manual secret_abc123',
      source: '/options.html',
      context: {
        title: 'Private page title',
        nested: {
          password: 'do-not-log',
        },
      },
    });

    const entry = Logger.getBuffer()
      .getAll()
      .find(log => log.source === '/options.html');
    expect(entry).toEqual(
      expect.objectContaining({
        level: 'info',
        source: '/options.html',
        message: 'manual [REDACTED_TOKEN]',
      })
    );
    expect(entry.context).toEqual({
      title: '[REDACTED_TITLE]',
      nested: {
        password: '[REDACTED_SENSITIVE_KEY]',
      },
    });
  });

  test('parseArgsToContext keeps Error fields and extra details', async () => {
    installBackgroundRuntime();
    const { parseArgsToContext } = await importFreshLogger();
    const error = new TypeError('bad shape');
    error.code = 'ERR_BAD_SHAPE';

    expect(parseArgsToContext([error, 'detail'])).toEqual(
      expect.objectContaining({
        message: 'bad shape',
        name: 'TypeError',
        code: 'ERR_BAD_SHAPE',
        details: ['detail'],
      })
    );
    expect(parseArgsToContext(['plain', 42])).toEqual({
      details: ['plain', 42],
    });
  });

  test('content-script bridge batches debug logs and serializes IPC payloads safely', async () => {
    vi.useFakeTimers();
    globalThis.self = {
      addEventListener: vi.fn(),
    };
    globalThis.window = globalThis.self;
    globalThis.chrome = makeChromeMock({ versionName: '1.0.0-dev' });

    const { default: Logger } = await importFreshLogger();
    const circular = { name: 'native' };
    circular.self = circular;

    Logger.info('queued info', circular, () => {}, Symbol('flag'));
    expect(chrome.runtime.sendMessage).not.toHaveBeenCalled();

    vi.advanceTimersByTime(500);

    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'devLogSinkBatch',
        logs: [
          expect.objectContaining({
            level: 'info',
            message: 'queued info',
            args: expect.any(Array),
          }),
        ],
      }),
      expect.any(Function)
    );
    const sentArgs = chrome.runtime.sendMessage.mock.calls[0][0].logs[0].args;
    expect(sentArgs[0].self).toBe(sentArgs[0]);
    expect(sentArgs[1]).toBe('[Function]');
    expect(sentArgs[2]).toBe('Symbol(flag)');
  });

  test('warn sends Error custom properties through immediate devLogSink payloads', async () => {
    installContentScriptRuntime({ versionName: '1.0.0-dev' });
    const { default: Logger } = await importFreshLogger();
    const error = new TypeError('native bridge warning');
    error.code = 'ERR_NATIVE_BRIDGE';
    error.detail = { attempt: 2 };

    Logger.warn('warn bridge', error);

    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'devLogSink',
        level: 'warn',
        message: 'warn bridge',
        args: [
          expect.objectContaining({
            message: 'native bridge warning',
            name: 'TypeError',
            stack: expect.stringContaining('TypeError: native bridge warning'),
            code: 'ERR_NATIVE_BRIDGE',
            detail: { attempt: 2 },
          }),
        ],
      }),
      expect.any(Function)
    );
  });

  test('warn serializes nested arrays, circular values, symbols, functions, and throwing getters', async () => {
    installContentScriptRuntime({ versionName: '1.0.0-dev' });
    const { default: Logger } = await importFreshLogger();
    const nestedError = new Error('nested failure');
    const circular = { label: 'root' };
    circular.self = circular;
    const throwing = {};
    Object.defineProperty(throwing, 'broken', {
      enumerable: true,
      get() {
        throw new Error('getter failed');
      },
    });

    Logger.warn('nested bridge', [nestedError, () => {}, Symbol('flag'), circular, throwing]);

    const sentArgs = chrome.runtime.sendMessage.mock.calls[0][0].args[0];
    expect(sentArgs[0]).toEqual(
      expect.objectContaining({
        message: 'nested failure',
        name: 'Error',
      })
    );
    expect(sentArgs[1]).toBe('[Function]');
    expect(sentArgs[2]).toBe('Symbol(flag)');
    expect(sentArgs[3].self).toBe(sentArgs[3]);
    expect(sentArgs[4].broken).toBe('[Unserializable Object]');
  });

  test('ready formats the shortcut and flushes it through the content-script bridge', async () => {
    vi.useFakeTimers();
    installContentScriptRuntime({ versionName: '1.0.0-dev' });
    const { default: Logger } = await importFreshLogger();

    Logger.ready('extension loaded', { stage: 'native-esm' });
    vi.advanceTimersByTime(500);

    expect(consoleSpies.info).toHaveBeenCalledWith(
      expect.stringContaining('[INFO]'),
      '📦 extension loaded',
      { stage: 'native-esm' }
    );
    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'devLogSinkBatch',
        logs: [
          expect.objectContaining({
            level: 'info',
            message: '📦 extension loaded',
            args: [{ stage: 'native-esm' }],
          }),
        ],
      }),
      expect.any(Function)
    );
  });

  test('runtime lastError callbacks after bridge sends are safe no-ops', async () => {
    installContentScriptRuntime({
      sendMessageImpl: vi.fn((_message, callback) => {
        chrome.runtime.lastError = { message: 'context invalidated' };
        callback?.();
        chrome.runtime.lastError = null;
      }),
    });
    const { default: Logger } = await importFreshLogger();

    expect(() => Logger.warn('bridge lastError', { ok: true })).not.toThrow();
    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'devLogSink',
        level: 'warn',
        message: 'bridge lastError',
      }),
      expect.any(Function)
    );
  });

  test('runtime send failures and frame-removal errors are safe no-ops', async () => {
    installBackgroundRuntime({
      sendMessageImpl: vi.fn(() => {
        throw new Error('runtime disconnected');
      }),
    });
    const { default: Logger } = await importFreshLogger();

    expect(() => Logger.warn('bridge failure', { ok: true })).not.toThrow();

    consoleSpies.error.mockClear();
    Logger.error('Frame with ID 10 was removed');
    expect(consoleSpies.error).not.toHaveBeenCalled();
  });
});

describe('content-script runtime global cleanup', () => {
  const originalSelfDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'self');
  const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalSelf = { existing: 'self' };
  const originalWindow = { existing: 'window' };

  function restoreGlobal(name, descriptor) {
    if (descriptor) {
      Object.defineProperty(globalThis, name, descriptor);
      return;
    }

    delete globalThis[name];
  }

  beforeAll(() => {
    Object.defineProperty(globalThis, 'self', {
      configurable: true,
      enumerable: true,
      writable: true,
      value: originalSelf,
    });
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      enumerable: true,
      writable: true,
      value: originalWindow,
    });
  });

  afterAll(() => {
    restoreGlobal('self', originalSelfDescriptor);
    restoreGlobal('window', originalWindowDescriptor);
  });

  test('installs content-script globals over existing browser globals', () => {
    installContentScriptRuntime({ versionName: '1.0.0-dev' });

    expect(globalThis.self).not.toBe(originalSelf);
    expect(globalThis.window).not.toBe(originalWindow);
  });

  test('restores browser globals that existed before content-script runtime installation', () => {
    expect(globalThis.self).toBe(originalSelf);
    expect(globalThis.window).toBe(originalWindow);
  });
});
