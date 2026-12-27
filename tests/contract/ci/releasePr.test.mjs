/** @vitest-environment node */

import { spawnSync } from 'node:child_process';
import { isReleasePleasePr } from '../../../tools/check-release-pr.mjs';

const repo = { full_name: 'owner/project' };
const files = [
  'CHANGELOG.md',
  'manifest.json',
  'package.json',
  'package-lock.json',
  '.release-please-manifest.json',
];
const pr = {
  user: { login: 'github-actions[bot]', type: 'Bot' },
  head: { repo, ref: 'release-please--branches--main--components--notion-smart-clipper' },
  base: { repo, ref: 'main' },
  changed_files: files.length,
};
const event = { repository: repo, pull_request: pr };

describe('Release Please PR exemption', () => {
  test.each([
    ['complete', files, true],
    ['incomplete', files.slice(1), false],
  ])('CLI reads the event from stdin and emits only the %s decision', (_, changes, expected) => {
    const result = spawnSync(process.execPath, ['tools/check-release-pr.mjs'], {
      input: JSON.stringify(event),
      encoding: 'utf8',
      env: { MODIFIED_FILES: JSON.stringify(changes) },
    });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toBe(`release-pr=${expected}\n`);
  });

  test('accepts only the complete version file set, regardless of order or event sender', () => {
    expect(
      isReleasePleasePr({ ...event, sender: { login: 'maintainer' } }, [...files].reverse())
    ).toBe(true);
    expect(isReleasePleasePr({}, files)).toBe(false);
    expect(isReleasePleasePr({ pull_request: pr }, files)).toBe(false);
  });

  test.each([
    ['human', { user: { login: 'maintainer', type: 'User' } }],
    ['other bot', { user: { login: 'dependabot[bot]', type: 'Bot' } }],
    ['missing bot type', { user: { login: pr.user.login } }],
    ['fork', { head: { ...pr.head, repo: { full_name: 'other/project' } } }],
    ['different repo', { base: { ...pr.base, repo: null } }],
    ['wrong branch', { head: { ...pr.head, ref: 'release-please--other' } }],
    ['wrong base', { base: { ...pr.base, ref: 'develop' } }],
    ['missing count', { changed_files: undefined }],
    ['incomplete listing', { changed_files: 6 }],
  ])('rejects %s', (_, changes) => {
    expect(isReleasePleasePr({ ...event, pull_request: { ...pr, ...changes } }, files)).toBe(false);
  });

  test.each([
    ['missing list', undefined],
    ['empty list', []],
    ['subset', files.slice(1)],
    ['duplicate', [...files.slice(1), 'manifest.json']],
    ['mixed change', [...files, 'scripts/background.js']],
    ['non-version file', [...files.slice(1), 'release-please-config.json']],
  ])('rejects %s even if the count matches', (_, changed) => {
    const payload = { ...event, pull_request: { ...pr, changed_files: changed?.length } };
    expect(isReleasePleasePr(payload, changed)).toBe(false);
  });
});
