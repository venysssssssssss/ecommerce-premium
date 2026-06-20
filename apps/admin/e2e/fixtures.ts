import { test as base, type Page } from '@playwright/test';

export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@fastshopping.com.br';
export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@2026!';

export async function login(page: Page) {
  // Skip the first-run onboarding wizard so its modal doesn't intercept clicks.
  await page.addInitScript(() => {
    localStorage.setItem('fastshopping-onboarding-dismissed', 'true');
    localStorage.setItem(
      'fastshopping_tours_completed',
      JSON.stringify(['first-access', 'create-product', 'manage-order', 'configure-payment'])
    );
  });
  await page.goto('/admin/login');
  await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
  await page.getByLabel('Senha', { exact: true }).fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /entrar|login/i }).click();
  await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 10_000 });
}

export const test = base.extend<{ authedPage: Page }>({
  authedPage: async ({ page }, use) => {
    await login(page);
    await use(page);
  },
});

export { expect } from '@playwright/test';
