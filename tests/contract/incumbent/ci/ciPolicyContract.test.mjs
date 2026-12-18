/** @vitest-environment node */

import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vitestConfig from '../../../../vitest.config.mjs';

const rootDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
if (process.cwd() !== rootDirectory) {
  throw new Error(`Expected repo root cwd ${rootDirectory}, got ${process.cwd()}`);
}

const { safeLoad } = createRequire(import.meta.url)('js-yaml');
const releasePleaseNode24ActionRef =
  'googleapis/release-please-action@45996ed1f6d02564a971a2fa1b5860e934307cf7';

function readWorkflow(name) {
  switch (name) {
    case 'ci.yml':
      return fs.readFileSync('.github/workflows/ci.yml', 'utf8');
    case 'coverage-gate.yml':
      return fs.readFileSync('.github/workflows/coverage-gate.yml', 'utf8');
    case 'release-please.yml':
      return fs.readFileSync('.github/workflows/release-please.yml', 'utf8');
    default:
      throw new Error(`Unsupported workflow: ${name}`);
  }
}

const parseWorkflow = name => safeLoad(readWorkflow(name));
const rootReleaseConfig = () =>
  JSON.parse(fs.readFileSync('release-please-config.json', 'utf8')).packages['.'];
const runs = job => job.steps.map(step => step.run || '').join('\n');

