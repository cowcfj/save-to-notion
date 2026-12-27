import { configDefaults, defineConfig } from 'vitest/config';

// 整合分支 feat/vitest-cutover 逐波擴張探索範圍，Wave 4 接入剩餘契約測試。
const vmBackgroundTests = [
  'tests/vitest-infra/backgroundVmEnv.vitest.test.mjs',
  'tests/unit/background.test.cjs',
  'tests/unit/background/extension-lifecycle.test.cjs',
  'tests/native-esm/background/background-extension-lifecycle.native-esm.test.mjs',
  'tests/native-esm/background/background-lifecycle-depth.native-esm.test.mjs',
  'tests/native-esm/background/background-lifecycle.native-esm.test.mjs',
  'tests/native-esm/background/background-tab-listeners.native-esm.test.mjs',
  'tests/native-esm/background/background-vm-context.native-esm.test.mjs',
];

const wave2aTests = [
  'tests/unit/auth/**/*.test.js',
  'tests/unit/drive*.test.js',
  'tests/unit/destinations/**/*.test.js',
  'tests/unit/config/**/*.test.js',
  'tests/unit/utils/**/*.test.js',
  'tests/unit/imageExtraction/**/*.test.js',
  'tests/unit/imageUtils*.test.js',
  'tests/unit/logger*.test.js',
  'tests/unit/pageComplexityDetector.test.js',
  'tests/unit/performance/**/*.test.js',
  'tests/unit/legacy/**/*.test.js',
  'tests/unit/security/**/*.test.js',
  'tests/unit/helpers/**/*.test.js',
  'tests/unit/utils.dateFormat.test.js',
];

const wave2bTests = [
  'tests/unit/options/**/*.test.js',
  'tests/unit/sidepanel/**/*.test.js',
  'tests/unit/onboarding/**/*.test.js',
  'tests/unit/popup.test.js',
  'tests/unit/content/**/*.test.js',
  'tests/integration/background/**/*.test.js',
  'tests/integration/content/**/*.test.js',
  'tests/integration/highlighter.integration.test.js',
];

const wave2cTests = [
  'tests/unit/background/**/*.test.js',
  'tests/unit/background.imageUtils.test.js',
];

const wave2dTests = ['tests/unit/highlighter/**/*.test.js'];

const wave3Tests = [
  'tests/native-esm/**/*.native-esm.test.mjs',
  'tests/unit/native-default/**/*.{test,spec}.{js,mjs,cjs}',
  'tests/integration/native-default/**/*.{test,spec}.{js,mjs,cjs}',
  'tests/unit/incumbent/**/*.{test,spec}.{js,mjs,cjs}',
  'tests/integration/incumbent/**/*.{test,spec}.{js,mjs,cjs}',
  'tests/contract/**/*.test.{js,mjs}',
];

const coverageExclude = [
  'scripts/config/index.js', // 純 re-export barrel file
  'scripts/config/extension/**/*.js', // extension-only 純常量配置與 re-export
  'scripts/config/env/build.example.js', // build-time template; not browser runtime source coverage
  'scripts/postinstall.js', // Node lifecycle tooling, not browser V8 source coverage
  // Toolbar 鏈在 prod bundle 經 DCE guard 移除，僅供 legacy unit test 載入
  'scripts/highlighter/ui/Toolbar.js',
  'scripts/highlighter/ui/ToolbarRuntime.js',
  'scripts/highlighter/ui/ToolbarState.js',
  'scripts/highlighter/ui/ToolbarUI.js',
  'scripts/highlighter/ui/styles/toolbarStyles.js',
  'scripts/highlighter/ui/components/ColorPicker.js',
  'scripts/highlighter/ui/components/ToolbarContainer.js',
  'scripts/**/*.test.js',
  'scripts/**/*.spec.js',
];

const parsedMaxWorkers = Number.parseInt(process.env.VITEST_MAX_WORKERS ?? '', 10);
const maxWorkers = Number.isInteger(parsedMaxWorkers) && parsedMaxWorkers > 0 ? parsedMaxWorkers : 4;
const coverageReporters = process.env.CI
  ? ['text', 'json', 'lcov']
  : ['text', 'json', 'lcov', 'html'];
const coverageThresholds = {
  branches: 70,
  functions: 80,
  lines: 80,
  statements: 80,
  'scripts/background/**/*.js': {
    branches: 75,
    functions: 85,
    lines: 85,
    statements: 85,
  },
  'scripts/sync/**/*.js': {
    branches: 75,
    functions: 85,
    lines: 85,
    statements: 85,
  },
  'scripts/content/**/*.js': {
    branches: 75,
    functions: 85,
    lines: 85,
    statements: 85,
  },
};

export default defineConfig({
  cacheDir: '.tmp/vitest-cache',
  test: {
    maxWorkers,
    testTimeout: 10000,
    restoreMocks: true,
    taskTitleValueFormatTruncate: 0,
    forceRerunTriggers: [
      '**/vitest.config.*',
      '**/tests/vitest.setup.*',
      '**/scripts/background.js',
      '**/scripts/config/env/**',
      '**/tools/merge-vitest-coverage.mjs',
      '**/tools/check-release-pr.mjs',
      '**/tools/check-release-readiness.mjs',
      '**/rollup/**',
      '**/.github/actions/setup-ci-runtime/action.yml',
      '**/.github/workflows/{ci,coverage-gate,release-please,pr-title-check,branch-protection}.yml',
      '**/vitest.shard.config.mjs',
      '**/package.json',
      '**/package-lock.json',
      '**/codecov.yml',
      '**/sonar-project.properties',
      '**/release-please-config.json',
      '**/eslint.config.mjs',
    ],
    coverage: {
      provider: 'v8',
      include: ['scripts/**/*.js', 'pages/**/*.js'],
      exclude: coverageExclude,
      reporter: coverageReporters,
      reportsDirectory: 'coverage/native-esm',
      thresholds: coverageThresholds,
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'default',
          include: [
            'tests/vitest-infra/**/*.vitest.test.mjs',
            ...wave2aTests,
            ...wave2bTests,
            ...wave2cTests,
            ...wave2dTests,
            ...wave3Tests,
          ],
          exclude: [...configDefaults.exclude, ...vmBackgroundTests],
          globals: true,
          environment: 'jsdom',
          environmentOptions: {
            jsdom: {
              url: 'https://notion-chrome.test/',
            },
          },
          setupFiles: ['./tests/vitest.setup.mjs'],
        },
      },
      {
        extends: true,
        test: {
          name: 'background-vm',
          include: vmBackgroundTests,
          globals: true,
          pool: 'vmForks',
          execArgv: ['--experimental-vm-modules'],
          environment: './tests/native-esm/background/VitestBackgroundVmEnvironment.mjs',
          environmentOptions: {
            jsdom: {
              url: 'https://notion-chrome.test/',
            },
          },
          setupFiles: ['./tests/vitest.setup.mjs'],
        },
      },
    ],
  },
});
