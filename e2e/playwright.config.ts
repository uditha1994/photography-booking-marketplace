import { defineConfig, devices } from '@playwright/test';
import { API_PORT, apiEnv, WEB_PORT, WEB_URL, webEnv } from './environment.js';

/**
 * Runs the built API and web app against a fresh database. Build first with
 * `pnpm build`, and start PostgreSQL and storage with `pnpm db:up`.
 */
export default defineConfig({
  testDir: 'tests',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 60_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /layout/ },
  ],
  webServer: [
    {
      command: 'pnpm exec tsx prepare.ts && pnpm --filter @pbm/api start',
      url: `http://localhost:${API_PORT}/health`,
      env: apiEnv,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `pnpm --filter @pbm/web exec next start --port ${WEB_PORT}`,
      url: WEB_URL,
      env: webEnv,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
