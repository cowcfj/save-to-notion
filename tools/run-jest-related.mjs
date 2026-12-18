import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import config from '../jest.config.js';

// Match the exact paths and recursive suffixes used by both Jest projects, including dotfiles.
function suiteMatcher(pattern) {
  const path = pattern.replace(/^<rootDir>\//u, '');
  if (!path.includes('*')) return file => file === path;
  const [prefix, suffix, extra] = path.split('**/*');
  if (!suffix || extra !== undefined || prefix.includes('*') || suffix.includes('*')) {
    throw new Error('Unsupported Jest testMatch: ' + pattern);
  }
  return file => file.startsWith(prefix) && file.endsWith(suffix);
}

const suiteMatchers = config.projects.flatMap(project => project.testMatch.map(suiteMatcher));
const isSuite = file => suiteMatchers.some(matches => matches(file));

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
  'tests/contract/incumbent/ci/vitestChangedSelectionContract.test.mjs',
  'tests/contract/ci/vitestRunnerContract.test.mjs',
  'tests/unit/config/coverageExclusionsContract.test.js',
];
const rollupBoundaryContracts = [
  'tests/contract/incumbent/ci/audit-page-shared-chunks.test.mjs',
  'tests/contract/incumbent/ci/rollup-output-boundaries.test.mjs',
  'tests/contract/module-surfaces/bundle-entry-import-boundary.test.js',
];
const globals = new Set([
  'tests/setup.cjs',
  'tests/presetup.cjs',
  'tests/mocks/chrome.cjs',
  'tests/helpers/cssEscapePolyfill.cjs',
]);
const flags = ['--config', 'jest.config.js', '--ci', '--maxWorkers=2'];

function isNativeSuite(file, renamedFromSuite = false) {
  return (
    file.startsWith('tests/native-esm/') &&
    (renamedFromSuite || /\.(?:test|spec)\.[cm]?js$/u.test(file))
  );
}

function checkSuiteFreeze(added, changes) {
  const native = [];
  const invalid = [];
  for (const { file, renamedFromSuite } of added) {
    if (isNativeSuite(file, renamedFromSuite)) {
      native.push(file);
      if (!file.endsWith('.native-esm.test.mjs')) invalid.push(file);
    } else if (file.startsWith('tests/') && file.endsWith('.esm.test.js')) {
      invalid.push(file);
    }
  }
  if (invalid.length) {
    throw new Error(
      `請沿用 .native-esm.test.mjs 或一般 SWC 測試命名，禁止 *.esm.test.js：${JSON.stringify(invalid)}`
    );
  }
  const removed = changes.filter(change => change.deleted && isNativeSuite(change.file));
  if (native.length > removed.length) {
    throw new Error(
      `Native ESM 專用測試檔數量已凍結，請擴充現有測試或共用 SWC suite：${JSON.stringify(native)}`
    );
  }
}

export function parseDiff(output) {
  const fields = output.split('\0');
  if (fields.pop() !== '') throw new Error('Truncated git diff');
  const changes = [];
  const added = [];
  let index = 0;
  function nextPath() {
    const file = fields[index++];
    if (!file) throw new Error('Missing git diff path');
    return file;
  }
  while (index < fields.length) {
    const status = fields[index++];
    let renamedFromSuite = false;
    if (/^[RC]\d{1,3}$/u.test(status)) {
      const old = nextPath();
      // Copies leave the original intact. A rename removes its old dependency edge.
      if (status.startsWith('R')) {
        changes.push({ file: old, deleted: true });
        renamedFromSuite = isNativeSuite(old);
      }
    } else if (!/^[ADMT]$/u.test(status)) {
      throw new Error('Unexpected git diff status: ' + status);
    }
    const file = nextPath();
    if (/^[ACR]/u.test(status)) added.push({ file, renamedFromSuite });
    changes.push({ file, deleted: status === 'D' });
  }
  checkSuiteFreeze(added, changes);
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
  } else if (policyFiles.has(file) || /^jest\.config\.[^/]*\.js$/u.test(file)) {
    for (const contract of contracts) direct.add(contract);
  } else if (file.startsWith('rollup/')) {
    for (const contract of rollupBoundaryContracts) direct.add(contract);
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
  // Leave room for the binary and environment. Never split into multiple runs.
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
  // Jest --json reserves stdout for the report and sends diagnostics to stderr.
  const result = spawn(process.execPath, [jestBin, ...plan.jestArguments, '--json'], {
    stdio: ['inherit', 'pipe', 'inherit'],
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    shell: false,
  });
  if (result.error) throw result.error;
  if (result.signal) throw new Error('Jest terminated by ' + result.signal);
  if (result.status !== 0) return result.status ?? 1;
  verifyResults(plan.direct, JSON.parse(result.stdout));
  return 0;
}

const git =
  process.platform === 'win32' ? String.raw`C:\Program Files\Git\cmd\git.exe` : '/usr/bin/git';

function resolveBase(base) {
  if (!base || !/^[a-fA-F0-9]{7,64}$/u.test(base)) {
    throw new Error('Expected --base=<commit SHA>');
  }
  // Read the CLI value via stdin. Only Git's full commit ID goes into diff's argv.
  const object = execFileSync(git, ['cat-file', '--batch-check=%(objectname) %(objecttype)'], {
    input: base.toLowerCase() + '\n',
    encoding: 'utf8',
    shell: false,
  });
  const match = /^([a-f0-9]{40}|[a-f0-9]{64}) commit$/u.exec(object.trim());
  if (!match || !match[1].startsWith(base.toLowerCase())) {
    throw new Error('Expected --base to identify a local commit');
  }
  return match[1];
}

function main() {
  const { values } = parseArgs({
    options: { base: { type: 'string' }, 'dry-run': { type: 'boolean' } },
  });
  const base = resolveBase(values.base);
  const diff = execFileSync(
    git,
    ['diff', '--name-status', '-z', '--find-renames', '--end-of-options', base, 'HEAD', '--'],
    { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, shell: false }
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
