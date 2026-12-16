import { configDefaults, defineConfig } from 'vitest/config';

const vmBackgroundTests = [
  'tests/native-esm/background/background-vm-context.native-esm.test.mjs',
  'tests/native-esm/background/background-extension-lifecycle.native-esm.test.mjs',
  'tests/native-esm/background/background-lifecycle.native-esm.test.mjs',
  'tests/native-esm/background/background-lifecycle-depth.native-esm.test.mjs',
  'tests/native-esm/background/background-tab-listeners.native-esm.test.mjs',
  'tests/unit/background/extension-lifecycle.test.cjs',
  'tests/unit/background.test.cjs',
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
  'scripts/highlighter/ui/components/MiniIcon.js',
  'scripts/highlighter/ui/components/ToolbarContainer.js',
  'scripts/**/*.test.js',
  'scripts/**/*.spec.js',
];

export default defineConfig({
  cacheDir: '.tmp/vitest-cache',
  test: {
    maxWorkers: 4,
    testTimeout: 10000,
    restoreMocks: true,
    taskTitleValueFormatTruncate: 0,
    forceRerunTriggers: [
      '**/vitest.config.*',
      '**/tests/vitest.setup.*',
      '**/scripts/background.js',
      '**/scripts/config/env/**',
      '**/tools/assert-native-esm-line-hits*.mjs',
      '**/rollup/**',
      '**/.github/workflows/{ci,coverage-gate,release-please}.yml',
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
      reporter: ['text', 'json', 'lcov', 'html'],
      reportsDirectory: 'coverage/native-esm',
      thresholds: {
        branches: 70,
        functions: 80,
        lines: 80,
        statements: 80,
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'default',
          include: ['tests/**/*.test.{js,mjs,cjs}'],
          exclude: [
            ...configDefaults.exclude,
            'tests/e2e/**',
            'tests/manual/**',
            ...vmBackgroundTests,
          ],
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
