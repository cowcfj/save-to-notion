/** @vitest-environment node */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { safeLoad } = require('js-yaml');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const workflow = name => safeLoad(read(`.github/workflows/${name}.yml`));
const ci = workflow('ci');
const coverage = workflow('coverage-gate');
const release = workflow('release-please');
const shared = './.github/actions/setup-ci-runtime';
const composite = () => safeLoad(read(`${shared}/action.yml`));
const steps = job =>
  job.steps.flatMap(step => (step.uses === shared ? composite().runs.steps : [step]));
const runs = job =>
  steps(job)
    .map(step => step.run || '')
    .join('\n');
const setup = job => steps(job).find(step => step.uses?.startsWith('actions/setup-node@'));
const runtime = job => steps(job).find(step => step.id === 'runtime');
const actionRefs = job =>
  steps(job)
    .filter(step => step.uses)
    .map(step => step.uses);

const pinnedActions = {
  checkout: 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
  pathsFilter: 'dorny/paths-filter@d1c1ffe0248fe513906c8e24db8ea791d46f8590',
  setupNode: 'actions/setup-node@6044e13b5dc448c55e2357c09f80417699197238',
  cache: 'actions/cache@55cc8345863c7cc4c66a329aec7e433d2d1c52a9',
  uploadArtifact: 'actions/upload-artifact@043fb46d1a93c77aae656e7c1c64a875d1fc6a0a',
  downloadArtifact: 'actions/download-artifact@d3f86a106a0bac45b974a628896c90dbdf5c8093',
  codecov: 'codecov/codecov-action@57e3a136b779b570ffcdbf80b3bdc90e7fab3de2',
  releasePlease: 'googleapis/release-please-action@45996ed1f6d02564a971a2fa1b5860e934307cf7',
};

