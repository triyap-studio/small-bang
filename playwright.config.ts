import { defineConfig, devices } from '@playwright/test';

const slow = !!process.env.CI;
const port = process.env.PORT ?? '8797';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: slow ? 1 : 3,
  retries: 0,
  reporter: 'list',
  timeout: slow ? 120_000 : 30_000,
  use: { baseURL: `http://localhost:${port}`, actionTimeout: 10_000, screenshot: 'only-on-failure', launchOptions: { args: ['--mute-audio'] } },
  webServer: { command: 'node scripts/e2e-server.ts', env: { PORT: port }, url: `http://localhost:${port}`, reuseExistingServer: false },
  projects: [{ name: 'computer', use: { ...devices['Desktop Chrome'] } }],
});
