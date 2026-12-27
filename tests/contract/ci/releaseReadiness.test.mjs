/** @vitest-environment node */
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, renameSync, symlinkSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createCiFixture } from './ciFixture.mjs';

const { safeLoad } = createRequire(import.meta.url)('js-yaml');
const release = safeLoad(readFileSync('.github/workflows/release-please.yml', 'utf8'));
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
  const source = readFileSync('tools/check-release-readiness.mjs', 'utf8');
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

  describe('draft publication', () => {
    const digest = `sha256:${'a'.repeat(64)}`;
    const candidate = { id: '42', sha, tag, digest };
    const asset = { name: path.basename(file), state: 'uploaded', digest };
    const draft = {
      id: 42,
      tag_name: tag,
      target_commitish: sha,
      author: { login: 'github-actions[bot]' },
      draft: true,
      prerelease: false,
      assets: [asset],
    };

    function scenario(overrides = {}, refs = []) {
      const writes = [];
      const request = (route, ...args) => {
        if (route === 'releases/42') {
          if (!args.length) return { ...draft, ...overrides };
          writes.push([route, ...args]);
          return { ...draft, draft: false };
        }
        if (route === `git/matching-refs/tags/${tag}`) return refs;
        if (route === `compare/${sha}...main`) return { merge_base_commit: { sha } };
        if (route === `commits?sha=refs%2Ftags%2F${tag}&per_page=1`) return [{ sha }];
        throw new Error(route);
      };
      return { request, writes };
    }

    test('source accepts only the exact empty draft, not a published release or already uploaded ZIP', () => {
      const { request } = scenario({ assets: [] });
      expect(policy.resolveDraft(candidate, request)).toBe(sha);
      expect(() => policy.resolveDraft(candidate, scenario().request)).toThrow(/asset/iu);
      expect(() => policy.resolveDraft({ ...candidate, id: '' }, request)).toThrow(/ID/u);
      expect(() => policy.resolveDraft({ ...candidate, sha: '' }, request)).toThrow(/SHA/u);
    });

    test('checks the candidate commit and promotes only that ID, tag and SHA', async () => {
      const { request, writes } = scenario();
      const check = vi.fn();
      await policy.publishDraft(candidate, request, check);
      expect(check).toHaveBeenCalledWith(sha, request);
      expect(writes).toEqual([
        [
          'releases/42',
          '--method',
          'PATCH',
          '-F',
          'draft=false',
          '-f',
          `tag_name=${tag}`,
          '-f',
          `target_commitish=${sha}`,
        ],
      ]);
    });

    test.each([
      ['different draft', { id: 43 }],
      ['different version', { tag_name: 'v2.84.1' }],
      ['different commit after preflight', { target_commitish: 'c'.repeat(40) }],
      ['wrong author', { author: { login: 'other' } }],
      ['already published', { draft: false }],
      ['prerelease', { prerelease: true }],
      ['no asset', { assets: [] }],
      ['unexpected asset', { assets: [asset, asset] }],
      ['wrong ZIP', { assets: [{ ...asset, name: 'another.zip' }] }],
      ['unfinished upload', { assets: [{ ...asset, state: 'open' }] }],
      ['digest mismatch', { assets: [{ ...asset, digest: null }] }],
      ['existing tag', {}, [{ ref: `refs/tags/${tag}` }]],
    ])('never publishes on %s', async (_, changes, refs) => {
      const { request, writes } = scenario(changes, refs);
      await expect(policy.publishDraft(candidate, request, vi.fn())).rejects.toThrow(
        /draft|asset|tag/iu
      );
      expect(writes).toEqual([]);
    });

    test('a failed rerun or missing digest blocks promotion', async () => {
      const { request, writes } = scenario();
      const failed = vi.fn().mockRejectedValue(new Error('failed gate'));
      await expect(policy.publishDraft(candidate, request, failed)).rejects.toThrow('failed gate');
      await expect(
        policy.publishDraft({ ...candidate, digest: '' }, request, vi.fn())
      ).rejects.toThrow(/digest/iu);
      expect(writes).toEqual([]);
    });

    test.each([
      ['workflow_dispatch', 'refs/heads/main'],
      ['push', 'refs/heads/develop'],
    ])('rejects publish from %s on %s before calling GitHub', (event, ref) => {
      const result = spawnSync(process.execPath, ['tools/check-release-readiness.mjs', 'publish'], {
        env: { GITHUB_EVENT_NAME: event, GITHUB_REF: ref },
        encoding: 'utf8',
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('Only a main push can publish');
    });

    test('rejects a non-main draft before publishing', async () => {
      const { request, writes } = scenario();
      const diverged = (route, ...args) =>
        route.startsWith('compare/')
          ? { merge_base_commit: { sha: 'b'.repeat(40) } }
          : request(route, ...args);
      await expect(policy.publishDraft(candidate, diverged, vi.fn())).rejects.toThrow(
        /not on main/u
      );
      expect(writes).toEqual([]);
    });

    test('reports unexpected tag resolution after PATCH without retrying the write', async () => {
      const { request, writes } = scenario();
      const moved = (route, ...args) =>
        route.startsWith('commits?') ? [{ sha: 'c'.repeat(40) }] : request(route, ...args);
      await expect(policy.publishDraft(candidate, moved, vi.fn())).rejects.toThrow(
        /inspect before retrying/u
      );
      expect(writes).toHaveLength(1);
    });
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
    const fixture = createCiFixture();
    const { root, writeJson: write } = fixture;
    try {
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
              currentMeta: { zipPath: fixture.path(target) },
            },
          ],
        });
      report(file);
      expect(() => policy.verifyPackage(tag, file, root)).not.toThrow();
      const metadata = fixture.path('package.json');
      const alias = fixture.path('alias.json');
      renameSync(metadata, alias);
      symlinkSync(alias, metadata);
      expect(() => policy.verifyPackage(tag, file, root)).toThrow(/release file/iu);
      unlinkSync(metadata);
      renameSync(alias, metadata);
      report('releases/aaa.zip');
      expect(() => policy.verifyPackage(tag, file, root)).toThrow(/size/iu);
      report(file);
      write('manifest.json', { version: '2.83.1' });
      execFileSync('zip', ['-q', file, 'manifest.json'], { cwd: root });
      write('manifest.json', { version: '2.84.0' });
      expect(() => policy.verifyPackage(tag, file, root)).toThrow(/version/iu);
    } finally {
      fixture.dispose();
    }
  });
});
