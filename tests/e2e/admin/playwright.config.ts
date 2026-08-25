import { defineConfig, devices } from '@playwright/test';
import { join } from 'path';

// Unified admin E2E config — covers BOTH admin suites:
//   - tests/e2e/admin/*.spec.ts  (granular per-section coverage)
//   - apps/admin/e2e/*.spec.ts   (numbered end-to-end journeys)
// Previously two separate configs (tests/e2e/admin + apps/admin) raced for
// the same dev server; one config, two projects, no duplication.
export default defineConfig({
  timeout: 60000,
  expect: { timeout: 15000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? 'html' : 'list',
  use: {
    baseURL: 'http://localhost:3001/admin',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    extraHTTPHeaders: {
      // CSRFTokenMiddleware (apps/api/src/main.py) requires this on POSTs.
      'X-Requested-With': 'XMLHttpRequest',
    },
  },
  projects: [
    { name: 'admin-granular', testDir: '.', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'admin-journeys',
      testDir: join(__dirname, '../../../apps/admin/e2e'),
      testMatch: /.*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
