/** @vitest-environment node */

import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAst } from 'rollup/parseAst';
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
    case 'pr-title-check.yml':
      return fs.readFileSync('.github/workflows/pr-title-check.yml', 'utf8');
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

// 只解析此 job 使用的布林運算，不把 workflow 內容當作 JavaScript 執行。
function evaluateTitleGuard(condition, event, headRef) {
  const expression = condition.trim().replace(/^\$\{\{|\}\}$/gu, '');
  const predicates = new Map([
    ["startsWith(github.head_ref, 'release-please--')", headRef.startsWith('release-please--')],
    [
      "github.event.pull_request.user.login != 'dependabot[bot]'",
      event.pull_request?.user.login !== 'dependabot[bot]',
    ],
    ["github.event.action != 'edited'", event.action !== 'edited'],
    ['github.event.changes.title', Boolean(event.changes?.title)],
    ['github.event.changes.body', Boolean(event.changes?.body)],
  ]);

  function evaluate(node) {
    if (node.operator === '&&') return evaluate(node.left) && evaluate(node.right);
    if (node.operator === '||') return evaluate(node.left) || evaluate(node.right);
    if (node.operator === '!') return !evaluate(node.argument);
    const predicate = expression.slice(node.start, node.end);
    if (!predicates.has(predicate)) throw new Error(`Unsupported PR title predicate: ${predicate}`);
    return predicates.get(predicate);
  }

  const { body } = parseAst(expression);
  expect(body).toHaveLength(1);
  return evaluate(body[0].expression);
}

