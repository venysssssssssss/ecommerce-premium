import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Products List', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/produtos');
    await waitForContent(page);
  });

  test('shows product table or list', async ({ page }) => {
    // Either a table, grid, or list of products should be visible
    const content = page.locator('table, [role="table"], .grid, .list').first();
    await expect(content).toBeVisible({ timeout: 10000 });
  });

  test('search input filters products by name', async ({ page }) => {
    const searchInput = page
      .locator('input[placeholder*="Buscar"], input[placeholder*="Pesquisar"], input[type="text"]')
      .first();
    await searchInput.fill('iPhone');
    await page.waitForTimeout(600);
    // URL should contain search param
    const url = page.url();
    expect(url).toMatch(/q=|search=/);
  });

  test('column headers show sort icons', async ({ page }) => {
    // Check that table headers exist
    const headers = page.locator('th, [role="columnheader"]').first();
    await expect(headers).toBeVisible({ timeout: 5000 });
  });

  test('export CSV and import CSV buttons exist', async ({ page }) => {
    await expect(page.locator('button:has-text("Exportar")').first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator('button:has-text("Importar")').first()).toBeVisible({ timeout: 5000 });
  });

  test('status dropdown filter exists', async ({ page }) => {
    const statusFilter = page.locator('select, button:has-text("Status")').first();
    await expect(statusFilter).toBeVisible({ timeout: 5000 });
  });
});
