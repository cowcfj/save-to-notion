/** @jest-environment node */
import { createTestPlan, parseDiff } from '../../../../tools/run-jest-related.mjs';

const suite = 'tests/unit/options/MigrationTool.test.js';
const source = 'pages/options/MigrationTool.js';
const helper = 'tests/helpers/nodeConfigLoader.cjs';
const flags = ['--config', 'jest.config.js', '--ci', '--maxWorkers=2'];
const modified = (...files) => createTestPlan(files.map(file => ({ file, deleted: false })));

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
