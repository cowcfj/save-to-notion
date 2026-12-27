/** @vitest-environment node */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { createCiFixture } from './ciFixture.mjs';
import {
  assertPathInsideRoot,
  checkThresholds,
  formatLcov,
  mergeCoverageMaps,
  summarizeCoverage,
} from '../../../tools/merge-vitest-coverage.mjs';

describe('merge-vitest-coverage', () => {
  const sampleFileA = {
    path: '/repo/scripts/example.js',
    statementMap: {
      0: { start: { line: 1, column: 0 }, end: { line: 1, column: 10 } },
      1: { start: { line: 2, column: 0 }, end: { line: 2, column: 10 } },
    },
    fnMap: {
      0: { name: 'foo', decl: { start: { line: 1, column: 0 } } },
    },
    branchMap: {
      0: { loc: { start: { line: 2, column: 0 } } },
    },
    s: { 0: 1, 1: 0 },
    f: { 0: 1 },
    b: { 0: [1, 0] },
  };

  const sampleFileB = {
    ...structuredClone(sampleFileA),
    s: { 0: 0, 1: 2 },
    f: { 0: 2 },
    b: { 0: [0, 3] },
  };

  describe('CLI shard integrity', () => {
    let fixture;
    const report = Object.fromEntries(
      ['background', 'sync', 'content'].map(group => {
        const file = `scripts/${group}/example.js`;
        return [file, { ...sampleFileA, path: file, s: { 0: 1, 1: 1 }, b: { 0: [1, 1] } }];
      })
    );

    beforeEach(() => {
      fixture = createCiFixture();
    });
    afterEach(() => fixture?.dispose());

    test('fixture files must stay under their own temporary root', () => {
      expect(() => fixture.path('../outside.json')).toThrow(/fixture path/iu);
      expect(() => fixture.path('/absolute.json')).toThrow(/fixture path/iu);
      expect(fixture.path('old/shard-1')).toBe(path.join(fixture.root, 'old/shard-1'));
    });

    function merge(shards) {
      const { root } = fixture;
      for (const [name, data] of Object.entries(shards)) {
        fixture.writeJson(`${name}/coverage-final.json`, data);
      }
      return spawnSync(
        process.execPath,
        ['tools/merge-vitest-coverage.mjs', '--input-dir', root, '--output-dir', `${root}/out`],
        { encoding: 'utf8' }
      );
    }

    test.each(['shard-', 'vitest-coverage-shard-'])('accepts complete %s reports', prefix => {
      const result = merge({ [`${prefix}0`]: report, [`${prefix}1`]: report });
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
      expect(readFileSync(fixture.path('out/lcov.info'), 'utf8')).toContain('DA:1,2');
    });

    const pair = { 'shard-0': report, 'shard-1': report };
    test('only reads literal shard filenames, never paths from directory entries', () => {
      const source = readFileSync('tools/merge-vitest-coverage.mjs', 'utf8');
      expect(source).not.toMatch(/fs\.readFileSync\(\s*[^\s'"]/u);
    });

    test('a symlink cannot substitute for the second shard directory', () => {
      symlinkSync('shard-0', fixture.path('shard-1'), 'dir');
      const result = merge({ 'shard-0': report });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('Expected exactly two coverage shards');
      expect(existsSync(fixture.path('out/lcov.info'))).toBe(false);
    });

    const partial = { 'scripts/background/example.js': report['scripts/background/example.js'] };
    test.each([
      ['missing', { 'shard-0': report }],
      ['wrong index', { 'shard-0': report, 'shard-2': report }],
      ['duplicate index', { 'shard-0': report, 'vitest-coverage-shard-0': report }],
      ['mixed layout', { 'shard-0': report, 'vitest-coverage-shard-1': report }],
      ['extra', { ...pair, 'old/shard-1': report }],
      ['empty', { ...pair, 'shard-1': {} }],
      ['invalid', { ...pair, 'shard-1': { 'example.js': {} } }],
      ['missing core directories', { 'shard-0': partial, 'shard-1': partial }],
    ])('rejects %s before writing coverage', (_case, shards) => {
      const result = merge(shards);
      expect(result.status).toBe(1);
      expect(result.stderr).toMatch(/shard|no matching files/iu);
      expect(existsSync(fixture.path('out/lcov.info'))).toBe(false);
    });
  });

  test('merges statement, function, and branch hit counts across shards', () => {
    const merged = mergeCoverageMaps([
      { '/repo/scripts/example.js': sampleFileA },
      { '/repo/scripts/example.js': sampleFileB },
    ]);

    expect(merged['/repo/scripts/example.js'].s).toEqual({ 0: 1, 1: 2 });
    expect(merged['/repo/scripts/example.js'].f).toEqual({ 0: 3 });
    expect(merged['/repo/scripts/example.js'].b).toEqual({ 0: [1, 3] });

    const summary = summarizeCoverage(merged);
    expect(summary.statements.pct).toBe(100);
    expect(summary.functions.pct).toBe(100);
    expect(summary.branches.pct).toBe(100);
    expect(summary.lines.pct).toBe(100);
  });

  test('formats valid LCOV records with relative paths', () => {
    const merged = mergeCoverageMaps([{ '/repo/scripts/example.js': sampleFileA }]);
    const lcov = formatLcov(merged, '/repo');

    expect(lcov).toContain('SF:scripts/example.js');
    expect(lcov).toContain('FN:1,foo');
    expect(lcov).toContain('FNDA:1,foo');
    expect(lcov).toContain('DA:1,1');
    expect(lcov).toContain('DA:2,0');
    expect(lcov).toContain('LF:2');
    expect(lcov).toContain('LH:1');
    expect(lcov).toContain('BRDA:2,0,0,1');
    expect(lcov).toContain('BRDA:2,0,1,-');
    expect(lcov).toContain('end_of_record');
  });

  test('reports global and per-glob threshold failures when metrics are below target', () => {
    const merged = mergeCoverageMaps([
      {
        '/repo/scripts/background/example.js': {
          ...sampleFileA,
          path: '/repo/scripts/background/example.js',
        },
      },
    ]);
    const summary = summarizeCoverage(merged);
    const failures = checkThresholds(
      summary,
      {
        lines: 80,
        statements: 80,
        functions: 80,
        branches: 70,
        'scripts/background/**/*.js': {
          lines: 85,
          statements: 85,
          functions: 85,
          branches: 75,
        },
      },
      merged,
      '/repo'
    );

    expect(failures.join('\n')).toContain('global lines:');
    expect(failures.join('\n')).toContain('scripts/background/**/*.js lines:');
    expect(failures.join('\n')).toContain('scripts/background/**/*.js branches:');
  });

  test('rejects paths escaping project root', () => {
    expect(() => assertPathInsideRoot('../outside', '/repo')).toThrow(/escapes project root/);
    expect(assertPathInsideRoot('.tmp/coverage-shards', '/repo')).toBe(
      '/repo/.tmp/coverage-shards'
    );
  });
});
