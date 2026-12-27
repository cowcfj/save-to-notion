/** @vitest-environment node */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const { safeLoad } = createRequire(import.meta.url)('js-yaml');
const release = safeLoad(fs.readFileSync('.github/workflows/release-please.yml', 'utf8'));
const sha = 'a'.repeat(40);
const tag = 'v2.84.0';
const file = 'releases/notion-smart-clipper-v2.84.0.zip';
const runs = ['ci.yml', 'coverage-gate.yml'].map((name, index) => ({
  id: index + 1,
  path: `.github/workflows/${name}`,
  head_sha: sha,
  event: 'push',
  head_branch: 'main',
  run_number: 10,
  run_attempt: 2,
  status: 'completed',
  conclusion: 'success',
}));

test('release creation requires a successful preflight, even before asset packaging', () => {
  expect(release.jobs['release-please'].needs).toBe('release-preflight');
  expect(release.jobs['release-preflight']['continue-on-error']).toBeUndefined();
});

test('release commands use fixed executables and a restricted child PATH', () => {
  const source = fs.readFileSync('tools/check-release-readiness.mjs', 'utf8');
  expect(source).not.toMatch(/execFileSync\(\s*['"](?:gh|unzip|git)['"]/u);
  for (const name of ['git', 'gh', 'unzip']) {
    expect(source).toContain(`'/usr/bin/${name}'`);
  }
  expect(source).toContain("PATH: '/usr/bin:/bin:/usr/sbin:/sbin'");
});

test('rechecks main after the release job has been queued', () => {
  const steps = release.jobs['release-please'].steps;
  const releaseIndex = steps.findIndex(step => step.id === 'release');
  expect(releaseIndex).toBeGreaterThan(0);
  const guard = steps[releaseIndex - 1];
  expect(guard.run).toContain('branches/main');
  expect(guard.run).toContain('"$GITHUB_SHA"');
  expect(guard['continue-on-error']).toBeUndefined();
});

describe('same-revision release policy', () => {
  let policy;
  beforeAll(async () => {
    policy = await import('../../../tools/check-release-readiness.mjs');
  });

  test.each([
    ['both push runs', runs, 'ready'],
    ['missing', [runs[0]], 'wait'],
    ['other SHA', [runs[0], { ...runs[1], head_sha: 'b'.repeat(40) }], 'wait'],
    ['other branch', [runs[0], { ...runs[1], head_branch: 'develop' }], 'wait'],
    ['PR', [runs[0], { ...runs[1], event: 'pull_request' }], 'wait'],
    ['manual', [runs[0], { ...runs[1], event: 'workflow_dispatch' }], 'wait'],
    ['newer failure', [{ ...runs[0], run_number: 11, conclusion: 'failure' }, ...runs], 'failed'],
    ['cancelled', [runs[0], { ...runs[1], conclusion: 'cancelled' }], 'failed'],
  ])('%s', (_name, input, expected) => {
    expect(policy.evaluateRuns(input, sha)).toBe(expected);
  });

  test('requires every job in the same workflow attempt and rejects timeouts', async () => {
    let fullGate = 'skipped';
    const api = route => {
      if (route.includes('ci.yml/runs?')) return { workflow_runs: [runs[0]] };
      if (route.includes('coverage-gate.yml/runs?')) return { workflow_runs: [runs[1]] };
      if (route.endsWith('/1/attempts/2/jobs'))
        return { jobs: [{ name: 'Test & Build', conclusion: 'success' }] };
      if (route.endsWith('/2/attempts/2/jobs'))
        return {
          jobs: [
            { name: 'Coverage Gate Classifier', conclusion: 'success' },
            { name: 'Vitest Full Coverage', conclusion: fullGate },
          ],
        };
      throw new Error(`Unexpected route ${route}`);
    };
    await expect(policy.checkGates(sha, api, 1)).rejects.toThrow(/Vitest Full Coverage/u);
    fullGate = 'success';
    await expect(policy.checkGates(sha, api, 1)).resolves.toBeUndefined();
    await expect(policy.checkGates(sha, () => ({ workflow_runs: [] }), 1)).rejects.toThrow(
      /timeout/iu
    );
  });

  test('rejects a stale main, and checks pending merged release PRs on their own SHA', async () => {
    const previous = 'c'.repeat(40);
    const api = route => {
      if (route.startsWith('issues?'))
        return [{ number: 934, pull_request: { merged_at: '2026-12-23' } }];
      if (route === 'pulls/934') return { base: { ref: 'main' }, merge_commit_sha: previous };
      if (route === 'branches/main') return { commit: { sha: previous } };
      throw new Error(route);
    };
    const checked = [];
    await expect(policy.preflight(sha, api, id => checked.push(id))).rejects.toThrow(/main/u);
    expect(checked.sort()).toEqual([sha, previous]);
  });

  test('tag must correspond to an existing release on main without the target asset', () => {
    const data = {
      [`releases/tags/${tag}`]: { tag_name: tag, assets: [], draft: false, prerelease: false },
      [`commits?sha=refs%2Ftags%2F${tag}&per_page=1`]: [{ sha }],
      [`compare/${sha}...main`]: { merge_base_commit: { sha } },
    };
    const api = route => data[route];
    expect(policy.resolveSource(tag, '', api)).toBe(sha);
    expect(() => policy.resolveSource('main', '', api)).toThrow(/tag/iu);
    expect(() => policy.resolveSource(tag, 'b'.repeat(40), api)).toThrow(/SHA/u);
    data[`releases/tags/${tag}`].assets.push({ name: path.basename(file) });
    expect(() => policy.resolveSource(tag, sha, api)).toThrow(/exists/u);
  });

  test('checks the packaged manifest and the exact ZIP measured, not the first ZIP', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'release-zip-'));
    try {
      fs.mkdirSync(path.join(root, 'releases'));
      fs.mkdirSync(path.join(root, '.tmp'));
      const write = (name, data) => fs.writeFileSync(path.join(root, name), JSON.stringify(data));
      write('package.json', { version: '2.84.0' });
      write('.release-please-manifest.json', { '.': '2.84.0' });
      write('manifest.json', { version: '2.84.0' });
      write('releases/aaa.zip', {});
      execFileSync('zip', ['-q', file, 'manifest.json'], { cwd: root });
      const report = target =>
        write('.tmp/release-size-report.json', {
          failed: false,
          checks: [
            {
              key: 'release_zip',
              status: 'pass',
              currentMeta: { zipPath: path.join(root, target) },
            },
          ],
        });
      report(file);
      expect(() => policy.verifyPackage(tag, file, root)).not.toThrow();
      const metadata = path.join(root, 'package.json');
      const alias = path.join(root, 'alias.json');
      fs.renameSync(metadata, alias);
      fs.symlinkSync(alias, metadata);
      expect(() => policy.verifyPackage(tag, file, root)).toThrow(/release file/iu);
      fs.unlinkSync(metadata);
      fs.renameSync(alias, metadata);
      report('releases/aaa.zip');
      expect(() => policy.verifyPackage(tag, file, root)).toThrow(/size/iu);
      report(file);
      write('manifest.json', { version: '2.83.1' });
      execFileSync('zip', ['-q', file, 'manifest.json'], { cwd: root });
      write('manifest.json', { version: '2.84.0' });
      expect(() => policy.verifyPackage(tag, file, root)).toThrow(/version/iu);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
