import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/release', fullyParallel: false, workers: 1, timeout: 45000,
  expect: { timeout: 12000 }, retries: 0,
  reporter: [['list'], ['html', { outputFolder: '.local/release-report', open: 'never' }]],
  outputDir: '.local/release-results',
  use: { baseURL: 'http://127.0.0.1:3107', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: { command: 'node scripts/start.mjs', url: 'http://127.0.0.1:3107/api/health', env: { PORT: '3107' }, reuseExistingServer: false, timeout: 30000 },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'android', use: { ...devices['Pixel 7'], browserName: 'chromium' } },
    { name: 'iphone', use: { ...devices['iPhone 13'], browserName: 'webkit' } },
  ],
});
