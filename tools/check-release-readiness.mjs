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

function api(route, ...options) {
  const output = execFileSync(
    githubCliPath(),
    ['api', `repos/${process.env.GITHUB_REPOSITORY}/${route}`, ...options],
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

function tagCommit(tag, read) {
  const [{ sha }] = read(`commits?sha=refs%2Ftags%2F${tag}&per_page=1`);
  assertSha(sha);
  return sha;
}

function requireMainCommit(sha, read) {
  if (read(`compare/${sha}...main`).merge_base_commit.sha !== sha)
    throw new Error('Release commit is not on main');
}

export function resolveSource(tag, expectedSha, read = api) {
  const name = assetName(tag);
  const release = read(`releases/tags/${tag}`);
  if (release.tag_name !== tag || release.draft || release.prerelease)
    throw new Error('Expected a published release');
  if (release.assets.some(asset => asset.name === name))
    throw new Error('Release asset already exists');
  const sha = tagCommit(tag, read);
  if (expectedSha && expectedSha !== sha) throw new Error('Release SHA mismatch');
  requireMainCommit(sha, read);
  return sha;
}

function draftAssets({ id, sha, tag }, read) {
  if (!/^[1-9]\d*$/u.test(id)) throw new Error('Invalid draft ID');
  assertSha(sha);
  assetName(tag);
  const release = read(`releases/${id}`);
  if (
    String(release.id) !== id ||
    release.draft !== true ||
    release.prerelease !== false ||
    release.author?.login !== 'github-actions[bot]' ||
    release.tag_name !== tag ||
    release.target_commitish !== sha
  )
    throw new Error('Unexpected release draft');
  requireMainCommit(sha, read);
  // GitHub ignores target_commitish if the tag already exists.
  const refs = read(`git/matching-refs/tags/${tag}`);
  if (refs.some(entry => entry.ref === `refs/tags/${tag}`))
    throw new Error('Release tag already exists');
  return release.assets;
}

export function resolveDraft(candidate, read = api) {
  if (draftAssets(candidate, read).length !== 0) throw new Error('Draft already has assets');
  return candidate.sha;
}

export async function publishDraft(candidate, request = api, check = checkGates) {
  const { id, tag, sha, digest } = candidate;
  if (!/^sha256:[a-f0-9]{64}$/u.test(digest)) throw new Error('Invalid ZIP digest');
  await check(sha, request);
  const assets = draftAssets(candidate, request);
  if (
    assets.length !== 1 ||
    assets[0].name !== assetName(tag) ||
    assets[0].state !== 'uploaded' ||
    assets[0].digest !== digest
  )
    throw new Error('Unexpected draft asset');
  const published = request(
    `releases/${id}`,
    '--method',
    'PATCH',
    '-F',
    'draft=false',
    '-f',
    `tag_name=${tag}`,
    '-f',
    `target_commitish=${sha}`
  );
  if (
    String(published.id) !== id ||
    published.draft !== false ||
    published.tag_name !== tag ||
    tagCommit(tag, request) !== sha
  )
    throw new Error('Published release or tag mismatch; inspect before retrying');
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
  const candidate = { id: process.env.DRAFT_ID, tag, sha: expected };
  if (command === 'publish') {
    if (event !== 'push' || process.env.GITHUB_REF !== 'refs/heads/main')
      throw new Error('Only a main push can publish');
    return publishDraft({ ...candidate, digest: process.env.ZIP_DIGEST });
  }
  const source = () =>
    event === 'workflow_dispatch' ? resolveSource(tag, expected) : resolveDraft(candidate);
  if (command === 'source') {
    const sha = source();
    await checkGates(sha);
    process.stdout.write(`sha=${sha}\n`);
    return;
  }
  if (command !== 'verify') throw new Error('Expected preflight, source, verify or publish');
  assertSha(expected);
  const head = execFileSync('/usr/bin/git', ['--no-optional-locks', 'rev-parse', 'HEAD'], {
    env: commandEnv,
    encoding: 'utf8',
  }).trim();
  if (head !== expected) throw new Error('Checkout SHA mismatch');
  verifyPackage(tag, process.env.ZIP_FILE);
  source();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv[2]);
}
