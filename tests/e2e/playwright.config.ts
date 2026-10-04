import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'fs';
import { join } from 'path';

const repoRoot = join(__dirname, '../..');
// Local dev uses the project venv; CI installs into system python.
const venvUvicorn = join(repoRoot, 'apps/api/.venv/bin/uvicorn');
// Ponytail: a API roda no host mas o .env do repo aponta MEILI_HOST/REDIS_*
// para hostnames da rede docker ("meilisearch"/"redis"), que não resolvem
// fora dele — e o retry de DNS travava requests por ~40-60s (o beforeAll dos
// specs estourava os 30s no login/criação de produto). Força localhost:
// falha rápida (fail-open) sem os containers, ou funciona de verdade com
// `docker compose up` no ar. Fora do Playwright (make dev-docker) o .env
// segue valendo pois lá a API roda dentro da rede.
const uvicornEnv =
  'MEILI_HOST=http://localhost:7700 REDIS_URL=redis://localhost:6379/0 ' +
  'REDIS_CACHE_URL=redis://localhost:6379/1 REDIS_QUEUE_URL=redis://localhost:6379/2';
const uvicornCmd = existsSync(venvUvicorn)
  ? `${uvicornEnv} ${venvUvicorn} apps.api.src.main:app`
  : `${uvicornEnv} python -m uvicorn apps.api.src.main:app`;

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
    // Sandbox proxies terminate TLS with a private CA the bundled chromium
    // does not trust; without this the WhatsApp popup spec fails on
    // net::ERR_CERT_AUTHORITY_INVALID before any assertion runs.
    ignoreHTTPSErrors: true,
    trace: 'on-first-retry',
    extraHTTPHeaders: {
      'X-Store-Slug': process.env.NEXT_PUBLIC_STORE_SLUG || 'fast-shopping',
      // API CSRFTokenMiddleware (apps/api/src/main.py) rejects non-safe methods
      // without this header; browser flows send it via apiRequest, raw request
      // fixtures must too or cart/checkout POSTs 403 csrf.invalid.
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
  webServer: [
    {
      command: 'npm run dev',
      url: 'http://localhost:3000',
      reuseExistingServer: !process.env.CI,
      cwd: '../../apps/storefront',
      timeout: 120000,
    },
    {
      // API readiness gate: specs POST to :8000 (cart/checkout). Without this,
      // the suite races API boot and fails with ECONNREFUSED / csrf-adjacent 403s.
      command: `${uvicornCmd} --host 0.0.0.0 --port 8000`,
      url: 'http://localhost:8000/ready',
      reuseExistingServer: !process.env.CI,
      cwd: repoRoot,
      timeout: 120000,
    },
  ],
});
