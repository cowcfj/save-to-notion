import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const gates = new Map([
  ['ci.yml', ['Test & Build']],
  ['coverage-gate.yml', ['Coverage Gate Classifier', 'Vitest Full Coverage']],
]);

const commandEnv = { ...process.env, PATH: '/usr/bin:/bin:/usr/sbin:/sbin' };

function githubCliPath() {
  if (existsSync('/usr/bin/gh')) return '/usr/bin/gh';
  if (process.platform === 'darwin' && existsSync('/opt/homebrew/bin/gh')) {
    return '/opt/homebrew/bin/gh';
  }
  return '/usr/local/bin/gh';
}

function api(route) {
  const output = execFileSync(
    githubCliPath(),
    ['api', `repos/${process.env.GITHUB_REPOSITORY}/${route}`],
    {
      env: commandEnv,
      encoding: 'utf8',
      timeout: 30_000,
      maxBuffer: 16 * 1024 * 1024,
    }
  );
  return JSON.parse(output);
}

function assertSha(sha) {
  if (!/^[\da-f]{40}$/u.test(sha ?? '')) throw new Error('Invalid commit SHA');
}

function latestRuns(runs, sha) {
  return [...gates.keys()].map(
    name =>
      runs
        .filter(
          run =>
            run.path === `.github/workflows/${name}` &&
            run.head_sha === sha &&
            run.event === 'push' &&
            run.head_branch === 'main'
        )
        .sort((a, b) => b.run_number - a.run_number || b.run_attempt - a.run_attempt)[0]
  );
}

export function evaluateRuns(runs, sha) {
  const latest = latestRuns(runs, sha);
  if (latest.some(run => run?.status === 'completed' && run.conclusion !== 'success'))
    return 'failed';
  return latest.every(run => run?.status === 'completed') ? 'ready' : 'wait';
}

// A successful workflow may still have skipped a required job in this attempt.
function requireSuccessfulJobs(run, sha, read) {
  const { jobs } = read(`actions/runs/${run.id}/attempts/${run.run_attempt}/jobs`);
  for (const name of gates.get(path.basename(run.path))) {
    if (!jobs.some(job => job.name === name && job.conclusion === 'success')) {
      throw new Error(`${name} not successful for ${sha} (run ${run.id})`);
    }
  }
}

export async function checkGates(sha, read = api, attempts = 41) {
  assertSha(sha);
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt) await delay(15_000);
    const runs = [...gates.keys()].flatMap(
      name =>
        read(`actions/workflows/${name}/runs?event=push&branch=main&head_sha=${sha}`).workflow_runs
    );
    const state = evaluateRuns(runs, sha);
    if (state === 'failed') throw new Error(`Failed main push checks for ${sha}`);
    if (state !== 'ready') continue;

    for (const run of latestRuns(runs, sha)) requireSuccessfulJobs(run, sha, read);
    return;
  }
  throw new Error(`Timeout waiting for main push checks for ${sha}`);
}

export async function preflight(sha, read = api, check = checkGates) {
  await check(sha, read);
  // A later push can pick up a merged Release PR left pending by an earlier run.
  const pending = read('issues?state=closed&labels=autorelease%3A%20pending&per_page=100');
  if (pending.length >= 100) throw new Error('Incomplete pending release list');
  for (const issue of pending) {
    if (!issue.pull_request?.merged_at) continue;
    const pr = read(`pulls/${issue.number}`);
    if (pr.base.ref === 'main' && pr.merge_commit_sha !== sha) {
      await check(pr.merge_commit_sha, read);
    }
  }
  if (read('branches/main').commit.sha !== sha) throw new Error('main advanced during preflight');
}

function assetName(tag) {
  if (!/^v\d+\.\d+\.\d+$/u.test(tag)) throw new Error('Invalid release tag');
  return `notion-smart-clipper-${tag}.zip`;
}

export function resolveSource(tag, expectedSha, read = api) {
  const name = assetName(tag);
  const release = read(`releases/tags/${tag}`);
  if (release.tag_name !== tag || release.draft || release.prerelease)
    throw new Error('Expected a published release');
  if (release.assets.some(asset => asset.name === name))
    throw new Error('Release asset already exists');
  const [{ sha }] = read(`commits?sha=refs%2Ftags%2F${tag}&per_page=1`);
  assertSha(sha);
  if (expectedSha && expectedSha !== sha) throw new Error('Release SHA mismatch');
  if (read(`compare/${sha}...main`).merge_base_commit.sha !== sha)
    throw new Error('Tag is not on main');
  return sha;
}

export function verifyPackage(tag, file, root = process.cwd()) {
  if (file !== `releases/${assetName(tag)}`) throw new Error('Unexpected release ZIP path');
  // Resolve the workspace once: a checkout or temp root can itself be an alias.
  const workspace = realpathSync.native(root);
  const releasePath = name => {
    const expected = path.join(workspace, name);
    if (realpathSync.native(expected) !== expected)
      throw new Error(`Unexpected release file: ${name}`);
    return expected;
  };
  const read = name => JSON.parse(readFileSync(releasePath(name), 'utf8'));
  const report = read('.tmp/release-size-report.json');
  const zip = report.checks.find(check => check.key === 'release_zip');
  if (
    report.failed !== false ||
    zip?.status !== 'pass' ||
    zip.currentMeta?.zipPath !== path.join(root, file)
  ) {
    throw new Error('Release ZIP does not match size gate');
  }
  const manifest = JSON.parse(
    execFileSync('/usr/bin/unzip', ['-p', releasePath(file), 'manifest.json'], {
      cwd: root,
      encoding: 'utf8',
      env: commandEnv,
    })
  );
  const versions = [
    read('package.json').version,
    read('manifest.json').version,
    read('.release-please-manifest.json')['.'],
    manifest.version,
  ];
  if (!versions.every(version => version === tag.slice(1)))
    throw new Error('Release version mismatch');
}

async function main(command) {
  const { TAG_NAME: tag, RELEASE_SHA: expected, GITHUB_EVENT_NAME: event } = process.env;
  if (command === 'preflight') return preflight(process.env.GITHUB_SHA);
  if (command === 'source') {
    if (event !== 'workflow_dispatch') assertSha(expected);
    const sha = resolveSource(tag, expected);
    await checkGates(sha);
    process.stdout.write(`sha=${sha}\n`);
    return;
  }
  if (command !== 'verify') throw new Error('Expected preflight, source or verify');
  assertSha(expected);
  const head = execFileSync('/usr/bin/git', ['--no-optional-locks', 'rev-parse', 'HEAD'], {
    env: commandEnv,
    encoding: 'utf8',
  }).trim();
  if (head !== expected) throw new Error('Checkout SHA mismatch');
  verifyPackage(tag, process.env.ZIP_FILE);
  resolveSource(tag, expected);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv[2]);
}
