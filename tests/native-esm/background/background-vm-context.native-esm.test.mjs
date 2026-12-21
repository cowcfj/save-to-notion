/**
 * @vitest-environment ./tests/native-esm/background/VitestBackgroundVmEnvironment.mjs
 */
import { expect, vi, test } from 'vitest';
import vm from 'node:vm';
import { importBackgroundEntrypoint } from './backgroundLifecycleHarness.mjs';
import { createBackgroundVmEnvironment } from './VitestBackgroundVmEnvironment.mjs';

const key = Symbol.for('notion-chrome.backgroundVmContext');
const context = () => {
  const accessor = Object.getOwnPropertyDescriptor(globalThis, key)?.value;
  if (typeof accessor !== 'function') {
    throw new TypeError(
      'Background lifecycle harness requires an active BackgroundVmEnvironment context.'
    );
  }
  return accessor();
};

async function evaluate(source) {
  const module = new vm.SourceTextModule(source, { context: context() });
  await module.link(() => {
    throw new Error('Unexpected import');
  });
  await module.evaluate();
  return module.namespace;
}

function restore(key, descriptor) {
  if (descriptor) Object.defineProperty(globalThis, key, descriptor);
  else delete globalThis[key];
}

test('globals: existing context preserves global aliases and realm constructors', async () => {
  expect(vm.isContext(context())).toBe(true);
  const module = await evaluate(`export const globals = [globalThis, global, window, self];
    export const constructors = [Error, TypeError, RangeError, ReferenceError, AggregateError, Promise, Array, Object];
    export const errors = [new Error(), new TypeError(), new RangeError(), new ReferenceError(), new AggregateError([])];
    export const isError = value => value instanceof Error;`);
  for (const alias of module.globals) expect(alias).toBe(globalThis);
  expect(module.constructors).toEqual([
    Error,
    TypeError,
    RangeError,
    ReferenceError,
    AggregateError,
    Promise,
    Array,
    Object,
  ]);
  for (const [index, error] of module.errors.entries()) {
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(module.constructors[index]);
  }
  for (const error of [
    new Error(),
    new TypeError(),
    new RangeError(),
    new ReferenceError(),
    new AggregateError([]),
  ])
    expect(module.isError(error)).toBe(true);
  expect(module.isError({ message: 'not an error' })).toBe(false);
});

test('globals: bare and property lookups remain live across replacement deletion and accessor changes', async () => {
  const descriptors = new Map(
    ['Logger', 'chrome'].map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)])
  );
  try {
    const a = { identity: 'A' };
    const b = { identity: 'B' };
    globalThis.Logger = a;
    globalThis.chrome = a;
    const module = await evaluate(
      'export const bare = () => [Logger, chrome]; export const properties = () => [globalThis.Logger, globalThis.chrome];'
    );
    expect(module.bare()[0]).toBe(a);
    expect(module.bare()[1]).toBe(a);
    expect(module.properties()[0]).toBe(a);
    expect(module.properties()[1]).toBe(a);
    globalThis.Logger = b;
    globalThis.chrome = b;
    expect(module.bare()[0]).toBe(b);
    expect(module.bare()[1]).toBe(b);
    expect(module.properties()[0]).toBe(b);
    expect(module.properties()[1]).toBe(b);
    delete globalThis.Logger;
    delete globalThis.chrome;
    expect(module.bare).toThrow(ReferenceError);
    expect(module.properties()).toEqual([undefined, undefined]);
    let backing = a;
    Object.defineProperty(globalThis, 'Logger', { configurable: true, get: () => backing });
    globalThis.chrome = a;
    expect(module.bare()[0]).toBe(a);
    expect(module.bare()[1]).toBe(a);
    backing = b;
    expect(module.bare()[0]).toBe(b);
    expect(module.bare()[1]).toBe(a);
    expect(module.properties()[0]).toBe(b);
    expect(module.properties()[1]).toBe(a);
  } finally {
    for (const [name, descriptor] of descriptors) restore(name, descriptor);
  }
});

test.each([undefined, () => null, () => ({})])(
  'lifecycle: real harness rejects absent or invalid bridge %p',
  async accessor => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    try {
      if (accessor) Object.defineProperty(globalThis, key, { configurable: true, value: accessor });
      else delete globalThis[key];
      await expect(importBackgroundEntrypoint()).rejects.toThrow(
        'Background lifecycle harness requires an active BackgroundVmEnvironment context.'
      );
    } finally {
      restore(key, descriptor);
    }
  }
);

