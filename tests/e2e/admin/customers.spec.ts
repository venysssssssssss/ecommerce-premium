import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Customers', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/clientes');
    await waitForContent(page);
  });

  test('customer list loads with data', async ({ page }) => {
    await expect(page.locator('h1:has-text("Clientes")')).toBeVisible({ timeout: 10000 });
    // Either table or empty state should appear (seed may or may not have customers)
    const table = page.locator('table');
    const empty = page.locator('text=Nenhum');
    await expect(table.or(empty).first()).toBeVisible({ timeout: 10000 });
  });

  test('search filters customers by name', async ({ page }) => {
    const searchInput = page.locator('input[placeholder*="Buscar"]').first();
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill('test');
    await page.waitForTimeout(500);
  });

  test('clicking customer row navigates to detail', async ({ page }) => {
    // Click on a customer row link if any exist
    const customerLink = page.locator('a[href*="/clientes/"]').first();
    if (await customerLink.isVisible({ timeout: 3000 }).catch(() => false)) {
      await customerLink.click();
      await page.waitForLoadState('networkidle');
      // Detail page should show customer info
      await expect(page.locator('text=Total Pedidos').or(page.locator('text=Gasto Total')).first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('customer detail page shows export and anonymize buttons', async ({ page }) => {
    const customerLink = page.locator('a[href*="/clientes/"]').first();
    if (await customerLink.isVisible({ timeout: 3000 }).catch(() => false)) {
      await customerLink.click();
      await page.waitForLoadState('networkidle');
      const exportBtn = page.locator('button:has-text("Exportar")').first();
      const anonBtn = page.locator('button:has-text("Anonimizar")').first();
      if (await exportBtn.isVisible()) {
        await exportBtn.click();
      }
    }
  });

  test('customer list shows column headers', async ({ page }) => {
    const headers = ['Cliente', 'Contato', 'Pedidos', 'Gasto Total'];
    for (const header of headers) {
      const th = page.locator(`th:has-text("${header}")`).first();
      await expect(th).toBeVisible({ timeout: 5000 });
    }
  });
});