describe('Node 26 migration Phase B', () => {
  test('CI shares verified setup after checkout; tag builds keep standalone setup', () => {
    for (const job of [
      ci.jobs.vitest,
      ci.jobs.build,
      coverage.jobs['vitest-coverage-shard'],
      coverage.jobs['vitest-coverage'],
    ]) {
      const checkout = job.steps.findIndex(step => step.uses === pinnedActions.checkout);
      expect(checkout).toBeGreaterThanOrEqual(0);
      expect(job.steps[checkout + 1]).toMatchObject({ uses: shared, id: 'runtime' });
    }
    expect(composite().outputs['node-version'].value).toBe(
      '${{ steps.runtime.outputs.node-version }}'
    );
    expect(release.jobs['release-assets'].steps.some(step => step.uses === shared)).toBe(false);
  });

  test('project and lockfile agree on compatible Node engines', () => {
    const engines = JSON.parse(read('package.json')).engines;
    expect(engines.node).toBe('^22.22.2 || ^24.15.0 || >=26.0.0');
    expect(JSON.parse(read('package-lock.json')).packages[''].engines).toEqual(engines);
  });
  test('final profile promotes every formal runner job and removes the candidate', () => {
    for (const job of [
      ci.jobs.vitest,
      ci.jobs.build,
      coverage.jobs['vitest-coverage-shard'],
      coverage.jobs['vitest-coverage'],
      release.jobs['release-assets'],
    ]) {
      expect(setup(job).with['node-version']).toBe('26.x');
    }
    expect(coverage.jobs['node26-compatibility']).toBeUndefined();
  });

  test('formal jobs pin npm and expose only safe runtime metadata', () => {
    for (const job of [
      ci.jobs.vitest,
      coverage.jobs['vitest-coverage-shard'],
      release.jobs['release-assets'],
    ]) {
      const step = runtime(job);
      expect(step).toBeDefined();
      expect(step.run).toContain('process.versions.node');
      expect(step.run).toContain('process.versions.node.split');
      expect(step.run).toContain('NPM_VERSION="$(npm --version)"');
      expect(step.run).toContain('test "$NPM_VERSION" = \'11.8.0\'');
      expect(step.run).toContain('node-version=');
      expect(step.run).toContain('>> "$GITHUB_OUTPUT"');
      expect(step.run).not.toContain('printenv');
    }
    expect(runs(ci.jobs.vitest)).not.toContain('Node.js 24.x');
    expect(steps(ci.jobs.vitest).find(step => step.name === 'Node.js runtime check').id).toBe(
      'runtime'
    );
  });

  test('Vitest caches use one runner key, resolved Node version, and npm pin', () => {
    for (const job of [ci.jobs.vitest, coverage.jobs['vitest-coverage-shard']]) {
      const cache = job.steps.find(step => step.uses?.startsWith('actions/cache@'));
      expect(cache.with.path).toBe('.tmp/vitest-cache');
      expect(cache.with.key).toContain(
        '${{ runner.os }}-vitest-${{ steps.runtime.outputs.node-version }}-npm11.8.0-'
      );
      expect(cache.with.key).toContain("hashFiles('vitest.config.mjs', 'package-lock.json')");
      expect(cache.with['restore-keys']).toBe(
        '${{ runner.os }}-vitest-${{ steps.runtime.outputs.node-version }}-npm11.8.0-'
      );
    }
  });

  test('official coverage keeps its sharded producer and single upload ownership', () => {
    expect(coverage.jobs['vitest-coverage-shard'].environment).toEqual({
      name: "${{ github.event_name == 'pull_request' && 'manual-heavy-gate' || 'coverage-auto' }}",
    });
    expect(
      Object.values(coverage.jobs)
        .flatMap(job => job.steps)
        .filter(step => step.run === 'npm run test:coverage:merge')
    ).toHaveLength(1);
    expect(
      Object.values(coverage.jobs)
        .flatMap(job => job.steps)
        .filter(step => step.uses?.startsWith('codecov/'))
    ).toHaveLength(1);
    expect(runs(coverage.jobs['vitest-coverage'])).toContain('npm run test:coverage:merge');
    expect(runs(coverage.jobs['vitest-coverage-shard'])).not.toContain(
      'NODE_OPTIONS=--experimental-vm-modules'
    );
  });

  test('formal jobs retain the pinned npm install and complete package gates', () => {
    for (const job of [
      ci.jobs.vitest,
      ci.jobs.build,
      coverage.jobs['vitest-coverage-shard'],
      coverage.jobs['vitest-coverage'],
      release.jobs['release-assets'],
    ]) {
      const source = runs(job);
      expect(source).toContain('npm install -g npm@11.8.0 --ignore-scripts');
      expect(source).toContain('npm ci --ignore-scripts');
    }
    const buildSource = runs(ci.jobs.build);
    for (const command of [
      'npm run build:prod',
      'node tools/check-message-boundaries.mjs --require-all',
      'bash tools/package-extension.sh "ci-current" --unpacked-dir="$CURRENT_UNPACKED_DIR"',
      'node tools/check-extension-package-surface.mjs --unpacked-dir="$CURRENT_UNPACKED_DIR"',
      'node tools/check-size-gates.mjs',
    ]) {
      expect(buildSource).toContain(command);
    }
    expect(
      ci.jobs.vitest.steps.find(step => step.name === 'Lint (non-blocking)')['continue-on-error']
    ).toBe(true);
  });

  test('formal jobs retain exact pinned actions and the approval boundary', () => {
    expect(ci.jobs.test.permissions).toEqual({ contents: 'read' });
    expect(coverage.jobs['vitest-coverage'].permissions).toEqual({
      'id-token': 'write',
      contents: 'read',
    });
    expect(coverage.jobs['vitest-coverage-shard'].if).toBe(
      "needs.coverage-classifier.outputs.should-run == 'true'"
    );
    expect(coverage.jobs['vitest-coverage'].if).toBe(
      "always() && needs.coverage-classifier.outputs.should-run == 'true'"
    );
    expect(actionRefs(ci.jobs.changes)).toEqual([
      pinnedActions.checkout,
      pinnedActions.pathsFilter,
    ]);
    expect(actionRefs(ci.jobs.vitest)).toEqual([
      pinnedActions.checkout,
      pinnedActions.setupNode,
      pinnedActions.cache,
    ]);
    expect(actionRefs(ci.jobs.build)).toEqual([
      pinnedActions.checkout,
      pinnedActions.setupNode,
      pinnedActions.uploadArtifact,
    ]);
    expect(actionRefs(coverage.jobs['coverage-classifier'])).toEqual([
      pinnedActions.checkout,
      pinnedActions.pathsFilter,
    ]);
    expect(actionRefs(coverage.jobs['vitest-coverage-shard'])).toEqual([
      pinnedActions.checkout,
      pinnedActions.setupNode,
      pinnedActions.cache,
      pinnedActions.uploadArtifact,
    ]);
    expect(actionRefs(coverage.jobs['vitest-coverage'])).toEqual([
      pinnedActions.checkout,
      pinnedActions.setupNode,
      pinnedActions.downloadArtifact,
      pinnedActions.codecov,
    ]);
    expect(actionRefs(release.jobs['release-please'])).toEqual([pinnedActions.releasePlease]);
    expect(actionRefs(release.jobs['release-pr'])).toEqual([pinnedActions.releasePlease]);
    expect(actionRefs(release.jobs.publish)).toEqual([pinnedActions.checkout]);
    expect(actionRefs(release.jobs['release-assets'])).toEqual([
      pinnedActions.checkout,
      pinnedActions.checkout,
      pinnedActions.setupNode,
    ]);
  });
});

