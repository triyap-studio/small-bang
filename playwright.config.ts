import { defineConfig, devices } from '@playwright/test';

const slow = !!process.env.CI;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: slow ? 1 : 3,
  retries: 0,
  reporter: 'list',
  timeout: slow ? 240_000 : 90_000,
  use: { screenshot: 'only-on-failure', launchOptions: { args: ['--mute-audio'] } },
  projects: [{ name: 'computer', use: { ...devices['Desktop Chrome'] } }],
});
