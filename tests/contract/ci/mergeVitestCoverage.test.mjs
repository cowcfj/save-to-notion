/** @vitest-environment node */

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
    const merged = mergeCoverageMaps([{ '/repo/scripts/background/example.js': { ...sampleFileA, path: '/repo/scripts/background/example.js' } }]);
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
