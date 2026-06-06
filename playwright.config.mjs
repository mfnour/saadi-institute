import { defineConfig } from '@playwright/test';

const baseURL = process.env.SAADI_BASE_URL || 'http://127.0.0.1:8027';

const viewports = [
  ['desktop-1440', { width: 1440, height: 900 }],
  ['tablet-768', { width: 768, height: 1024 }],
  ['mobile-430', { width: 430, height: 932 }],
  ['mobile-390', { width: 390, height: 844 }],
  ['mobile-375', { width: 375, height: 812 }],
  ['mobile-320', { width: 320, height: 760 }]
];

export default defineConfig({
  testDir: 'tests/visual',
  timeout: 30000,
  outputDir: 'test-results',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }]
  ],
  use: {
    baseURL,
    browserName: 'chromium',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    actionTimeout: 10000,
    navigationTimeout: 15000
  },
  projects: viewports.map(([name, viewport]) => ({
    name,
    use: {
      browserName: 'chromium',
      viewport
    }
  }))
});