describe('release safety boundary', () => {
  test('only a successful automatic draft upload can reach publication', () => {
    const { publish, 'release-assets': assets } = release.jobs;
    expect(publish.needs).toEqual(['release-please', 'release-assets']);
    expect(publish.if).toBe(
      "success() && github.event_name == 'push' && needs.release-please.outputs.release_created == 'true'"
    );
    expect(publish.permissions).toEqual({ contents: 'write', actions: 'read' });
    expect(publish.steps[0].with['persist-credentials']).toBe(false);
    expect(publish.steps.at(-1).run).toBe('node tools/check-release-readiness.mjs publish');
    expect(publish.steps.at(-1).env).toMatchObject({
      DRAFT_ID: '${{ needs.release-please.outputs.draft_id }}',
      RELEASE_SHA: '${{ needs.release-please.outputs.sha }}',
      TAG_NAME: '${{ needs.release-please.outputs.tag_name }}',
      ZIP_DIGEST: '${{ needs.release-assets.outputs.digest }}',
    });
    expect(assets.env.DRAFT_ID).toBe('${{ needs.release-please.outputs.draft_id }}');
    expect(assets.outputs.digest).toBe('${{ steps.upload.outputs.digest }}');
    expect(assets.steps.find(step => step.id === 'upload').run).toContain('sha256sum');
  });

  test('發布仍由 release-please 管理，保留 manual dispatch 與 always guard', () => {
    const preflight = release.jobs['release-preflight'];
    expect(actionRefs(preflight)).toEqual([pinnedActions.checkout]);
    const checkout = preflight.steps.find(step => step.uses === pinnedActions.checkout);
    expect(checkout.with['persist-credentials']).toBe(false);
    expect(release.jobs['release-please'].needs).toBe('release-preflight');
    expect(preflight.permissions).toEqual({
      actions: 'read',
      contents: 'read',
      issues: 'read',
      'pull-requests': 'read',
    });
    expect(runs(preflight)).toContain('check-release-readiness.mjs preflight');
    expect(release.jobs['release-please'].outputs.sha).toBe('${{ steps.release.outputs.sha }}');
    expect(release.jobs['release-please'].if).toBe("${{ github.event_name == 'push' }}");
    const assets = release.jobs['release-assets'];
    expect(assets.steps.find(step => step.id === 'source').run).toContain(
      'node tools/check-release-readiness.mjs source >> "$GITHUB_OUTPUT"'
    );
    expect(assets.needs).toBe('release-please');
    expect(assets.if.replace(/\s+/gu, ' ').trim()).toBe(
      'always() && !cancelled() && ' +
        "((needs.release-please.result == 'success' && needs.release-please.outputs.release_created == 'true') || " +
        "(github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'))"
    );
    const checkouts = assets.steps.filter(step => step.uses === pinnedActions.checkout);
    expect(checkouts[1].with.ref).toBe('${{ steps.source.outputs.sha }}');
    expect(checkouts.every(step => step.with['persist-credentials'] === false)).toBe(true);
    expect(release.env).toBeUndefined();
    expect(setup(assets).with['node-version']).toBe('26.x');
    expect(assets.steps.find(step => step.name === 'Upgrade npm').run).toBe(
      'npm install -g npm@11.8.0 --ignore-scripts'
    );
    expect(assets.steps.find(step => step.name === 'Install dependencies').run).toBe(
      'npm ci --ignore-scripts'
    );
    const generator = assets.steps.find(step => step.name === '產生正式版 build.js');
    expect(generator.env).toEqual({
      PROD_SERVER_URL: '${{ secrets.PROD_SERVER_URL }}',
      PROD_CLIENT_ID: '${{ secrets.PROD_CLIENT_ID }}',
      EXTENSION_API_KEY: '${{ secrets.EXTENSION_API_KEY }}',
    });
    expect(generator.run).toContain(
      'if [ -z "$PROD_SERVER_URL" ] || [ -z "$PROD_CLIENT_ID" ] || [ -z "$EXTENSION_API_KEY" ]; then'
    );
    expect(generator.run).toContain('exit 1');
    const names = [
      'Build production bundle',
      'Package Extension',
      'Verify Release Package Surface',
      'Verify Release Artifact Size',
      'Upload Release Artifact',
    ];
    const positions = names.map(name => assets.steps.findIndex(step => step.name === name));
    expect(
      positions.every(
        (position, index) => position >= 0 && (index === 0 || position > positions[index - 1])
      )
    ).toBe(true);
    for (const name of names)
      expect(assets.steps.find(step => step.name === name).if).toBeUndefined();
    expect(runs(assets)).toContain(
      './tools/package-extension.sh "$TAG_NAME" --unpacked-dir=".tmp/release-extension"'
    );
    expect(runs(assets)).toContain(
      'node tools/check-extension-package-surface.mjs --unpacked-dir=".tmp/release-extension"'
    );
    const size = assets.steps.find(step => step.name === 'Verify Release Artifact Size').run;
    expect(size).toContain('--mode=hard');
    expect(size).toContain('--scope=package');
    const upload = assets.steps.find(step => step.name === 'Upload Release Artifact');
    expect(assets.env.TAG_NAME).toBe(
      '${{ needs.release-please.outputs.tag_name || inputs.tag_name }}'
    );
    expect(upload.env.ZIP_FILE).toBe('${{ steps.package.outputs.zip_path }}');
    expect(upload.run).toContain('gh release upload "$TAG_NAME" "$ZIP_FILE"');
    expect(upload.run).not.toContain('--clobber');
    const verify = upload.run.indexOf('check-release-readiness.mjs" verify');
    expect(verify).toBeGreaterThan(-1);
    expect(upload.run.indexOf('gh release upload')).toBeGreaterThan(verify);
  });
});