test.each([
  ['missing', undefined],
  ['non-callable', { configurable: true, value: {} }],
  [
    'accessor',
    {
      configurable: true,
      get: () => {
        throw new Error('unexpected bridge getter');
      },
    },
  ],
])(
  'lifecycle: context helper rejects %s bridge explicitly without invoking getters',
  (_name, replacement) => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    try {
      delete globalThis[key];
      if (replacement) Object.defineProperty(globalThis, key, replacement);
      expect(context).toThrow(
        'Background lifecycle harness requires an active BackgroundVmEnvironment context.'
      );
    } finally {
      restore(key, descriptor);
    }
  }
);

test('lifecycle: real harness rejects a bridge getter without invoking it', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
  const getter = vi.fn(() => {
    throw new Error('unexpected bridge getter');
  });
  try {
    Object.defineProperty(globalThis, key, { configurable: true, get: getter });
    await expect(importBackgroundEntrypoint()).rejects.toThrow(
      'Background lifecycle harness requires an active BackgroundVmEnvironment context.'
    );
    expect(getter).not.toHaveBeenCalled();
  } finally {
    restore(key, descriptor);
  }
});

test('lifecycle: setup preserves the original error when cleanup also rejects', async () => {
  const host = vm.createContext({});
  const key = Symbol.for('notion-chrome.backgroundVmContext');
  Object.defineProperty(host, key, { configurable: false, value: 'locked' });
  const setupError = new TypeError(`Cannot redefine property: ${String(key)}`);
  const cleanupError = new Error('secondary cleanup failure');
  const teardown = vi.fn(async () => {
    throw cleanupError;
  });
  const environment = createBackgroundVmEnvironment({
    setupVM: async () => ({ getVmContext: () => host, teardown }),
    setup: async () => {},
  });

  await expect(environment.setupVM()).rejects.toThrow(setupError.message);
  expect(teardown).toHaveBeenCalledOnce();
  expect(host[key]).toBe('locked');
});

test('lifecycle: environment restores bridge descriptors and releases saved accessors', async () => {
  const key = Symbol.for('notion-chrome.backgroundVmContext');

  for (const existing of [false, true]) {
    const host = vm.createContext({});
    const old = { configurable: true, enumerable: true, writable: true, value: () => 'old' };
    if (existing) Object.defineProperty(host, key, old);
    const vmTeardown = vi.fn(async () => {});
    const environment = createBackgroundVmEnvironment({
      setupVM: async () => ({ getVmContext: () => host, teardown: vmTeardown }),
      setup: async () => {},
    });

    const session = await environment.setupVM();
    const descriptor = Object.getOwnPropertyDescriptor(host, key);
    expect(descriptor).toMatchObject({ enumerable: false, writable: false, configurable: true });
    const accessor = host[key];
    expect(accessor()).toBe(host);
    await session.teardown();
    expect(accessor()).toBeNull();
    expect(Object.getOwnPropertyDescriptor(host, key)).toEqual(existing ? old : undefined);
    await session.teardown();
    expect(vmTeardown).toHaveBeenCalledOnce();
  }
});

test('lifecycle: environment restores bridge and releases accessors when teardown rejects', async () => {
  const key = Symbol.for('notion-chrome.backgroundVmContext');
  const host = vm.createContext({});
  const old = { configurable: true, enumerable: true, writable: true, value: () => 'old' };
  Object.defineProperty(host, key, old);
  const teardownError = new Error('VM teardown failed');
  const vmTeardown = vi.fn(async () => {
    throw teardownError;
  });
  const environment = createBackgroundVmEnvironment({
    setupVM: async () => ({ getVmContext: () => host, teardown: vmTeardown }),
    setup: async () => {},
  });

  const session = await environment.setupVM();
  const accessor = Object.getOwnPropertyDescriptor(host, key).value;
  expect(accessor()).toBe(host);

  await expect(session.teardown()).rejects.toBe(teardownError);

  expect(Object.getOwnPropertyDescriptor(host, key)).toEqual(old);
  expect(accessor()).toBeNull();
  await session.teardown();
  expect(vmTeardown).toHaveBeenCalledOnce();
});
