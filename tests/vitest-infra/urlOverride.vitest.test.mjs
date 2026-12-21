/**
 * @vitest-environment jsdom
 * @vitest-environment-options { "url": "https://example.com/page" }
 */
import { expect, test } from 'vitest';

test('@vitest-environment-options 可覆寫 jsdom 頁面 URL', () => {
  expect(window.location.href).toBe('https://example.com/page');
});
