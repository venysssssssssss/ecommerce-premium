import { defineConfig, devices } from '@playwright/test';

// Visual regression — run in ISOLATION against a freshly seeded DB:
//   (cd apps/api && python -m src.scripts.seed) && \
//   npx playwright test --config tests/e2e/playwright.visual.config.ts
//
// Full-page snapshots of client-rendered, data-dependent pages (PDP/PLP) are only
// reproducible when no other spec mutates product data, hence the dedicated config.
export default defineConfig({
  testDir: '.',
  testMatch: 'sprint11-visual-a11y.spec.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: 'list',
  timeout: 120_000,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    extraHTTPHeaders: {
      'X-Store-Slug': process.env.NEXT_PUBLIC_STORE_SLUG || 'fast-shopping',
    },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    cwd: '../../apps/storefront',
    timeout: 120000,
  },
});
