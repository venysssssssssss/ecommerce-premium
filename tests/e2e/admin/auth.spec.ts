import { test, expect } from '@playwright/test';
import { loginAs, clearAuth, goToAdmin } from './helpers';

test.describe('Authentication', () => {
  test('shows login page when unauthenticated', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
  });

  test('email validation shows error for invalid email', async ({ page }) => {
    await page.goto('/login');
    await page.waitForSelector('input[type="email"]', { timeout: 15000 });
    const submit = page.locator('button[type="submit"]');
    await page.fill('input[type="email"]', 'not-an-email');
    await page.fill('input[type="password"]', 'Admin@2026!');
    await submit.click();
    await expect(page.locator('text=Email inválido').first()).toBeVisible({ timeout: 5000 });
  });

  test('password minimum length validation', async ({ page }) => {
    await page.goto('/login');
    await page.waitForSelector('input[type="email"]', { timeout: 15000 });
    const submit = page.locator('button[type="submit"]');
    await page.fill('input[type="email"]', 'admin@thuramcell.com.br');
    await page.fill('input[type="password"]', '12');
    await submit.click();
    await expect(page.locator('text=Senha deve ter no mínimo 6 caracteres').first()).toBeVisible({ timeout: 5000 });
  });

  test('login via API and navigate to dashboard', async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/');
    await page.waitForLoadState('networkidle');
    // Should show sidebar navigation
    await expect(page.locator('nav').first()).toBeVisible({ timeout: 10000 });
  });
});
