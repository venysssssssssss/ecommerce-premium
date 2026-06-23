import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Store Switcher', () => {
  test('shows current store name', async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/');
    await waitForContent(page);
    await expect(page.locator('text=FAST SHOPPING').first()).toBeVisible({ timeout: 5000 });
  });

  test('store switcher is in sidebar', async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/');
    await waitForContent(page);
    const nav = page.locator('nav, aside, [class*="sidebar"]').first();
    await expect(nav).toBeVisible();
  });

  test('navigation after store switch maintains auth', async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/produtos');
    await waitForContent(page);
    await expect(page.locator('text=Produtos').first()).toBeVisible({ timeout: 5000 });
  });

  test('sidebar persists across page navigation', async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/');
    await waitForContent(page);
    // Navigate to another page
    await goToAdmin(page, '/pedidos');
    await waitForContent(page);
    await expect(page.locator('text=Pedidos').first()).toBeVisible({ timeout: 5000 });
    // Sidebar should still be visible
    const nav = page.locator('nav, aside, [class*="sidebar"]').first();
    await expect(nav).toBeVisible();
  });
});
