import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:4381';
const baseURL = origin + (process.env.BASE_PATH || '/').replace(/\/?$/, '/');

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  outputDir: 'node_modules/.cache/playwright-results',
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4381',
    url: baseURL + 'search.json',
  },
  use: { baseURL, launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
});
