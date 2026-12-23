/** @vitest-environment node */

import { execFileSync } from 'node:child_process';
import { assertBackgroundBundleSafety } from '../../../../rollup/plugins/assertBackgroundBundleSafety.mjs';
import { assertSingleIifeBundle } from '../../../../rollup/plugins/assertSingleIifeBundle.mjs';
import { parseAst } from 'rollup/parseAst';

const configs = JSON.parse(
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
  import configs from './rollup/all.config.mjs';
  console.log(JSON.stringify(configs.map(({ input, output, plugins }) =>
    ({ input, output, plugins: plugins.map(plugin => plugin.name) }))));
`,
    ],
    { encoding: 'utf8', env: { ...process.env, NODE_ENV: 'production' } }
  )
);

test('Background 與 Pages 分開建置，Pages 不提升間接匯入', () => {
  expect(configs).toHaveLength(5);
  const worker = configs.find(config => config.input === 'scripts/background.js');
  const pages = configs.find(config => config.output.dir === 'dist/pages');
  expect(worker.output).toMatchObject({ file: 'dist/scripts/background.js', format: 'es' });
  expect(worker.plugins).toContain('assert-background-bundle-safety');
  expect(pages.output).toMatchObject({ format: 'es', hoistTransitiveImports: false });
  expect(Object.keys(pages.input).sort()).toEqual([
    'auth',
    'onboarding',
    'options',
    'popup',
    'sidepanel',
    'update-notification',
  ]);
  expect(pages.plugins).toContain('assert-page-bundle-boundaries');
});

test.each([
  ['scripts/content/index.js', 'dist/content.bundle.js'],
  ['scripts/performance/preloader.js', 'dist/preloader.js'],
  ['scripts/legacy/MigrationExecutor.js', 'dist/migration-executor.js'],
])('%s 必須輸出固定路徑的單檔 IIFE', (input, file) => {
  const config = configs.find(entry => entry.input === input);
  expect(config.output).toMatchObject({ file, format: 'iife', inlineDynamicImports: true });
  expect(config.plugins).toContain('assert-single-iife-bundle');
});

test('production migration IIFE preserves its named global export contract', () => {
  const migration = configs.find(
    entry => entry.input === 'scripts/legacy/MigrationExecutor.js'
  );
  expect(migration.output).toMatchObject({
    name: 'MigrationExecutor',
    exports: 'named',
  });
  expect(migration.plugins).toContain('terser');
});

const context = {
  parse: parseAst,
  error(message) {
    throw new Error(message);
  },
};

function chunk(code, extra = {}) {
  return {
    type: 'chunk',
    isEntry: true,
    code,
    imports: [],
    dynamicImports: [],
    modules: {},
    ...extra,
  };
}

function checkWorker(code, extra = {}) {
  assertBackgroundBundleSafety().generateBundle.call(
    context,
    { format: 'es' },
    { 'background.js': chunk(code, extra) }
  );
}

test.each([
  'window.location',
  'typeof document',
  'globalThis.window',
  'const { document: doc } = globalThis',
  '({ window: w } = self)',
  'new class { title = document.title }',
  'new class { constructor(){ window.init() } }',
  'self["document"]',
  '(() => document.title)()',
  'function init(){window.location} init()',
  'const init = () => window.location; init()',
  'boot(); function boot(){init()} function init(){document.title}',
  'function boot(){const init = () => document.title; init()} boot()',
  'const init = function(){window.location}; const boot = init; boot()',
  'const boot = init; function init(){document.title} boot()',
  'function Init(){document.title} new Init()',
  'let flag = true; flag = false; flag || globalThis.window',
  'const flag = true; function init(flag){flag || document.title} init(false)',
  'const flag = true; function init({flag}){flag || document.title} init({flag:false})',
  'const flag = true; function init(flag=false){flag || document.title} init()',
  'const flag = true; {const {flag} = input; flag || document.title}',
  'const flag = true; try {throw false} catch (flag) {flag || document.title}',
  'const flag = true; for (const flag of flags) flag || document.title',
  'const flag = false; flag || globalThis.window',
  'const flag = unknown; flag || globalThis.window',
  'const flag = true; flag || import(path)',
  'class Example { static x = document; }',
  'function later(){return import(path)}',
  'globalThis.__UNIT_TESTING__',
  'globalThis.__backgroundLifecycleTestSurface',
  '/* TEST_EXPOSURE_START */',
])('Background 拒絕 %s', code => {
  expect(() => checkWorker(code)).toThrow(/background.js/);
});

test.each([
  'const isBackgroundBuild = true === true; const isBackground = isBackgroundBuild || (enabled && globalThis.window === undefined)',
  'const flag = true; if (enabled && (flag || globalThis.self || globalThis.window)) log()',
  'const flag = false; flag && document.title',
  'function inject(){document.title} register(inject)',
  'function init(){window.location} function boot(init){init()} boot(() => {})',
  'function init(){if (again) init()} init()',
])('Background 允許短路或延後執行的程式碼 %s', code => {
  expect(() => checkWorker(code)).not.toThrow();
});

test('拒絕外部依賴與重新命名後仍保留的測試模組', () => {
  expect(() => checkWorker('', { imports: ['../pages/shared/x.js'] })).toThrow(/background.js/);
  expect(() =>
    checkWorker('', {
      modules: {
        '/repo/scripts/background/backgroundLifecycleTestSurface.js': { renderedLength: 20 },
      },
    })
  ).toThrow(/TestSurface/);
});

test('允許注入函數中的 DOM 與一般屬性名稱', () => {
  expect(() =>
    checkWorker(
      'const {document: doc} = tab; const payload = {window: tab.document, func: () => document.title};'
    )
  ).not.toThrow();
});

test('IIFE 拒絕拆檔、錯誤格式、外部依賴及殘留的非字面 import()', () => {
  const guard = assertSingleIifeBundle('content.bundle.js');
  const file = 'content.bundle.js';
  const valid = { [file]: chunk('(() => {})()') };
  function check(bundle, options = {}) {
    guard.generateBundle.call(
      context,
      { format: 'iife', inlineDynamicImports: true, ...options },
      bundle
    );
  }
  expect(() => check(valid)).not.toThrow();
  const modules = {
    [process.cwd() + '/scripts/content/index.js']: {},
    '/vendor/node_modules/example/pages/parser.js': {},
  };
  expect(() => check({ [file]: chunk('', { modules }) })).not.toThrow();
  expect(() => check(valid, { format: 'es' })).toThrow(/content.bundle/);
  expect(() => check(valid, { inlineDynamicImports: false })).toThrow(/content.bundle/);
  expect(() => check({ 'other.js': chunk('') })).toThrow(/content.bundle/);
  expect(() => check({ ...valid, 'other.js': chunk('') })).toThrow(/content.bundle/);
  expect(() => check({ [file]: chunk('', { imports: ['external'] }) })).toThrow(/content.bundle/);
  expect(() => check({ [file]: chunk('function later(){import(url)}') })).toThrow(/content.bundle/);
});

test.each(['scripts/background/service.js', 'scripts/background.js', 'pages/options/options.js'])(
  'IIFE 禁止已內嵌的 %s',
  id => {
    const guard = assertSingleIifeBundle('content.bundle.js');
    const entry = chunk('(() => {})()', {
      modules: { [process.cwd() + '/' + id]: { renderedLength: 10 } },
    });
    expect(() =>
      guard.generateBundle.call(
        context,
        { format: 'iife', inlineDynamicImports: true },
        { 'content.bundle.js': entry }
      )
    ).toThrow(id);
  }
);
