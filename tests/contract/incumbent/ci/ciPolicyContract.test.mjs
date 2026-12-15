import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import nodeConfigLoader from '../../../helpers/nodeConfigLoader.cjs';

const contractFilePath = fileURLToPath(import.meta.url);
const contractDir = path.dirname(contractFilePath);
const require = createRequire(import.meta.url);
const { loadConfig } = nodeConfigLoader;
const rootDir = path.resolve(contractDir, '../../../..');
const activeWorkflowDir = path.join(rootDir, '.github/workflows');
const activeSonarWorkflow = path.join(activeWorkflowDir, 'sonarcloud.yml');
// Keep these retired script names computed so global scans do not flag this contract test itself.
const retiredIncumbentCoverageScript = 'test:coverage:' + 'incumbent';
const retiredIncumbentCiScript = 'test:ci:' + 'incumbent';
const retiredThresholdSimulationScript = ['test:coverage:native-esm', 'threshold-simulation'].join(
  ':'
);
const releasePleaseNode24ActionRef =
  'googleapis/release-please-action@45996ed1f6d02564a971a2fa1b5860e934307cf7';

function readWorkflow(relativePath) {
  return fs.readFileSync(path.join(activeWorkflowDir, relativePath), 'utf8');
}

function readRootText(relativePath) {
  return fs.readFileSync(path.join(rootDir, relativePath), 'utf8');
}

function readRootJson(relativePath) {
  return JSON.parse(readRootText(relativePath));
}

async function importRootConfig(relativePath) {
  const importedConfig = await import(pathToFileURL(path.join(rootDir, relativePath)).href);
  return importedConfig.default ?? importedConfig;
}

function listActiveWorkflowFiles() {
  return fs
    .readdirSync(activeWorkflowDir)
    .filter(fileName => fs.statSync(path.join(activeWorkflowDir, fileName)).isFile());
}

function getRootReleasePackageConfig() {
  const releasePleaseConfig = readRootJson('release-please-config.json');
  return releasePleaseConfig.packages['.'];
}

function getWorkflowStepBlock(workflowSource, stepName) {
  const stepStart = workflowSource.indexOf(`- name: ${stepName}`);
  if (stepStart === -1) {
    return '';
  }

  const nextStepStart = workflowSource.indexOf('\n      - name:', stepStart + 1);
  return workflowSource.slice(
    stepStart,
    nextStepStart === -1 ? workflowSource.length : nextStepStart
  );
}

function countTrimmedLines(source, expectedLine) {
  return source.split('\n').filter(line => line.trim() === expectedLine).length;
}

