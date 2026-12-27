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
const workflow = safeLoad(fs.readFileSync('.github/workflows/ci.yml', 'utf8'));
const changesSteps = workflow.jobs.changes.steps;
const testJob = workflow.jobs.vitest;
const steps = testJob.steps;
const pathFilters = safeLoad(changesSteps.find(step => step.id === 'changes').with.filters);

describe('Vitest changed selection contract', () => {
  test('PR correctness uses one blocking Vitest changed selector', () => {
    const checkout = steps.find(step => step.name === 'Checkout repository');
    expect(checkout.with['fetch-depth']).toBe(0);
    const changedStep = steps.find(step => step.name === 'Vitest changed tests');
    expect(changedStep.if).toContain("github.event_name == 'pull_request'");
    expect(changedStep.env.BASE_SHA).toBe('${{ github.event.pull_request.base.sha }}');
    expect(changedStep.run).toBe(
      'npx vitest run --changed "$BASE_SHA" --passWithNoTests --maxWorkers=2'
    );
    expect(changedStep['continue-on-error']).toBeUndefined();
    expect(steps.some(step => /run-jest-related|--onlyChanged/u.test(step.run ?? ''))).toBe(false);
  });

  test('non-PR test changes list suites without running a second test command', () => {
    const listStep = steps.find(step => step.name === 'Vitest suite listing');
    expect(listStep.if).toContain("github.event_name != 'pull_request'");
    expect(listStep.run).toBe('npx vitest list --filesOnly --config vitest.config.mjs');
  });

  test('import-graph gaps are force-run inputs and native ESM remains selected', () => {
    expect(vitestConfig.test.forceRerunTriggers).toEqual(
      expect.arrayContaining([
        '**/rollup/**',
        '**/.github/actions/setup-ci-runtime/action.yml',
        '**/.github/workflows/{ci,coverage-gate,release-please,pr-title-check,branch-protection}.yml',
        '**/vitest.shard.config.mjs',
        '**/tools/check-release-pr.mjs',
        '**/tools/check-release-readiness.mjs',
        '**/release-please-config.json',
        '**/package.json',
        '**/codecov.yml',
        '**/sonar-project.properties',
        '**/tools/merge-vitest-coverage.mjs',
      ])
    );
    expect(vitestConfig.test.projects[0].test.include).toContain(
      'tests/native-esm/**/*.native-esm.test.mjs'
    );
  });

  test('runner and merge policy files activate the test and CI filters', () => {
    for (const filterName of ['test-changed', 'ci-changed']) {
      expect(pathFilters[filterName]).toEqual(
        expect.arrayContaining([
          'vitest.config.mjs',
          'vitest.shard.config.mjs',
          '.github/workflows/release-please.yml',
          '.github/workflows/pr-title-check.yml',
          'release-please-config.json',
          'tools/check-release-pr.mjs',
          'tools/check-release-readiness.mjs',
          'tools/merge-vitest-coverage.mjs',
          '.github/actions/setup-ci-runtime/action.yml',
        ])
      );
    }
    expect(pathFilters['test-changed']).toEqual(
      expect.arrayContaining(['.github/workflows/coverage-gate.yml', 'package.json'])
    );
  });
});
