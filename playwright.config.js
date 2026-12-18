import { defineConfig, devices } from '@playwright/test';

/**
 * See https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
    testDir: './tests/e2e',
    testIgnore: ['**/oauth-end-to-end.test.js'],
    /* 增加 CI 環境的超時時間 */
    timeout: process.env.CI ? 60000 : 30000,
    expect: {
        timeout: process.env.CI ? 10000 : 5000,
    },
    /* Run tests in files in parallel */
    fullyParallel: true,
    /* Fail the build on CI if you accidentally left test.only in the source code. */
    forbidOnly: Boolean(process.env.CI),
    /* Retry on CI only */
    retries: process.env.CI ? 2 : 0,
    /* Opt out of parallel tests on CI. */
    workers: process.env.CI ? 1 : undefined,
    /* Reporter to use. See https://playwright.dev/docs/test-reporters */
    reporter: 'html',
    /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
    use: {
        /* Base URL to use in actions like `await page.goto('/')`. */
        // baseURL: 'http://127.0.0.1:3000',

        /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
        trace: 'on-first-retry',
    },

    /* Configure projects for major browsers */
    projects: [
        {
            name: 'preflight',
            testMatch: ['**/specs/preflight.spec.js'],
            timeout: 120_000,
        },
        {
            name: 'chromium',
            dependencies: ['preflight'],
            testIgnore: ['**/perf/**', '**/preflight.spec.js'],
            use: { ...devices['Desktop Chrome'] },
        },
        {
            // Local-only timing baseline project.
            // Excluded from the default e2e run and from CI; invoke explicitly
            // with `npm run perf:e2e` (see package.json). Sequential + zero
            // retries to avoid contaminating timing samples.
            name: 'perf',
            testMatch: ['**/perf/**/*.spec.js'],
            timeout: 5 * 60_000,
            retries: 0,
            fullyParallel: false,
            workers: 1,
            use: { ...devices['Desktop Chrome'] },
        },
    ],
});
