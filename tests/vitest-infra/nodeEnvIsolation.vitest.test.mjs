/**
 * @vitest-environment node
 */
import { expect, test } from 'vitest';

test('@vitest-environment node 嚴格隔離瀏覽器與 DOM mocks', () => {
  expect(typeof window).toBe('undefined');
  expect(typeof document).toBe('undefined');
  expect(globalThis.Logger).toBeUndefined();
  expect(globalThis.ImageUtils).toBeUndefined();
  expect(globalThis.chrome).toEqual({});
  expect(globalThis.chrome.runtime).toBeUndefined();
  expect(globalThis.chrome.storage).toBeUndefined();
});
