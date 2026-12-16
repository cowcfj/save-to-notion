import vm from 'node:vm';
import { expect, test } from 'vitest';

test('background-vm project 免手動 NODE_OPTIONS 即可執行 vm.SourceTextModule 並橋接 VM context', async () => {
  expect(process.execArgv).toContain('--experimental-vm-modules');
  expect(window.location.href).toBe('https://notion-chrome.test/');

  const getVmContext = Object.getOwnPropertyDescriptor(
    globalThis,
    Symbol.for('notion-chrome.backgroundVmContext')
  )?.value;
  expect(typeof getVmContext).toBe('function');

  const context = getVmContext();
  expect(vm.isContext(context)).toBe(true);

  const module = new vm.SourceTextModule('export const answer = 42;', { context });
  await module.link(() => {
    throw new Error('unexpected import');
  });
  await module.evaluate();

  expect(module.namespace.answer).toBe(42);
});