describe('CI policy contract', () => {
  test('SonarCloud GitHub Action stays out of the active workflow directory', () => {
    expect(fs.existsSync(activeSonarWorkflow)).toBe(false);

    const activeSonarArchives = listActiveWorkflowFiles().filter(fileName =>
      fileName.toLowerCase().startsWith('sonarcloud')
    );

    expect(activeSonarArchives).toEqual([]);
  });

  test('active workflows do not treat the archived SonarCloud workflow as a CI trigger', () => {
    const activeWorkflowSources = ['ci.yml', 'coverage-gate.yml']
      .map(relativePath => readWorkflow(relativePath))
      .join('\n');

    expect(activeWorkflowSources).not.toContain('.github/workflows/sonarcloud.yml');
    expect(activeWorkflowSources).not.toContain('SonarCloud Scan');
  });

  test('release-please keeps test commits hidden from release notes', () => {
    const rootPackageConfig = getRootReleasePackageConfig();
    const testSection = rootPackageConfig['changelog-sections'].find(
      section => section.type === 'test'
    );

    expect(rootPackageConfig['exclude-paths']).toContain('tests/');
    expect(testSection).toEqual(
      expect.objectContaining({
        type: 'test',
        hidden: true,
      })
    );
  });

  test('release-please excludes non-runtime repository surfaces from version decisions', () => {
    const rootPackageConfig = getRootReleasePackageConfig();

    expect(rootPackageConfig['exclude-paths']).toEqual(
      expect.arrayContaining([
        '.coderabbit/',
        '.github/',
        'docs/',
        'examples/',
        'tests/',
        'tools/',
        'rollup/',
        'eslint.config.mjs',
        'jest.config.js',
        'jest.native-esm.config.js',
        'knip.json',
        'playwright.config.js',
        'sonar-project.properties',
        'codecov.yml',
        'package-lock.json',
        'release-please-config.json',
      ])
    );
  });

  test('release-please keeps runtime extension surfaces eligible for version decisions', () => {
    const rootPackageConfig = getRootReleasePackageConfig();
    const runtimeExtensionSurfaces = [
      'scripts/',
      'pages/',
      'styles/',
      'icons/',
      'manifest.json',
      'package.json',
    ];

    runtimeExtensionSurfaces.forEach(runtimePath => {
      expect(rootPackageConfig['exclude-paths']).not.toContain(runtimePath);
    });
  });

  test('release-please uses the Node 24 native action without runner-level forcing', () => {
    const workflowSource = readWorkflow('release-please.yml');

    expect(workflowSource).toContain(`uses: ${releasePleaseNode24ActionRef}`);
    expect(workflowSource).not.toContain('FORCE_JAVASCRIPT_ACTIONS_TO_NODE24');
    expect(workflowSource).not.toContain('googleapis/release-please-action@5c625bfb');
  });

  test('active coverage scripts do not expose retired incumbent coverage lanes', () => {
    const scripts = readRootJson('package.json').scripts;

    expect(scripts['test:coverage']).toBe('npm run test:coverage:native-esm:assert');
    expect(scripts['test:ci']).toBe('npm run test:coverage:native-esm:assert');
    expect(scripts).not.toHaveProperty(retiredIncumbentCoverageScript);
    expect(scripts).not.toHaveProperty(retiredIncumbentCiScript);
    expect(scripts).not.toHaveProperty(retiredThresholdSimulationScript);
  });

  test('native ESM coverage allowlist points to existing test files', async () => {
    const { testMatch } = await importRootConfig('jest.native-esm.config.js');
    expect(testMatch.length).toBeGreaterThan(0);

    // Compare exact paths so allowlist entries never drive filesystem access.
    const testFiles = new Set();
    for (const file of fs.readdirSync(path.join(rootDir, 'tests'), {
      recursive: true,
      withFileTypes: true,
    })) {
      if (!file.isFile()) continue;
      const relative = path.relative(rootDir, path.join(file.parentPath, file.name));
      testFiles.add(`<rootDir>/${relative.split(path.sep).join('/')}`);
    }
    const invalidPaths = testMatch.filter(entry => !testFiles.has(entry));
    expect(invalidPaths).toEqual([]);
  });

  test('native ESM coverage owns official local thresholds and emits LCOV in the official V8 directory', async () => {
    const scripts = readRootJson('package.json').scripts;
    const nativeConfig = await importRootConfig('jest.native-esm.config.js');

    expect(scripts['test:coverage:native-esm']).toMatch(/(?:^| )--ci(?: |$)/);
    expect(scripts['test:coverage:native-esm']).not.toMatch(/(?:^| )--runInBand(?: |$)/);
    expect(nativeConfig.maxWorkers).toBe(4);
    expect(nativeConfig.coverageDirectory).toBe('<rootDir>/coverage/native-esm');
    expect(nativeConfig.coverageReporters).toEqual(
      expect.arrayContaining(['json', 'text', 'lcov'])
    );
    expect(nativeConfig.coverageThreshold.global).toEqual({
      branches: 70,
      functions: 80,
      lines: 80,
      statements: 80,
    });
  });

  test('incumbent Jest config remains a non-coverage default runner config', async () => {
    const incumbentConfig = await loadConfig(path.join(rootDir, 'jest.config.js'));

    expect(incumbentConfig.coverageThreshold.global).toEqual({
      branches: 0,
      functions: 0,
      lines: 0,
      statements: 0,
    });
  });

  test('Jest open-handle troubleshooting guidance avoids retired incumbent coverage scripts', () => {
    const scripts = readRootJson('package.json').scripts;
    const incumbentJestConfig = readRootText('jest.config.js');

    expect(scripts).not.toHaveProperty('test:ci:diagnostic');
    expect(scripts).not.toHaveProperty(retiredIncumbentCiScript);
    expect(incumbentJestConfig).not.toContain('test:ci:diagnostic');
    expect(incumbentJestConfig).not.toContain(retiredIncumbentCiScript);
    expect(incumbentJestConfig).toContain('npm test -- --detectOpenHandles');
  });

  test('native ESM parity flag is retired after single-upload cutover', () => {
    const codecovConfig = readRootText('codecov.yml');

    expect(codecovConfig).not.toContain('  native-esm-parity:');
    expect(codecovConfig).not.toContain('carryforward: false # Phase 3 diagnostic flag');
  });

  test('Coverage Gate runs the official V8 coverage route once and uploads only native LCOV', () => {
    const workflowSource = readWorkflow('coverage-gate.yml');
    const validationStep = getWorkflowStepBlock(workflowSource, '驗證覆蓋率檔案');
    const officialUploadStep = getWorkflowStepBlock(workflowSource, '上傳覆蓋率到 Codecov');

    expect(workflowSource).toContain('name: Coverage Gate');
    expect(workflowSource).toContain('run-name: Coverage Gate @');
    expect(workflowSource).toContain('name: Coverage Gate Classifier');
    expect(workflowSource).toContain('name: Jest Full Coverage');
    expect(workflowSource).toContain('name: 執行 V8 覆蓋率閘門');
    expect(countTrimmedLines(workflowSource, 'run: npm run test:ci')).toBe(1);
    expect(workflowSource).not.toContain('npm run test:coverage:native-esm:assert');
    expect(workflowSource).not.toContain('npm run test:coverage:native-esm:scope-parity');
    expect(workflowSource).not.toContain('coverage/native-esm/line-hit-summary.md');
    expect(workflowSource).not.toContain('coverage/native-esm/scope-parity-summary.md');
    expect(workflowSource).not.toContain('native-esm-diagnostic-${{ github.sha }}');
    expect(workflowSource).not.toContain('coverage/jest/lcov.info');
    expect(workflowSource).toContain('path: .tmp/jest-cache-native-esm');
    expect(workflowSource).not.toContain('path: .jest-cache');

    expect(validationStep).toContain('EXPECTED_CODECOV_LCOV_FILE="coverage/native-esm/lcov.info"');
    expect(validationStep).toContain('LCOV_FILE="coverage/native-esm/lcov.info"');

    expect(officialUploadStep).toContain('files: ${{ steps.validate-coverage.outputs.file }}');
    expect(officialUploadStep).toContain('flags: unit');
    expect(officialUploadStep).toContain('disable_search: true');
    expect(officialUploadStep).toContain('use_oidc: true');
    expect(officialUploadStep).not.toContain('native-esm-parity');
    expect(workflowSource).not.toContain('- name: Validate native ESM coverage');
    expect(workflowSource).not.toContain(
      '- name: Upload native ESM coverage to Codecov parity flag'
    );
    expect(workflowSource).not.toMatch(/codecov\/codecov-action@[\s\S]*flags:\s+native-esm-parity/);
  });

  test('Coverage Gate classifier treats native Jest ESM config as coverage-relevant', () => {
    const workflowSource = readWorkflow('coverage-gate.yml');
    const classifierStep = getWorkflowStepBlock(workflowSource, '偵測覆蓋率相關變更');

    expect(classifierStep).toContain("- 'jest.native-esm.config.js'");
  });

  describe('SWC correctness routing', () => {
    const { safeLoad } = require('js-yaml');
    const { steps } = safeLoad(readWorkflow('ci.yml')).jobs.test;
    const triggers =
      "steps.changes.outputs.test-changed == 'true' || steps.changes.outputs.ci-changed == 'true'";

    test('source, tests, runner and policy inputs all activate the test job', () => {
      const filters = safeLoad(steps.find(step => step.id === 'changes').with.filters);
      expect(filters['test-changed']).toEqual(
        expect.arrayContaining([
          'scripts/**',
          'pages/**',
          'tests/**',
          'rollup/**',
          'tools/run-jest-related.mjs',
          'jest.config.js',
          'jest.config.*.js',
          'jest.native-default.config.js',
          'jest.native-esm.config.js',
          'package.json',
          'package-lock.json',
          'sonar-project.properties',
          'codecov.yml',
          '.github/workflows/ci.yml',
          '.github/workflows/coverage-gate.yml',
        ])
      );
    });

    test('PRs invoke one blocking SWC selector and only non-PRs list suites', () => {
      const runners = steps.filter(step =>
        /run-jest-related|npm (?:run )?test|(?:^|\s)(?:npx |[\w./-]*\/)?jest(?:\s+--|$)|--findRelatedTests|--runTestsByPath|--listTests/u.test(
          step.run ?? ''
        )
      );
      expect(runners.map(step => step.name)).toEqual([
        'Jest related tests',
        'Jest config-change smoke suite',
      ]);
      const [pr, smoke] = runners;
      expect(pr.if).toBe("github.event_name == 'pull_request' && (" + triggers + ')');
      expect(pr.env.BASE_SHA).toBe('${{ github.event.pull_request.base.sha }}');
      expect(pr.run.trim().split('\n')).toEqual([
        'git fetch --no-tags --depth=1 origin "$BASE_SHA"',
        'node tools/run-jest-related.mjs --base="$BASE_SHA"',
      ]);
      expect(pr['continue-on-error']).toBeUndefined();
      expect(smoke.if).toBe("github.event_name != 'pull_request' && (" + triggers + ')');
      expect(smoke.run).toBe('npm test -- --listTests');
    });
  });
});
