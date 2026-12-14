/** @jest-environment node */
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { relative, resolve } from 'node:path';
import { createTestPlan, parseDiff, runPlan } from '../../../../tools/run-jest-related.mjs';

const suite = 'tests/unit/options/MigrationTool.test.js';
const source = 'pages/options/MigrationTool.js';
const helper = 'tests/helpers/nodeConfigLoader.cjs';
const flags = ['--config', 'jest.config.js', '--ci', '--maxWorkers=2'];
const modified = (...files) => createTestPlan(files.map(file => ({ file, deleted: false })));

describe('Native ESM 專用測試檔凍結', () => {
  const original = 'tests/native-esm/utils/old.native-esm.test.mjs';
  const next = 'tests/native-esm/utils/新 名稱.native-esm.test.mjs';
  const harness = 'tests/native-esm/utils/testHarness.mjs';

  test.each([['A'], ['C100', original], ['R095', harness], ['M', original, 'A']])(
    '拒絕使專用測試檔淨增加的 %s',
    (...fields) => {
      expect(() => parseDiff([...fields, next, ''].join('\0'))).toThrow(next);
    }
  );

  test.each([
    'tests/native-esm/utils/new.mjs',
    'tests/native-esm/utils/new.test.ts',
    'tests/native-esm/utils/new.test.mjs',
    'tests/native-esm/utils/new.spec.js',
    'tests/native-esm/utils/new.test.cjs',
    'tests/unit/utils/new.esm.test.js',
  ])('即使總數未增加也拒絕改名為 %s', file => {
    expect(() => parseDiff(['R100', original, file, ''].join('\0'))).toThrow(file);
  });

  test('專用測試移至一般 SWC suite 時直接選取新路徑', () => {
    const changes = parseDiff(['R100', original, suite, ''].join('\0'));
    expect(createTestPlan(changes).jestArguments).toEqual([...flags, '--runTestsByPath', suite]);
  });

  test.each([
    ['R100', original, next],
    ['C100', original, harness],
    ['A', next, 'D', original],
    ['M', original, 'A', harness, 'M', 'tests/native-esm/coverage-line-hits.json'],
    ['D', original],
  ])('保留合法變更的 SWC 選檔結果 %s', (...fields) => {
    const changes = parseDiff([...fields, 'M', suite, ''].join('\0'));
    expect(createTestPlan(changes).jestArguments).toEqual([...flags, '--runTestsByPath', suite]);
  });
});

