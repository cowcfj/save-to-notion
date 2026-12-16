/**
 * manifest.json — auth callback web_accessible_resources 測試
 *
 * 驗證 canonical auth page 已正確加入 web_accessible_resources，
 * 且 root auth.html legacy callback surface 已移除。
 *
 * @see manifest.json
 * @see docs/plans/2026-04-17-cloudflare-frontend-account-integration-plan.md §Task 2
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const AUTH_RESOURCE = 'pages/auth/auth.html';

function findAuthEntry(manifest) {
  return manifest.web_accessible_resources.find(entry => entry.resources?.includes(AUTH_RESOURCE));
}

describe('manifest.json — auth callback web_accessible_resources', () => {
  let manifest;

  beforeAll(() => {
    const manifestPath = path.resolve(__dirname, '../../../manifest.json');
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  });

  test('web_accessible_resources 應只包含 canonical auth page', () => {
    const authEntry = findAuthEntry(manifest);
    expect(authEntry).toBeDefined();
    expect(authEntry?.resources).toEqual([AUTH_RESOURCE]);
    expect(JSON.stringify(manifest.web_accessible_resources)).not.toContain('"auth.html"');
  });

  test('auth callback resources 的 matches MUST NOT 包含 <all_urls>（安全限制）', () => {
    const authEntry = findAuthEntry(manifest);
    expect(authEntry?.matches).not.toContain('<all_urls>');
  });

  test('auth callback resources 的 matches 應限制在正式 Worker origin 與 localhost', () => {
    const authEntry = findAuthEntry(manifest);
    expect(authEntry?.matches).toEqual([
      'https://save-to-notion-api.bulldrive.workers.dev/*',
      'http://localhost/*',
    ]);
  });

  test('auth callback resources 的 matches 不應使用 workers.dev 萬用字元', () => {
    const authEntry = findAuthEntry(manifest);
    expect(authEntry?.matches).not.toContain('https://*.workers.dev/*');
  });

  test('只有 auth callback 可公開，content bundle 由 Background 按需注入', () => {
    expect(manifest.web_accessible_resources).toHaveLength(1);
    expect(manifest.content_scripts.flatMap(entry => entry.js)).toEqual(['dist/preloader.js']);
    expect(manifest.background).toEqual({
      service_worker: 'dist/scripts/background.js',
      type: 'module',
    });
  });
});
