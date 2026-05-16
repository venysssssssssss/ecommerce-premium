import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/');
    await waitForContent(page);
  });

  test('shows KPIs and page title', async ({ page }) => {
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 10000 });
    // KPI cards should be visible
    const kpiSection = page.locator('text=Faturamento').first();
    await expect(kpiSection).toBeVisible({ timeout: 10000 });
  });

  test('displays revenue chart (Recharts SVG)', async ({ page }) => {
    await expect(page.locator('.recharts-responsive-container, .recharts-surface').first()).toBeVisible({ timeout: 10000 });
  });

  test('shows recent orders section', async ({ page }) => {
    await expect(page.locator('text=Últimos pedidos').first()).toBeVisible({ timeout: 10000 });
  });

  test('period filter buttons are visible', async ({ page }) => {
    for (const label of ['7d', '30d', '90d']) {
      await expect(page.locator(`button:has-text("${label}")`).first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('export CSV button is visible', async ({ page }) => {
    await expect(page.locator('button[title="Exportar CSV"], button:has-text("Exportar")').first()).toBeVisible({ timeout: 5000 });
  });
});