describe('CI policy contract', () => {
  test('SonarCloud GitHub Action stays out of the active workflow directory', () => {
    const activeWorkflows = fs.readdirSync('.github/workflows');
    expect(activeWorkflows.some(fileName => fileName.toLowerCase().startsWith('sonarcloud'))).toBe(
      false
    );
  });

  test('active workflows do not trigger the archived SonarCloud workflow', () => {
    const activeWorkflowSources = ['ci.yml', 'coverage-gate.yml'].map(readWorkflow).join('\n');
    expect(activeWorkflowSources).not.toContain('.github/workflows/sonarcloud.yml');
    expect(activeWorkflowSources).not.toContain('SonarCloud Scan');
  });

  test('release-please keeps test commits hidden from release notes', () => {
    const packageConfig = rootReleaseConfig();
    const testSection = packageConfig['changelog-sections'].find(
      section => section.type === 'test'
    );
    expect(packageConfig['exclude-paths']).toContain('tests/');
    expect(testSection).toEqual(expect.objectContaining({ type: 'test', hidden: true }));
  });

  test('release-please excludes test tooling while keeping runtime surfaces eligible', () => {
    const packageConfig = rootReleaseConfig();
    expect(packageConfig['exclude-paths']).toEqual(
      expect.arrayContaining([
        '.github/',
        'docs/',
        'tests/',
        'tools/',
        'rollup/',
        'eslint.config.mjs',
        'vitest.config.mjs',
        'jest.config.js',
        'jest.native-esm.config.js',
        'knip.json',
        'package-lock.json',
      ])
    );
    for (const runtimePath of [
      'scripts/',
      'pages/',
      'styles/',
      'icons/',
      'manifest.json',
      'package.json',
    ]) {
      expect(packageConfig['exclude-paths']).not.toContain(runtimePath);
    }
  });

  test('release-please uses the Node 24 native action without runner-level forcing', () => {
    const workflowSource = readWorkflow('release-please.yml');
    expect(workflowSource).toContain('uses: ' + releasePleaseNode24ActionRef);
    expect(workflowSource).not.toContain('FORCE_JAVASCRIPT_ACTIONS_TO_NODE24');
    expect(workflowSource).not.toContain('googleapis/release-please-action@5c625bfb');
  });

  test('Coverage Gate keeps one official V8 run and Codecov unit upload', () => {
    const workflow = parseWorkflow('coverage-gate.yml');
    const source = readWorkflow('coverage-gate.yml');
    const job = workflow.jobs['jest-coverage'];
    const runSteps = Object.values(workflow.jobs).flatMap(candidate => candidate.steps);
    expect(source).toContain('name: Coverage Gate');
    expect(source).toContain('name: Jest Full Coverage');
    expect(job.environment.name).toContain('manual-heavy-gate');
    expect(runSteps.filter(step => step.run === 'npm run test:ci')).toHaveLength(1);
    expect(runSteps.filter(step => step.uses?.startsWith('codecov/'))).toHaveLength(1);
    expect(runs(job)).toContain('npm run test:ci');
    expect(source).toContain('path: .tmp/vitest-cache');
    expect(source).toContain('coverage/native-esm/lcov.info');
    expect(source).toContain('flags: unit');
    expect(source).toContain('disable_search: true');
    expect(source).toContain('use_oidc: true');
    expect(source).not.toContain('coverage/jest/lcov.info');
    expect(source).not.toContain('native-esm-parity');
  });

  test('Coverage Gate classifier routes Vitest and line-hit policy changes', () => {
    const workflow = parseWorkflow('coverage-gate.yml');
    const filters = safeLoad(
      workflow.jobs['coverage-classifier'].steps.find(step => step.id === 'changes').with.filters
    );
    expect(filters['coverage-relevant']).toEqual(
      expect.arrayContaining([
        'vitest.config.mjs',
        'tools/assert-native-esm-line-hits.mjs',
        '.github/workflows/coverage-gate.yml',
        'package.json',
      ])
    );
  });

  describe('Vitest CI routing', () => {
    const workflow = parseWorkflow('ci.yml');
    const steps = workflow.jobs.test.steps;
    const filters = safeLoad(steps.find(step => step.id === 'changes').with.filters);

    test('source, test, runner, coverage, and CI policy inputs activate tests', () => {
      expect(filters['test-changed']).toEqual(
        expect.arrayContaining([
          'scripts/**',
          'pages/**',
          'tests/**',
          'rollup/**',
          'vitest.config.mjs',
          'tools/assert-native-esm-line-hits.mjs',
          'package.json',
          'package-lock.json',
          '.github/workflows/ci.yml',
          '.github/workflows/coverage-gate.yml',
        ])
      );
      expect(filters['ci-changed']).toEqual(
        expect.arrayContaining(['vitest.config.mjs', 'tools/assert-native-esm-line-hits.mjs'])
      );
    });

    test('PRs run changed Vitest tests once; non-PR runs list suites', () => {
      const triggers =
        "steps.changes.outputs.test-changed == 'true' || steps.changes.outputs.ci-changed == 'true'";
      const checkout = steps.find(step => step.name === 'Checkout repository');
      expect(checkout.with['fetch-depth']).toBe(0);
      const commands = steps.filter(step =>
        /vitest run --changed|vitest list/u.test(step.run ?? '')
      );
      expect(commands.map(step => step.name)).toEqual([
        'Vitest changed tests',
        'Vitest suite listing',
      ]);
      const [pr, smoke] = commands;
      expect(pr.if).toBe(`github.event_name == 'pull_request' && (${triggers})`);
      expect(pr.env.BASE_SHA).toBe('${{ github.event.pull_request.base.sha }}');
      expect(pr.run).toBe('npx vitest run --changed "$BASE_SHA" --passWithNoTests --maxWorkers=2');
      expect(pr['continue-on-error']).toBeUndefined();
      expect(smoke.if).toBe(`github.event_name != 'pull_request' && (${triggers})`);
      expect(smoke.run).toBe('npx vitest list --config vitest.config.mjs');
    });

    test('runner and policy inputs outside the import graph force a full rerun', () => {
      expect(vitestConfig.test.forceRerunTriggers).toEqual(
        expect.arrayContaining([
          '**/rollup/**',
          '**/.github/workflows/{ci,coverage-gate,release-please}.yml',
          '**/package.json',
          '**/tools/assert-native-esm-line-hits*.mjs',
        ])
      );
    });
  });
});
