import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';

const systemChrome = '/usr/bin/google-chrome';
const hasSystemChrome = fs.existsSync(systemChrome);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 },
        ...(hasSystemChrome ? { launchOptions: { executablePath: systemChrome } } : {}),
      },
    },
    // GUG-005: the same suites on Gecko and WebKit. Run one engine with --project=<name>.
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 720 } },
    },
    {
      name: 'webkit',
      // WebKit on Linux CI runs the game roughly 3× slower than Chromium; the full-story
      // playthrough needs more than the default 45 s there. Assertions are unchanged.
      timeout: 120_000,
      use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 720 } },
    },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
