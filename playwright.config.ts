import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(process.env.CI);
const appPort = Number(process.env.E2E_APP_PORT || 4602);
const appUrl = `http://127.0.0.1:${appPort}`;

export default defineConfig({
  testDir: './e2e',
  outputDir: 'node_modules/.cache/tapebox-e2e/test-results',
  fullyParallel: true,
  forbidOnly: isCI,
  timeout: 20_000,
  retries: isCI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: appUrl,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'android',
      grepInvert: /@desktop/,
      use: {
        ...devices['Pixel 7'],
        browserName: 'chromium',
        launchOptions: {
          args: ['--mute-audio', '--autoplay-policy=user-gesture-required'],
        },
      },
    },
    {
      name: 'iphone',
      grepInvert: /@desktop/,
      use: {
        ...devices['iPhone 15'],
        browserName: 'webkit',
      },
    },
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        browserName: 'chromium',
        viewport: { width: 1280, height: 800 },
        launchOptions: {
          args: ['--mute-audio'],
        },
      },
    },
  ],
  webServer: [
    {
      command: 'node e2e/navidrome.ts',
      stderr: 'ignore',
      url: 'http://127.0.0.1:4601',
      timeout: 120_000,
      reuseExistingServer: false,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
    {
      command:
        'npx vite build --outDir node_modules/.cache/tapebox-e2e/dist && ' +
        `npx vite preview --outDir node_modules/.cache/tapebox-e2e/dist --host 127.0.0.1 --port ${appPort} --strictPort`,
      url: appUrl,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        VITE_NAVIDROME_URL: 'http://127.0.0.1:4600',
      },
    },
  ],
});
