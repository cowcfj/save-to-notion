/** @jest-environment node */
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
const runs = job => job.steps.map(step => step.run || '').join('\n');
const setup = job => job.steps.find(step => step.uses?.startsWith('actions/setup-node@'));
const runtime = job => job.steps.find(step => step.id === 'runtime');
const actionRefs = job => job.steps.filter(step => step.uses).map(step => step.uses);

const pinnedActions = {
  checkout: 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
  pathsFilter: 'dorny/paths-filter@d1c1ffe0248fe513906c8e24db8ea791d46f8590',
  setupNode: 'actions/setup-node@6044e13b5dc448c55e2357c09f80417699197238',
  cache: 'actions/cache@55cc8345863c7cc4c66a329aec7e433d2d1c52a9',
  uploadArtifact: 'actions/upload-artifact@043fb46d1a93c77aae656e7c1c64a875d1fc6a0a',
  codecov: 'codecov/codecov-action@57e3a136b779b570ffcdbf80b3bdc90e7fab3de2',
  releasePlease: 'googleapis/release-please-action@45996ed1f6d02564a971a2fa1b5860e934307cf7',
};

describe('Node 26 migration Phase B', () => {
  test('final profile promotes every formal runner job and removes the candidate', () => {
    expect(ci.jobs.test.strategy.matrix['node-version']).toEqual(['26.x']);
    expect(setup(coverage.jobs['jest-coverage']).with['node-version']).toBe('26.x');
    expect(setup(release.jobs['release-assets']).with['node-version']).toBe('26.x');
    expect(coverage.jobs['node26-compatibility']).toBeUndefined();
  });

  test('formal jobs pin npm and expose only safe runtime metadata', () => {
    for (const job of [
      ci.jobs.test,
      coverage.jobs['jest-coverage'],
      release.jobs['release-assets'],
    ]) {
      const step = runtime(job);
      expect(step).toBeDefined();
      expect(step.run).toContain('process.versions.node');
      expect(step.run).toContain('process.versions.node.split');
      expect(step.run).toContain('NPM_VERSION="$(npm --version)"');
      expect(step.run).toContain('test "$NPM_VERSION" = \'11.8.0\'');
      expect(step.run).toContain('node-version=');
      expect(step.run).toContain('>> \"$GITHUB_OUTPUT\"');
      expect(step.run).not.toContain('printenv');
    }
    expect(runs(ci.jobs.test)).not.toContain('Node.js 24.x');
    expect(ci.jobs.test.steps.find(step => step.name === 'Node.js runtime check').id).toBe(
      'runtime'
    );
  });

  test('SWC and V8 Jest caches are isolated by lane, resolved Node version, and npm pin', () => {
    const swcCache = ci.jobs.test.steps.find(step => step.name === 'Cache jest transform output');
    expect(swcCache.with.path).toBe('.jest-cache');
    expect(swcCache.with.key).toContain(
      '${{ runner.os }}-jest-swc-${{ steps.runtime.outputs.node-version }}-npm11.8.0-'
    );
    expect(swcCache.with.key).toContain(
      "hashFiles('jest.config.js', 'jest.config.*.js', 'jest.native-default.config.js', 'jest.native-esm.config.js', 'package-lock.json')"
    );
    expect(swcCache.with['restore-keys']).toBe(
      '${{ runner.os }}-jest-swc-${{ steps.runtime.outputs.node-version }}-npm11.8.0-'
    );

    const v8Cache = coverage.jobs['jest-coverage'].steps.find(step =>
      step.uses?.startsWith('actions/cache@')
    );
    expect(v8Cache.with.path).toBe('.tmp/jest-cache-native-esm');
    expect(v8Cache.with.key).toContain(
      '${{ runner.os }}-jest-v8-${{ steps.runtime.outputs.node-version }}-npm11.8.0-'
    );
    expect(v8Cache.with.key).toContain(
      "hashFiles('jest.config.js', 'jest.config.*.js', 'jest.native-esm.config.js', 'package-lock.json')"
    );
    expect(v8Cache.with['restore-keys']).toBe(
      '${{ runner.os }}-jest-v8-${{ steps.runtime.outputs.node-version }}-npm11.8.0-'
    );
  });

  test('official coverage keeps its single producer and upload ownership', () => {
    expect(coverage.jobs['jest-coverage'].environment).toEqual({
      name: "${{ github.event_name == 'pull_request' && 'manual-heavy-gate' || 'coverage-auto' }}",
    });
    expect(
      Object.values(coverage.jobs)
        .flatMap(job => job.steps)
        .filter(step => step.run === 'npm run test:ci')
    ).toHaveLength(1);
    expect(
      Object.values(coverage.jobs)
        .flatMap(job => job.steps)
        .filter(step => step.uses?.startsWith('codecov/'))
    ).toHaveLength(1);
    expect(runs(coverage.jobs['jest-coverage'])).toContain('npm run test:ci');
    expect(runs(coverage.jobs['jest-coverage'])).not.toContain(
      'npm run test:coverage:native-esm:assert'
    );
  });

  test('formal jobs retain the pinned npm install and complete package gates', () => {
    for (const job of [
      ci.jobs.test,
      coverage.jobs['jest-coverage'],
      release.jobs['release-assets'],
    ]) {
      const source = runs(job);
      expect(source).toContain('npm install -g npm@11.8.0 --ignore-scripts');
      expect(source).toContain('npm ci --ignore-scripts');
    }
    const ciSource = runs(ci.jobs.test);
    for (const command of [
      'npm run build:prod',
      'node tools/check-message-boundaries.mjs --require-all',
      'bash tools/package-extension.sh "ci-current" --unpacked-dir="$CURRENT_UNPACKED_DIR"',
      'node tools/check-extension-package-surface.mjs --unpacked-dir="$CURRENT_UNPACKED_DIR"',
      'node tools/check-size-gates.mjs',
    ]) {
      expect(ciSource).toContain(command);
    }
    expect(
      ci.jobs.test.steps.find(step => step.name === 'Lint (non-blocking)')['continue-on-error']
    ).toBe(true);
  });

  test('formal jobs retain exact pinned actions and the approval boundary', () => {
    expect(ci.jobs.test.permissions).toEqual({ 'id-token': 'write', contents: 'read' });
    expect(coverage.jobs['jest-coverage'].permissions).toEqual({
      'id-token': 'write',
      contents: 'read',
    });
    expect(coverage.jobs['jest-coverage'].if).toBe(
      "needs.coverage-classifier.outputs.should-run == 'true'"
    );
    expect(actionRefs(ci.jobs.test)).toEqual([
      pinnedActions.checkout,
      pinnedActions.pathsFilter,
      pinnedActions.setupNode,
      pinnedActions.cache,
      pinnedActions.uploadArtifact,
      pinnedActions.uploadArtifact,
    ]);
    expect(actionRefs(coverage.jobs['coverage-classifier'])).toEqual([
      pinnedActions.checkout,
      pinnedActions.pathsFilter,
    ]);
    expect(actionRefs(coverage.jobs['jest-coverage'])).toEqual([
      pinnedActions.checkout,
      pinnedActions.setupNode,
      pinnedActions.cache,
      pinnedActions.codecov,
    ]);
    expect(actionRefs(release.jobs['release-please'])).toEqual([pinnedActions.releasePlease]);
    expect(actionRefs(release.jobs['release-assets'])).toEqual([
      pinnedActions.checkout,
      pinnedActions.setupNode,
    ]);
  });
});

describe('release safety boundary', () => {
  test('發布仍由 release-please 管理，保留 manual dispatch 與 always guard', () => {
    expect(release.jobs['release-please'].if).toBe("${{ github.event_name == 'push' }}");
    const assets = release.jobs['release-assets'];
    expect(assets.needs).toBe('release-please');
    expect(assets.if).toBe(
      "${{ always() && (needs.release-please.outputs.release_created == 'true' || github.event_name == 'workflow_dispatch') }}"
    );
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
    expect(upload.env.TAG_NAME).toBe(
      '${{ needs.release-please.outputs.tag_name || inputs.tag_name }}'
    );
    expect(upload.run).toContain('gh release upload "$TAG_NAME" "$ZIP_FILE" --clobber');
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
