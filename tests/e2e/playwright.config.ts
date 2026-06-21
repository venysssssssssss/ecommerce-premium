import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  // The admin-app E2E suite has its own config (tests/e2e/admin/playwright.config.ts):
  // it targets :3001 and is desktop-only. Don't sweep it into the storefront
  // chromium+mobile projects (admin UI is not phone-responsive).
  //
  // Visual regression (sprint11-visual-a11y) snapshots full-page, client-rendered,
  // data-dependent pages (PDP/PLP heights vary with product count + lazy images).
  // It is deterministic only against a pristine seed in isolation, so it runs via
  // its own config (playwright.visual.config.ts), not in the functional suite.
  testIgnore: ['admin/**', 'sprint11-visual-a11y.spec.ts'],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Backed by a single Next dev server + API. Parallel workers overload it and
  // starve the visual-regression capture (client-rendered PDP/checkout + full
  // screenshots), causing flaky a11y/screenshot failures. Run serially.
  workers: 1,
  reporter: 'html',
  timeout: 30000,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    extraHTTPHeaders: {
      'X-Store-Slug': process.env.NEXT_PUBLIC_STORE_SLUG || 'thuram-cell',
      // The real storefront client (apps/storefront/src/lib/api.ts) sends this on
      // every request; the API's CSRF middleware requires it on state-changing methods.
      'X-Requested-With': 'XMLHttpRequest',
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 5'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    cwd: '../../apps/storefront',
    timeout: 120000,
  },
});
