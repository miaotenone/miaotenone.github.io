import { defineConfig } from '@playwright/test';

const origin = 'http://127.0.0.1:4381';
const baseURL = origin + (process.env.BASE_PATH || '/').replace(/\/?$/, '/');
// Hosted runners render WebGL with SwiftShader; give slower camera checks room.
const renderBudget = process.env.CI ? 3 : 1;

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 180_000 * renderBudget,
  expect: { timeout: 30_000 },
  outputDir: 'node_modules/.cache/playwright-results',
  webServer: {
    timeout: 180_000,
    // Keep Astro's one-off preview in the foreground for Playwright to manage.
    command: 'npm run build && npm run preview -- --ignore-lock --host 127.0.0.1 --port 4381',
    url: baseURL + 'search.json',
  },
  use: { baseURL, serviceWorkers: 'block', launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
});
