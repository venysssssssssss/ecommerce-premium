import { test, expect, ADMIN_EMAIL, ADMIN_PASSWORD } from './fixtures';

test.describe('Login flow', () => {
  test('rejects invalid credentials', async ({ page }) => {
    await page.goto('/admin/login');
    await page.getByLabel(/e-?mail/i).fill('wrong@test.com');
    await page.getByLabel('Senha', { exact: true }).fill('badpass');
    await page.getByRole('button', { name: /entrar|login/i }).click();
    await expect(page.getByText(/inv[aá]lid|incorret|erro/i).first()).toBeVisible({ timeout: 5_000 });
  });

  test('logs in and lands on dashboard', async ({ page }) => {
    await page.goto('/admin/login');
    await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
    await page.getByLabel('Senha', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /entrar|login/i }).click();
    await expect(page).toHaveURL(/\/admin(?!\/login)/, { timeout: 10_000 });
    await expect(page.getByRole('navigation').first()).toBeVisible();
  });

  test('forgot password link navigates', async ({ page }) => {
    await page.goto('/admin/login');
    await page.getByRole('link', { name: /esque.*senha|forgot/i }).click();
    await expect(page).toHaveURL(/\/login\/forgot/);
  });
});
