import { test, expect } from '@playwright/test';
import { loginAs, clearAuth, goToAdmin } from './helpers';

test.describe('Authentication', () => {
  test('shows login page when unauthenticated', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login/, { timeout: 10000 });
  });

  test('email validation shows error for invalid email', async ({ page }) => {
    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    // Wait for client hydration - the login form title appears when React renders
    await expect(page.locator('text=Painel Administrativo')).toBeVisible({ timeout: 15000 });
    await page.fill('input#email', 'not-an-email');
    await page.fill('input#password', 'Admin@2026!');
    await page.click('button[type="submit"]');
    await expect(page.locator('text=Email inválido')).toBeVisible({ timeout: 5000 });
  });

  test('password minimum length validation', async ({ page }) => {
    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('text=Painel Administrativo')).toBeVisible({ timeout: 15000 });
    await page.fill('input#email', 'admin@fastshopping.com.br');
    await page.fill('input#password', '12');
    await page.click('button[type="submit"]');
    await expect(page.locator('text=Senha deve ter no mínimo 6 caracteres')).toBeVisible({ timeout: 5000 });
  });

  test('login via API and navigate to dashboard', async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/');
    await page.waitForLoadState('networkidle');
    // Should show sidebar navigation
    await expect(page.locator('nav').first()).toBeVisible({ timeout: 10000 });
  });
});