describe('SWC PR test selection', () => {
  test('reads NUL-delimited paths without changing whitespace or splitting filenames', () => {
    const path = "pages/中文 a\nb\t'$.js";
    expect(
      parseDiff(
        ['M', path, 'R091', 'old', suite, 'C100', 'original', helper, 'D', 'gone', ''].join('\0')
      )
    ).toEqual([
      { file: path, deleted: false },
      { file: 'old', deleted: true },
      { file: suite, deleted: false },
      { file: helper, deleted: false },
      { file: 'gone', deleted: true },
    ]);
    expect(modified(path).jestArguments.at(-1)).toBe(path);
    expect(parseDiff('')).toEqual([]);
  });
  test.each(['M\0x', 'D\0', 'C100\0old\0', 'R100\0old\0', '?\0x\0'])(
    'rejects malformed diff %j',
    input => {
      expect(() => parseDiff(input)).toThrow();
    }
  );
  test('deduplicates mixed inputs and requires the direct test to run', () => {
    expect(modified(source, suite, source, suite, helper)).toMatchObject({
      mode: 'related',
      direct: [suite],
      related: [source, helper],
      jestArguments: [...flags, '--findRelatedTests', source, helper, suite],
    });
  });
  const boundarySuites = [
    'tests/contract/incumbent/ci/audit-page-shared-chunks.test.mjs',
    'tests/contract/incumbent/ci/rollup-output-boundaries.test.mjs',
    'tests/contract/module-surfaces/bundle-entry-import-boundary.test.js',
  ];
  test.each([
    'rollup/plugins/assertBackgroundBundleSafety.mjs',
    'rollup/pages.config.mjs',
    'rollup/shared/standaloneChunk.mjs',
  ])('runs boundary contracts for a Rollup-only change to %s', file => {
    expect(modified(file).jestArguments).toEqual([...flags, '--runTestsByPath', ...boundarySuites]);
    expect(createTestPlan([{ file, deleted: true }]).direct).toEqual(boundarySuites);
  });
  test('combines Rollup contracts, direct suites and sources once', () => {
    expect(
      modified('rollup/all.config.mjs', 'rollup/content.config.mjs', boundarySuites[1], source)
        .jestArguments
    ).toEqual([...flags, '--findRelatedTests', source, ...boundarySuites]);
  });
  test('only purely related selection permits no matches', () => {
    expect(modified(helper, source).jestArguments).toEqual([
      ...flags,
      '--findRelatedTests',
      '--passWithNoTests',
      source,
      helper,
    ]);
  });
  test('routes all incumbent formats, including shared native-default JS suites, directly', () => {
    const paths = [
      suite,
      'tests/unit/background.test.cjs',
      'tests/unit/background/extension-lifecycle.test.cjs',
      'tests/unit/a.spec.js',
      'tests/integration/a.spec.js',
      'tests/contract/a.test.js',
      'tests/unit/native-default/config/messages.test.js',
      ...['unit', 'contract', 'integration'].map(
        project => 'tests/' + project + '/incumbent/x.test.mjs'
      ),
    ];
    expect(modified(...paths).jestArguments).toEqual([
      ...flags,
      '--runTestsByPath',
      ...paths.sort(),
    ]);
  });
  test('skips deleted tests, native-only suites, E2E, manual, nested markers and docs', () => {
    const files = [
      'tests/unit/native-default/config/env.test.mjs',
      'tests/native-esm/x.native-esm.test.mjs',
      'tests/manual/a.test.js',
      'tests/e2e/helper.js',
      'pages/package.json',
      'tests/unit/package.json',
      'README.md',
    ];
    expect(modified(...files)).toMatchObject({ mode: 'skip', jestArguments: [] });
    expect(createTestPlan(parseDiff('D\0' + suite + '\0')).mode).toBe('skip');
  });
  test.each([
    'tests/setup.cjs',
    'tests/presetup.cjs',
    'tests/mocks/chrome.cjs',
    'tests/helpers/cssEscapePolyfill.cjs',
  ])('runs full SWC for %s', file => {
    expect(modified(file, suite)).toMatchObject({ mode: 'full', jestArguments: flags });
  });
  test.each([source, helper, 'tests/mocks/mock.js'])(
    'falls back on removal or rename of %s',
    file => {
      expect(createTestPlan(parseDiff(['D', file, ''].join('\0'))).mode).toBe('full');
      expect(createTestPlan(parseDiff(['R100', file, 'new.js', ''].join('\0'))).mode).toBe('full');
    }
  );
  test('bounds argv in bytes rather than characters', () => {
    expect(
      modified(...Array.from({ length: 500 }, (_, i) => 'scripts/' + i + '中'.repeat(70) + '.js'))
        .jestArguments
    ).toEqual(flags);
  });
  test.each([
    'package.json',
    'package-lock.json',
    'jest.config.js',
    'jest.config.other.js',
    'jest.native-default.config.js',
    'jest.native-esm.config.js',
    'sonar-project.properties',
    'codecov.yml',
    '.github/workflows/ci.yml',
    '.github/workflows/coverage-gate.yml',
    'tools/run-jest-related.mjs',
  ])('runs five policy contracts for %s', file => {
    const expected = [
      'tests/contract/ci/jestTransformerContract.test.js',
      'tests/unit/config/coverageExclusionsContract.test.js',
      ...['ciPolicyContract', 'nodeRuntimeMigrationContract', 'run-jest-related'].map(
        name => 'tests/contract/incumbent/ci/' + name + '.test.mjs'
      ),
    ].sort();
    expect(modified(file, expected[0]).jestArguments).toEqual([
      ...flags,
      '--runTestsByPath',
      ...expected,
    ]);
  });
});