describe('release generator 在目前 Node runtime 的隔離演練', () => {
  const step = release.jobs['release-assets'].steps.find(
    item => item.name === '產生正式版 build.js'
  );
  const generator = step.run.match(/cat <<'SCRIPT' > \/tmp\/gen-env\.js\n([\s\S]*?)\nSCRIPT/)[1];
  const template = read('scripts/config/env/build.example.js');
  let fixture;
  beforeEach(() => {
    fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'node26-release-'));
    fs.mkdirSync(path.join(fixture, 'scripts/config/env'), { recursive: true });
    fs.writeFileSync(path.join(fixture, 'scripts/config/env/build.example.js'), template);
    fs.writeFileSync(path.join(fixture, 'generator.cjs'), generator);
  });
  afterEach(() => fs.rmSync(fixture, { recursive: true, force: true }));
  const execute = (overrides = {}) =>
    spawnSync(process.execPath, [path.join(fixture, 'generator.cjs')], {
      cwd: fixture,
      encoding: 'utf8',
      timeout: 10000,
      env: {
        PROD_SERVER_URL: 'https://example.invalid',
        PROD_CLIENT_ID: 'test-client',
        EXTENSION_API_KEY: 'test-key',
        ...overrides,
      },
    });

  test('產出啟用 account／OAuth、必填合成值與 frozen BUILD_ENV', () => {
    const result = execute();
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    const source = fs.readFileSync(path.join(fixture, 'scripts/config/env/build.js'), 'utf8');
    const context = vm.createContext({});
    vm.runInContext(`${source.replace(/^export /gm, '')}\nglobalThis.result = BUILD_ENV`, context);
    expect(context.result).toMatchObject({
      ENABLE_ACCOUNT: true,
      ENABLE_OAUTH: true,
      OAUTH_SERVER_URL: 'https://example.invalid',
      OAUTH_CLIENT_ID: 'test-client',
      EXTENSION_API_KEY: 'test-key',
    });
    expect(Object.isFrozen(context.result)).toBe(true);
  });

  test.each(['PROD_SERVER_URL', 'PROD_CLIENT_ID', 'EXTENSION_API_KEY'])(
    '缺少 %s 必須失敗',
    field => {
      const result = execute({ [field]: '' });
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain(`缺少必要值：${field}`);
    }
  );

  test('拒絕非 HTTPS URL', () => {
    const result = execute({ PROD_SERVER_URL: 'http://example.invalid' });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('必須使用 https:');
  });

  test('template placeholder 缺失時失敗', () => {
    fs.writeFileSync(
      path.join(fixture, 'scripts/config/env/build.example.js'),
      template.replace('ENABLE_OAUTH: false', 'ENABLE_OAUTH: true')
    );
    const result = execute();
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('找不到替換目標：ENABLE_OAUTH');
  });
});
