import { test, expect } from '@playwright/test';

test.describe('RBAC denied', () => {
  test('viewer cannot access produtos page', async ({ page }) => {
    // Login as viewer if E2E_VIEWER credentials exist, else skip
    const email = process.env.E2E_VIEWER_EMAIL;
    const password = process.env.E2E_VIEWER_PASSWORD;
    if (!email || !password) {
      test.skip();
      return;
    }
    await page.goto('/admin/login');
    await page.getByLabel(/e-?mail/i).fill(email);
    await page.getByLabel('Senha', { exact: true }).fill(password);
    await page.getByRole('button', { name: /entrar|login/i }).click();
    await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 10_000 });
    await page.goto('/admin/produtos');
    await expect(page).toHaveURL(/403/);
  });
});