describe('Jest execution', () => {
  const plan = modified(source, suite);
  const git =
    process.platform === 'win32' ? String.raw`C:\Program Files\Git\cmd\git.exe` : '/usr/bin/git';
  const stubReport = (...files) =>
    jest.fn(() => ({
      status: 0,
      stdout: JSON.stringify({ testResults: files.map(file => ({ name: resolve(file) })) }),
    }));

  test('a mixed plan invokes one local Jest process without a shell or coverage', () => {
    const spawn = stubReport(suite);
    expect(runPlan(modified('README.md'), spawn)).toBe(0);
    expect(runPlan(plan, spawn)).toBe(0);
    expect(spawn).toHaveBeenCalledTimes(1);
    expect(spawn).toHaveBeenCalledWith(
      process.execPath,
      [
        expect.stringMatching(/jest\/bin\/jest\.js$/u),
        ...flags,
        '--findRelatedTests',
        source,
        suite,
        '--json',
      ],
      expect.objectContaining({ stdio: ['inherit', 'pipe', 'inherit'], shell: false })
    );
  });
  test('rejects partial and duplicate suites even on successful exit', () => {
    const another = 'tests/unit/background.test.cjs';
    expect(() => runPlan(modified(source, suite, another), stubReport(suite))).toThrow(
      'Missing direct'
    );
    expect(() => runPlan(plan, stubReport(suite, suite))).toThrow('Duplicate Jest');
    expect(() => runPlan(plan, () => ({ status: 0 }))).toThrow();
  });
  test('rejects a truncated report on success but preserves a failing Jest exit code', () => {
    const stdout = '{"testResults":[';
    expect(() => runPlan(plan, () => ({ status: 0, stdout }))).toThrow(SyntaxError);
    expect(runPlan(plan, () => ({ status: 7, stdout }))).toBe(7);
  });
  test('reports process failures', () => {
    expect(runPlan(plan, () => ({ status: 7 }))).toBe(7);
    expect(() => runPlan(plan, () => ({ status: null, signal: 'SIGTERM' }))).toThrow('SIGTERM');
    expect(() => runPlan(plan, () => ({ error: new Error('spawn failed') }))).toThrow(
      'spawn failed'
    );
  });
  test('rejects unsafe or missing base before calling git', () => {
    for (const args of [[], ['--base=--help'], ['--base=HEAD'], ['--base=abcdef0 --stat']]) {
      expect(() =>
        execFileSync(process.execPath, ['tools/run-jest-related.mjs', ...args], { stdio: 'pipe' })
      ).toThrow('Expected --base');
    }
  });
  function dryRun(base) {
    return execFileSync(
      process.execPath,
      ['tools/run-jest-related.mjs', `--base=${base}`, '--dry-run'],
      { encoding: 'utf8', env: { ...process.env, PATH: '' }, stdio: 'pipe' }
    );
  }
  test('compares full and abbreviated commit IDs to HEAD without Git on PATH', () => {
    const head = execFileSync(git, ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    for (const base of [head, head.slice(0, 12).toUpperCase()]) {
      expect(JSON.parse(dryRun(base))).toMatchObject({ mode: 'skip', files: [] });
    }
  });
  test('rejects a tree ID even when it has the same files as HEAD', () => {
    const tree = execFileSync(git, ['rev-parse', 'HEAD^{tree}'], { encoding: 'utf8' }).trim();
    expect(() => dryRun(tree)).toThrow('Expected --base');
  });
  test('routing matches unit and integration discovery without overlap', () => {
    const bin = createRequire(import.meta.url).resolve('jest/bin/jest');
    const discovered = ['unit', 'integration'].flatMap(project => {
      const list = execFileSync(
        process.execPath,
        [
          bin,
          '--config',
          'jest.config.js',
          '--selectProjects',
          project,
          '--listTests',
          '--json',
          '--runInBand',
        ],
        { encoding: 'utf8', stdio: 'pipe' }
      );
      const files = JSON.parse(list);
      expect(files.length).toBeGreaterThan(0);
      return files.map(file => relative(process.cwd(), file));
    });
    const candidates = readdirSync('tests', { recursive: true }).map(file => ({
      file: 'tests/' + file,
    }));
    expect(createTestPlan(candidates).direct).toEqual(discovered.sort());
  });
  test('hidden test names follow Jest glob semantics', () => {
    const dotSuite = 'tests/unit/.edge.test.js';
    expect(modified(dotSuite).direct).toEqual([dotSuite]);
  });
  test('uses Node 20-compatible filesystem and path APIs', () => {
    const source = readFileSync('tools/run-jest-related.mjs', 'utf8');
    expect(source).not.toContain('mkdtempDisposableSync');
    expect(source).not.toContain('matchesGlob');
  });
});

test.each([
  'tests/unit/background/handlers/saveHandlers.shared.js',
  'tests/unit/highlighter/helpers/highlighterIndexMocks.cjs',
  'tests/unit/options/optionsTestHarness.js',
  'tests/integration/shared.mjs',
  'tests/contract/incumbent/ci/fixture.js',
])('tracks colocated test dependencies and falls back on removal of %s', file => {
  expect(modified(file).related).toEqual([file]);
  expect(createTestPlan([{ file, deleted: true }]).mode).toBe('full');
});
