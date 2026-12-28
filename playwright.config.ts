import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
import { getDeployment } from './deployment.mjs';

const port = Number(process.env.TEST_PORT || 4351);
const baseURL = `http://127.0.0.1:${port}${getDeployment().base}`;
const executablePath =
  process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  timeout: 90_000,
  expect: { timeout: 12_000 },
  workers: 2,
  reporter: 'list',
  use: {
    baseURL,
    locale: 'zh-CN',
    reducedMotion: 'reduce',
    viewport: { width: 1366, height: 880 },
    launchOptions: { executablePath },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run preview -- --ignore-lock --host 127.0.0.1 --port ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
