/**
 * @jest-environment ./tests/native-esm/background/BackgroundVmEnvironment.mjs
 */
import { expect, jest, test } from '@jest/globals';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { importBackgroundEntrypoint } from './backgroundLifecycleHarness.mjs';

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
  const getter = jest.fn(() => {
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

test('lifecycle: setup preserves the original error when cleanup also rejects', () => {
  const source = `
    import assert from 'node:assert/strict';
    import { TestEnvironment } from 'jest-environment-jsdom';
    import Environment from './tests/native-esm/background/BackgroundVmEnvironment.mjs';
    const config = { projectConfig: { testEnvironmentOptions: {}, globals: {}, fakeTimers: {} } };
    const metadata = { console, docblockPragmas: {}, testPath: 'background-vm-context' };
    const env = new Environment(config, metadata);
    const host = env.global;
    const key = Symbol.for('notion-chrome.backgroundVmContext');
    const originalSetup = TestEnvironment.prototype.setup;
    const originalTeardown = TestEnvironment.prototype.teardown;
    const setupError = new Error('original setup failure');
    const cleanupError = new Error('secondary cleanup failure');
    let cleanupCalls = 0;
    TestEnvironment.prototype.setup = async () => { throw setupError; };
    TestEnvironment.prototype.teardown = async function () {
      cleanupCalls++;
      await originalTeardown.call(this);
      throw cleanupError;
    };
    try { await assert.rejects(env.setup(), error => error === setupError); }
    finally {
      TestEnvironment.prototype.setup = originalSetup;
      TestEnvironment.prototype.teardown = originalTeardown;
      if (env.getVmContext()) await env.teardown();
    }
    assert.equal(cleanupCalls, 1);
    assert.equal(env.getVmContext(), null);
    assert.equal(Object.hasOwn(host, key), false);
  `;
  expect(() =>
    execFileSync(process.execPath, ['--input-type=module', '-e', source], {
      cwd: process.cwd(),
      timeout: 15000,
      encoding: 'utf8',
    })
  ).not.toThrow();
});

test('lifecycle: real environment restores bridge descriptors and releases saved accessors', () => {
  const source = `
    import assert from 'node:assert/strict';
    import { TestEnvironment } from 'jest-environment-jsdom';
    import Environment from './tests/native-esm/background/BackgroundVmEnvironment.mjs';
    const key = Symbol.for('notion-chrome.backgroundVmContext');
    const config = { projectConfig: { testEnvironmentOptions: {}, globals: {}, fakeTimers: {} } };
    const metadata = { console, docblockPragmas: {}, testPath: 'background-vm-context' };
    for (const existing of [false, true]) {
      const env = new Environment(config, metadata);
      const host = env.global;
      const old = { configurable: true, enumerable: true, writable: true, value: () => 'old' };
      if (existing) Object.defineProperty(host, key, old);
      await env.setup();
      const descriptor = Object.getOwnPropertyDescriptor(host, key);
      assert.equal(descriptor.enumerable, false);
      assert.equal(descriptor.writable, false);
      assert.equal(descriptor.configurable, true);
      const accessor = host[key];
      assert.equal(accessor(), env.getVmContext());
      await env.teardown();
      assert.equal(accessor(), null);
      assert.deepEqual(Object.getOwnPropertyDescriptor(host, key), existing ? old : undefined);
      await env.teardown();
    }
    const setup = TestEnvironment.prototype.setup;
    const env = new Environment(config, metadata);
    const host = env.global;
    TestEnvironment.prototype.setup = async () => { throw new Error('setup failure'); };
    try { await assert.rejects(env.setup(), /setup failure/); }
    finally { TestEnvironment.prototype.setup = setup; }
    assert.equal(env.getVmContext(), null);
    assert.equal(Object.hasOwn(host, key), false);
    const failedInstall = new Environment(config, metadata);
    Object.defineProperty(failedInstall.global, key, { configurable: false, value: 'locked' });
    await assert.rejects(failedInstall.setup(), /redefine property/);
    assert.equal(failedInstall.getVmContext(), null);
    const failedTeardown = new Environment(config, metadata);
    const savedHost = failedTeardown.global;
    await failedTeardown.setup();
    const accessor = savedHost[key];
    const teardown = TestEnvironment.prototype.teardown;
    TestEnvironment.prototype.teardown = async function () { await teardown.call(this); throw new Error('teardown failure'); };
    try { await assert.rejects(failedTeardown.teardown(), /teardown failure/); }
    finally { TestEnvironment.prototype.teardown = teardown; }
    assert.equal(Object.hasOwn(savedHost, key), false);
    assert.equal(accessor(), null);
  `;
  expect(() =>
    execFileSync(process.execPath, ['--input-type=module', '-e', source], {
      cwd: process.cwd(),
      timeout: 15000,
      encoding: 'utf8',
    })
  ).not.toThrow();
});
