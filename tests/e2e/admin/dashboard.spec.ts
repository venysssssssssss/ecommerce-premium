import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    const auth = await loginAs(page);
    console.log('Auth result:', JSON.stringify({ hasToken: !!auth.token, user: auth.user?.email || 'none' }));
    await goToAdmin(page, '/');
    await waitForContent(page);
  });

  test('shows KPIs and page title', async ({ page }) => {
    // Debug: check what page we're on
    const url = page.url();
    console.log('Current URL:', url);
    const bodyText = await page.locator('body').innerText().catch(() => 'FAILED');
    console.log('Body text (first 500):', bodyText.substring(0, 500));
    
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 10000 });
    const kpiSection = page.locator('text=Faturamento').first();
    await expect(kpiSection).toBeVisible({ timeout: 10000 });
  });

  test('displays revenue chart (Recharts SVG)', async ({ page }) => {
    await expect(page.locator('.recharts-responsive-container, .recharts-surface').first()).toBeVisible({ timeout: 10000 });
  });

  test('shows recent orders section', async ({ page }) => {
    await expect(page.locator('text=Pedidos Recentes').first()).toBeVisible({ timeout: 10000 });
  });

  test('period filter buttons are visible', async ({ page }) => {
    for (const label of ['7 dias', '30 dias', '90 dias']) {
      await expect(page.locator(`button:has-text("${label}")`).first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('export CSV button is visible', async ({ page }) => {
    await expect(page.locator('button[title="Exportar CSV"], button:has-text("Exportar")').first()).toBeVisible({ timeout: 5000 });
  });
});
