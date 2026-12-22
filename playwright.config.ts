import { defineConfig, devices, type ReporterDescription } from '@playwright/test';
import type { Options } from './src/fixtures/test';
import 'dotenv/config';

const isCI = !!process.env.CI;

// One seed for the whole run, set here so every worker shares it. Rerun with the same
// FAKER_SEED to get the same emails, cards and ZIP codes.
process.env.FAKER_SEED ||= String(Math.floor(Math.random() * 1_000_000));

// GitHub Actions: annotations on the run page, a blob to merge with the other jobs' blobs
// (named after the job, so they can share a folder), and raw Allure results.
// Locally: a list in the terminal, the HTML report, and the JSON that `npm run dashboard` reads.
const reporter: ReporterDescription[] = process.env.GITHUB_ACTIONS
    ? [
          ['list'],
          ['github'],
          ['blob', { fileName: `report-${process.env.BLOB_NAME ?? 'local'}.zip` }],
          ['allure-playwright', { resultsDir: 'allure-results' }],
      ]
    : [
          ['list'],
          ['html', { open: 'never' }],
          ['json', { outputFile: 'test-results/results.json' }],
      ];

export default defineConfig<Options>({
    testDir: './tests',
    fullyParallel: true,
    forbidOnly: isCI,
    // One retry on CI shows a test that passes on the second try as "flaky" in the reports,
    // instead of hiding it or failing the build on the shop's built-in 5% payment failures.
    retries: isCI ? 1 : 0,
    workers: isCI ? 2 : undefined,
    timeout: 90_000,
    expect: { timeout: 10_000 },
    reporter,

    use: {
        baseURL: process.env.BASE_URL || 'https://weathershopper.pythonanywhere.com',
        mockWeather: ['true', '1'].includes(process.env.MOCK_WEATHER ?? ''),
        trace: 'retain-on-failure',
        screenshot: { mode: 'only-on-failure', fullPage: true },
        video: 'retain-on-failure',
    },

    projects: [
        // Pure logic, no browser: runs in a second, so a broken rule fails before the slow tests.
        { name: 'unit', testDir: './tests/unit' },
        {
            name: 'chromium',
            testIgnore: /unit\//,
            use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } },
        },
        {
            name: 'firefox',
            testIgnore: /unit\//,
            use: { ...devices['Desktop Firefox'], viewport: { width: 1920, height: 1080 } },
        },
        {
            // A phone: Stripe opens its form in a popup instead of an iframe here.
            name: 'webkit',
            testIgnore: /unit\//,
            use: {
                ...devices['iPhone 12'],
                // WebKit on Linux rejects the valid certificate of api.stripe.com ("Unacceptable
                // TLS certificate"); Chromium, Firefox and Safari accept it. See the README,
                // Troubleshooting. Only there, so macOS keeps checking certificates.
                ignoreHTTPSErrors: process.platform === 'linux',
            },
        },
    ],
});
