import os from 'node:os';
import { afterEach, describe, expect, vi, test } from 'vitest';
import {
  capturePerformanceGlobals,
  installPerformanceDom,
  restorePerformanceGlobals,
} from '../../../helpers/performanceOptimizerTestHarness.js';

describe('performanceOptimizerTestHarness', () => {
  const originalCwd = process.cwd();

  afterEach(() => {
    process.chdir(originalCwd);
    vi.resetModules();
  });

  test('PERFORMANCE_HTML_FIXTURE should load independently of the test runner cwd', async () => {
    vi.resetModules();
    process.chdir(os.tmpdir());

    const { PERFORMANCE_HTML_FIXTURE } =
      await import('../../../helpers/performanceOptimizerTestHarness.js');

    expect(PERFORMANCE_HTML_FIXTURE).toContain('<h1>Article Title</h1>');
    expect(PERFORMANCE_HTML_FIXTURE).toContain('id="test-id"');
  });

  test('restores document and window descriptors and the original body markup', () => {
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
    const originalContent = document.createElement('main');
    originalContent.id = 'original-content';
    document.body.replaceChildren(originalContent);
    const state = capturePerformanceGlobals();

    installPerformanceDom('<section id="temporary-content"></section>');
    restorePerformanceGlobals(state);

    expect(document.body.children).toHaveLength(1);
    expect(document.body.firstElementChild).toMatchObject({ id: 'original-content' });
    expect(Object.getOwnPropertyDescriptor(globalThis, 'window')).toEqual(originalWindow);
    expect(Object.getOwnPropertyDescriptor(globalThis, 'document')).toEqual(originalDocument);
  });
});
