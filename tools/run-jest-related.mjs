import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempDisposableSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, matchesGlob, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import config from '../jest.config.js';

const suiteGlobs = config.projects.flatMap(project =>
  project.testMatch.map(pattern => pattern.replace('<rootDir>/', ''))
);

function isSuite(file) {
  // Jest matches dotfiles with wildcards. Node's matchesGlob skips leading dots.
  // Keep the original path for exact matches and for every argument passed to Jest.
  const visible = file.replaceAll('/.', '/_.');
  return suiteGlobs.some(
    pattern => matchesGlob(file, pattern) || (visible !== file && matchesGlob(visible, pattern))
  );
}

const policyFiles = new Set([
  'package.json',
  'package-lock.json',
  'jest.config.js',
  'jest.native-default.config.js',
  'jest.native-esm.config.js',
  'sonar-project.properties',
  'codecov.yml',
  '.github/workflows/ci.yml',
  '.github/workflows/coverage-gate.yml',
  'tools/run-jest-related.mjs',
]);
const contracts = [
  'tests/contract/incumbent/ci/ciPolicyContract.test.mjs',
  'tests/contract/incumbent/ci/nodeRuntimeMigrationContract.test.mjs',
  'tests/contract/incumbent/ci/run-jest-related.test.mjs',
  'tests/contract/ci/jestTransformerContract.test.js',
  'tests/unit/config/coverageExclusionsContract.test.js',
];
const globals = new Set([
  'tests/setup.cjs',
  'tests/presetup.cjs',
  'tests/mocks/chrome.cjs',
  'tests/helpers/cssEscapePolyfill.cjs',
]);
const flags = ['--config', 'jest.config.js', '--ci', '--maxWorkers=2'];

export function parseDiff(output) {
  const fields = output.split('\0');
  if (fields.pop() !== '') throw new Error('Truncated git diff');
  const changes = [];
  let index = 0;
  function nextPath() {
    const file = fields[index++];
    if (!file) throw new Error('Missing git diff path');
    return file;
  }
  while (index < fields.length) {
    const status = fields[index++];
    if (/^[RC]\d{1,3}$/u.test(status)) {
      const old = nextPath();
      // Copies leave the original intact. A rename removes its old dependency edge.
      if (status.startsWith('R')) changes.push({ file: old, deleted: true });
    } else if (!/^[ADMT]$/u.test(status)) {
      throw new Error('Unexpected git diff status: ' + status);
    }
    changes.push({ file: nextPath(), deleted: status === 'D' });
  }
  return changes;
}

function isDependency(file) {
  if (!/\.[cm]?js$/u.test(file)) return false;
  if (/^(?:scripts|pages|tests\/(?:helpers|mocks))\//u.test(file)) return true;
  // Some suites keep harnesses beside the tests instead of in tests/helpers.
  return (
    /^tests\/(?:unit|integration|contract)\//u.test(file) &&
    !/\.(?:test|spec)\.[cm]?js$/u.test(file)
  );
}

function classify({ file, deleted }, { direct, related, reasons }) {
  if (globals.has(file)) {
    reasons.add('global setup');
  } else if (policyFiles.has(file) || matchesGlob(file, 'jest.config.*.js')) {
    for (const contract of contracts) direct.add(contract);
  } else if (isSuite(file)) {
    if (!deleted) direct.add(file);
  } else if (isDependency(file)) {
    if (deleted) reasons.add('removed dependency');
    else related.add(file);
  }
}

export function createTestPlan(changes) {
  const sets = { direct: new Set(), related: new Set(), reasons: new Set() };
  for (const change of changes) classify(change, sets);
  const direct = [...sets.direct].sort();
  const related = [...sets.related].sort();
  const files = [...related, ...direct];
  const args = related.length ? ['--findRelatedTests'] : ['--runTestsByPath'];
  if (!direct.length) args.push('--passWithNoTests');
  // Leave room for the binary, environment and report path. Never split into multiple runs.
  const filtered = [...flags, ...args, ...files];
  if (filtered.reduce((sum, arg) => sum + Buffer.byteLength(arg) + 1, 0) > 96 * 1024) {
    sets.reasons.add('argv limit');
  }
  const reasons = [...sets.reasons].sort();
  const selection = { direct, related, files, reasons };
  if (reasons.length) return { ...selection, mode: 'full', jestArguments: flags };
  if (!files.length) return { ...selection, mode: 'skip', jestArguments: [] };
  return { ...selection, mode: related.length ? 'related' : 'direct', jestArguments: filtered };
}

function verifyResults(direct, report) {
  const seen = new Set();
  for (const { name } of report.testResults) {
    const file = relative(process.cwd(), name);
    if (seen.has(file)) throw new Error('Duplicate Jest suite: ' + file);
    seen.add(file);
  }
  const missing = direct.filter(file => !seen.has(file));
  if (missing.length) throw new Error('Missing direct Jest suites: ' + missing.join(', '));
}

export function runPlan(plan, spawn = spawnSync) {
  if (plan.mode === 'skip') return 0;
  const jestBin = createRequire(import.meta.url).resolve('jest/bin/jest');
  const temp = mkdtempDisposableSync(join(tmpdir(), 'jest-related-'));
  try {
    const report = join(temp.path, 'results.json');
    const result = spawn(
      process.execPath,
      [jestBin, ...plan.jestArguments, '--json', '--outputFile', report],
      { stdio: 'inherit', shell: false }
    );
    if (result.error) throw result.error;
    if (result.signal) throw new Error('Jest terminated by ' + result.signal);
    if (result.status !== 0) return result.status ?? 1;
    verifyResults(plan.direct, JSON.parse(readFileSync(report, 'utf8')));
    return 0;
  } finally {
    temp.remove();
  }
}

function main() {
  const { values } = parseArgs({
    options: { base: { type: 'string' }, 'dry-run': { type: 'boolean' } },
  });
  if (!/^[a-f0-9]{7,64}$/iu.test(values.base ?? ''))
    throw new Error('Expected --base=<commit SHA>');
  const diff = execFileSync(
    'git',
    ['diff', '--name-status', '-z', '--find-renames', values.base, 'HEAD', '--'],
    { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }
  );
  const plan = createTestPlan(parseDiff(diff));
  if (values['dry-run']) {
    console.log(JSON.stringify(plan, null, 2));
    return;
  }
  console.log(
    'Jest SWC',
    plan.mode,
    'direct',
    plan.direct.length,
    'related',
    plan.related.length,
    ...plan.reasons
  );
  process.exitCode = runPlan(plan);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