describe('CI policy contract', () => {
  describe('PR title validation', () => {
    const workflow = parseWorkflow('pr-title-check.yml');
    const { types } = workflow.on.pull_request;
    const job = workflow.jobs['validate-pr-title'];
    const title = { from: 'fix: previous title' };
    const body = { from: 'previous description' };

    test.each([
      ['runs on open', { action: 'opened' }, true],
      ['runs on reopen', { action: 'reopened' }, true],
      ['skips description-only edits', { action: 'edited', changes: { body } }, false],
      ['runs on title edits', { action: 'edited', changes: { title } }, true],
      ['runs on title and description edits', { action: 'edited', changes: { title, body } }, true],
    ])('%s', (_label, event, expected) => {
      expect(types).toContain(event.action);
      expect(evaluateTitleGuard(job.if, event, 'feature/example')).toBe(expected);
    });

    test('release-please branches skip validation even after a title edit', () => {
      const event = { action: 'edited', changes: { title } };
      expect(evaluateTitleGuard(job.if, event, 'release-please--main')).toBe(false);
    });

    test.each([
      { action: 'opened', sender: { login: 'dependabot[bot]' } },
      { action: 'reopened', sender: { login: 'maintainer' } },
      { action: 'edited', changes: { title }, sender: { login: 'maintainer' } },
    ])('skips Dependabot PRs on $action regardless of sender', event => {
      const payload = { ...event, pull_request: { user: { login: 'dependabot[bot]' } } };
      expect(evaluateTitleGuard(job.if, payload, 'dependabot/npm/example')).toBe(false);
    });

    test('validates a human PR even on a dependabot-prefixed branch', () => {
      const event = { action: 'opened', pull_request: { user: { login: 'contributor' } } };
      expect(evaluateTitleGuard(job.if, event, 'dependabot/npm/example')).toBe(true);
    });
  });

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

  test('Coverage Gate keeps sharded V8 execution and one official Codecov unit upload', () => {
    const workflow = parseWorkflow('coverage-gate.yml');
    const source = readWorkflow('coverage-gate.yml');
    const shardJob = workflow.jobs['vitest-coverage-shard'];
    const mergeJob = workflow.jobs['vitest-coverage'];
    const runSteps = Object.values(workflow.jobs).flatMap(candidate => candidate.steps);
    expect(source).toContain('name: Coverage Gate');
    expect(source).toContain('name: Vitest Full Coverage');
    expect(shardJob.environment.name).toContain('manual-heavy-gate');
    expect(shardJob.strategy.matrix.shard).toEqual(['1/2', '2/2']);
    const upload = shardJob.steps.find(step => step.uses?.startsWith('actions/upload-artifact@'));
    expect(upload.with['if-no-files-found']).toBe('error');
    expect(upload.with.name).toBe('vitest-coverage-shard-${{ strategy.job-index }}');
    expect(runs(shardJob)).toContain(
      'npm run test:coverage:shard -- --shard=${{ matrix.shard }} --coverage.reportsDirectory=.tmp/coverage-shards/shard-${{ strategy.job-index }}'
    );
    expect(runSteps.filter(step => step.run === 'npm run test:coverage:merge')).toHaveLength(1);
    expect(runSteps.filter(step => step.uses?.startsWith('codecov/'))).toHaveLength(1);
    expect(runs(mergeJob)).toContain('npm run test:coverage:merge');
    expect(source).toContain('path: .tmp/vitest-cache');
    expect(source).toContain('coverage/native-esm/lcov.info');
    expect(source).toContain('flags: unit');
    expect(source).toContain('disable_search: true');
    expect(source).toContain('use_oidc: true');
    expect(source).not.toContain('native-esm-parity');
  });

  test('Coverage Gate classifier routes Vitest and merge policy changes', () => {
    const workflow = parseWorkflow('coverage-gate.yml');
    const filters = safeLoad(
      workflow.jobs['coverage-classifier'].steps.find(step => step.id === 'changes').with.filters
    );
    expect(filters['coverage-relevant']).toEqual(
      expect.arrayContaining([
        'vitest.config.mjs',
        '.github/actions/setup-ci-runtime/action.yml',
        'tools/merge-vitest-coverage.mjs',
        '.github/workflows/coverage-gate.yml',
        'package.json',
      ])
    );
  });

  describe('Vitest CI routing', () => {
    const workflow = parseWorkflow('ci.yml');
    const changesSteps = workflow.jobs.changes.steps;
    const vitestJob = workflow.jobs.vitest;
    const vitestSteps = vitestJob.steps;
    const gateJob = workflow.jobs.test;
    const filters = safeLoad(changesSteps.find(step => step.id === 'changes').with.filters);

    test('source, test, runner, coverage, and CI policy inputs activate tests', () => {
      expect(filters['test-changed']).toEqual(
        expect.arrayContaining([
          'scripts/**',
          'pages/**',
          'tests/**',
          'rollup/**',
          'vitest.config.mjs',
          'tools/merge-vitest-coverage.mjs',
          'package.json',
          'package-lock.json',
          '.github/workflows/ci.yml',
          '.github/workflows/coverage-gate.yml',
        ])
      );
      expect(filters['ci-changed']).toEqual(
        expect.arrayContaining(['vitest.config.mjs', 'tools/merge-vitest-coverage.mjs'])
      );
    });

    test('PRs run changed Vitest tests once; non-PR runs list suites; Test & Build aggregates', () => {
      expect(vitestJob.if).toBe(
        "needs.changes.outputs.test-changed == 'true' || needs.changes.outputs.ci-changed == 'true'"
      );
      const checkout = vitestSteps.find(step => step.name === 'Checkout repository');
      expect(checkout.with['fetch-depth']).toBe(0);
      const commands = vitestSteps.filter(step =>
        /vitest run --changed|vitest list/u.test(step.run ?? '')
      );
      expect(commands.map(step => step.name)).toEqual([
        'Vitest changed tests',
        'Vitest suite listing',
      ]);
      const [pr, smoke] = commands;
      expect(pr.if).toBe("github.event_name == 'pull_request'");
      expect(pr.env.BASE_SHA).toBe('${{ github.event.pull_request.base.sha }}');
      expect(pr.run).toBe('npx vitest run --changed "$BASE_SHA" --passWithNoTests --maxWorkers=2');
      expect(pr['continue-on-error']).toBeUndefined();
      expect(smoke.if).toBe("github.event_name != 'pull_request'");
      expect(smoke.run).toBe('npx vitest list --filesOnly --config vitest.config.mjs');
      expect(gateJob.name).toBe('Test & Build');
      expect(gateJob.needs).toEqual(['changes', 'vitest', 'build']);
      expect(gateJob.if).toContain('always()');
      expect(runs(gateJob)).toContain('needs.changes.result');
      expect(runs(gateJob)).toContain('needs.vitest.result');
      expect(runs(gateJob)).toContain('needs.build.result');
      expect(runs(gateJob)).toContain('exit 1');
    });

    test('runner and policy inputs outside the import graph force a full rerun', () => {
      expect(vitestConfig.test.forceRerunTriggers).toEqual(
        expect.arrayContaining([
          '**/rollup/**',
          '**/.github/workflows/{ci,coverage-gate,release-please}.yml',
          '**/package.json',
          '**/tools/merge-vitest-coverage.mjs',
        ])
      );
    });
  });
});
