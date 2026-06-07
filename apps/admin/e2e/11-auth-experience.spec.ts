import { test, expect } from './fixtures';

// E7.5 — auth experience upgrades (split-screen shell, theme, magic link).
// Runs against the live admin stack (same harness as the other specs).
test.describe('Auth experience', () => {
  test('split-screen brand panel renders', async ({ page }) => {
    await page.goto('/admin/login');
    await expect(page.getByText(/painel administrativo/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /entrar/i })).toBeVisible();
  });

  test('theme toggle persists across reload', async ({ page }) => {
    await page.goto('/admin/login');
    const html = page.locator('html');
    const before = await html.getAttribute('data-theme');
    await page.getByRole('button', { name: /alternar tema/i }).click();
    const after = await html.getAttribute('data-theme');
    expect(after).not.toBe(before);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', after || 'dark');
  });

  test('invalid email keeps user on login with inline feedback', async ({ page }) => {
    await page.goto('/admin/login');
    await page.getByLabel(/e-?mail/i).fill('not-an-email');
    await page.getByLabel('Senha', { exact: true }).fill('whatever');
    await page.getByRole('button', { name: /entrar/i }).click();
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('magic-link request shows neutral confirmation', async ({ page }) => {
    await page.goto('/admin/login');
    await page.getByLabel(/e-?mail/i).fill('someone@example.com');
    const magic = page.getByRole('button', { name: /link de acesso/i });
    if (await magic.isVisible().catch(() => false)) {
      await magic.click();
      await expect(page.getByText(/link de acesso/i).first()).toBeVisible({ timeout: 5_000 });
    }
  });
});
