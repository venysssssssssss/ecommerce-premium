import { test, expect, ADMIN_EMAIL, ADMIN_PASSWORD } from './fixtures';

test.describe('Login flow', () => {
  test('rejects invalid credentials', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/e-?mail/i).fill('wrong@test.com');
    await page.getByLabel(/senha/i).fill('badpass');
    await page.getByRole('button', { name: /entrar|login/i }).click();
    await expect(page.getByText(/inválid|incorret|erro/i).first()).toBeVisible({ timeout: 5_000 });
  });

  test('logs in and lands on dashboard', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
    await page.getByLabel(/senha/i).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /entrar|login/i }).click();
    await expect(page).toHaveURL(/\/(?!login)/, { timeout: 10_000 });
    await expect(page.getByRole('navigation')).toBeVisible();
  });

  test('forgot password link navigates', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: /esqueci.*senha|forgot/i }).click();
    await expect(page).toHaveURL(/\/login\/forgot/);
  });
});
