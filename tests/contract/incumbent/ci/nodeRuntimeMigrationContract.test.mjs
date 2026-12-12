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
const coverage = workflow('coverage-gate');
const release = workflow('release-please');
const candidate = coverage.jobs['node26-compatibility'];
const runs = job => job.steps.map(step => step.run || '').join('\n');
const setup = job => job.steps.find(step => step.uses?.startsWith('actions/setup-node@'));

describe('Node 26 migration Phase A', () => {
  test('正式 jobs 保留 Node 24，candidate 使用 Node 26 且不能繞過 approval', () => {
    expect(workflow('ci').jobs.test.strategy.matrix['node-version']).toEqual(['24.x']);
    expect(setup(coverage.jobs['jest-coverage']).with['node-version']).toBe('24.x');
    expect(setup(release.jobs['release-assets']).with['node-version']).toBe('24.x');
    expect(candidate).toBeDefined();
    expect(candidate.name).toBe('Node 26 Compatibility');
    expect(candidate.needs).toBe('coverage-classifier');
    expect(candidate.if).toBe(coverage.jobs['jest-coverage'].if);
    expect(candidate.environment).toEqual(coverage.jobs['jest-coverage'].environment);
    expect(candidate.permissions).toEqual({ contents: 'read' });
    expect(candidate['runs-on']).toBe('ubuntu-latest');
    expect(candidate['timeout-minutes']).toBe(30);
    expect(candidate['continue-on-error']).toBeUndefined();
  });

  test('candidate 冷安裝固定 npm，沒有 runtime cache 或 Codecov 權限', () => {
    expect(candidate).toBeDefined();
    expect(setup(candidate).with).toEqual({
      'node-version': '26.x',
      'package-manager-cache': false,
    });
    expect(candidate.steps.some(step => /actions\/cache|codecov/i.test(step.uses || ''))).toBe(
      false
    );
    const checkout = candidate.steps.find(step => step.uses?.startsWith('actions/checkout@'));
    expect(checkout.with['persist-credentials']).toBe(false);
    const source = runs(candidate);
    for (const command of [
      'test ! -d node_modules',
      'npm install -g npm@11.8.0 --ignore-scripts',
      'npm ci --ignore-scripts',
      'git diff --exit-code -- package.json package-lock.json',
    ]) {
      expect(source).toContain(command);
    }
    expect(candidate.env).toBeUndefined();
    expect(source).toContain('npm_config_cache=$RUNNER_TEMP/node26-npm-cache');
    expect(source).toContain('>> "$GITHUB_ENV"');
    expect(source).toContain('test ! -e "$npm_config_cache"');
    expect(source).toContain('process.versions.node.split');
    expect(source).toContain('11.8.0');
    expect(source).toContain('sha256sum package-lock.json');
    expect(candidate.steps.find(step => step.run === 'npm ci --ignore-scripts').env).toEqual({
      PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '1',
      PUPPETEER_SKIP_CHROMIUM_DOWNLOAD: 'true',
    });
    for (const step of candidate.steps) {
      expect(step['continue-on-error']).toBeUndefined();
      if (step.uses) {
        const [action] = step.uses.split('@');
        const existing = Object.values(workflow('ci').jobs)
          .flatMap(job => job.steps || [])
          .concat(coverage.jobs['jest-coverage'].steps);
        expect(
          existing.some(other => other.uses === step.uses && other.uses.startsWith(action))
        ).toBe(true);
      }
    }
  });

  test('candidate 實跑全量 correctness、coverage、build 與 package gates，保留失敗證據', () => {
    expect(candidate).toBeDefined();
    const source = runs(candidate);
    for (const command of [
      'npm test -- --ci --runInBand --json --outputFile=.tmp/node26-validation/swc.json',
      'npm run test:coverage',
      'npm run lint',
      'npm run build:prod',
      'node tools/check-message-boundaries.mjs --require-all',
      'bash tools/package-extension.sh ci-node26 --unpacked-dir=.tmp/ci-node26-extension',
      'node tools/check-extension-package-surface.mjs --unpacked-dir=.tmp/ci-node26-extension',
      'node tools/check-size-gates.mjs --mode=hard --scope=all --unpacked-dir=.tmp/ci-node26-extension --report-file=.tmp/node26-validation/size.json',
    ]) {
      expect(source).toContain(command);
      const step = candidate.steps.find(item => item.run === command);
      expect(step).toBeDefined();
      expect(step.if).toBeUndefined();
    }
    expect(source).not.toMatch(/\|\| true|--listTests|--passWithNoTests/);
    const collect = candidate.steps.find(step => step.name === '收集候選覆蓋率證據');
    expect(collect.if).toBe('always()');
    expect(collect.run).toContain('coverage/native-esm');
    const upload = candidate.steps.find(step => step.uses?.startsWith('actions/upload-artifact@'));
    expect(upload.if).toBe('always()');
    expect(upload.with.path).toBe('.tmp/node26-validation/');
    expect(upload.with.name).toContain('github.run_id');
    expect(upload.with.name).toContain('github.run_attempt');
    expect(upload.with['retention-days']).toBe(7);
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
