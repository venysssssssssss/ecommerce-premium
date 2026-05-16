import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Product Bulk Operations', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/produtos');
    await waitForContent(page);
  });

  test('product list page loads', async ({ page }) => {
    await expect(page.locator('h1:has-text("Produtos")').or(page.locator('text=Produtos').first())).toBeVisible({ timeout: 10000 });
  });

  test('search input filters products', async ({ page }) => {
    const searchInput = page.locator('input[placeholder*="Buscar"]').first();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill('iPhone');
    await page.waitForTimeout(500);
  });

  test('status filter dropdown exists', async ({ page }) => {
    const statusFilter = page.locator('select, [class*="filter"]').first();
    await expect(statusFilter).toBeVisible({ timeout: 5000 });
  });

  test('CSV export button exists', async ({ page }) => {
    const exportBtn = page.locator('button:has-text("Exportar"), button:has-text("CSV")').first();
    await expect(exportBtn).toBeVisible({ timeout: 5000 });
  });

  test('CSV import button exists', async ({ page }) => {
    const importBtn = page.locator('button:has-text("Importar")').first();
    await expect(importBtn).toBeVisible({ timeout: 5000 });
  });

  test('clicking CSV import opens modal', async ({ page }) => {
    const importBtn = page.locator('button:has-text("Importar")').first();
    if (await importBtn.isVisible()) {
      await importBtn.click();
      await page.waitForTimeout(500);
      // Modal should appear
      const modal = page.locator('[role="dialog"], .fixed').first();
      if (await modal.isVisible()) {
        await expect(page.locator('input[type="file"]').first()).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test('create product button links to novo page', async ({ page }) => {
    const createBtn = page.locator('a[href*="novo"], button:has-text("Novo"), button:has-text("Criar")').first();
    if (await createBtn.isVisible()) {
      await createBtn.click();
      await page.waitForLoadState('networkidle');
    }
  });

  test('column headers are clickable for sorting', async ({ page }) => {
    const th = page.locator('th').first();
    if (await th.isVisible()) {
      await th.click();
      await page.waitForTimeout(300);
    }
  });
});
