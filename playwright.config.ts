import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  globalSetup: './tests/global-setup.ts',
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4177',
    channel: 'chromium',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 320, height: 720 } } },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4177 --strictPort',
    url: 'http://127.0.0.1:4177/',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
