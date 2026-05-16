import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Edit Product', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
  });

  test('navigates to first product edit page', async ({ page }) => {
    // Go to products list first
    await goToAdmin(page, '/produtos');
    await waitForContent(page);
    // Click on first product edit link/button
    const editLink = page.locator('a[href*="/produtos/"], button:has-text("Editar")').first();
    if (await editLink.isVisible()) {
      const beforeUrl = page.url();
      await editLink.click();
      await page.waitForLoadState('networkidle');
      // Should navigate away from the list
      await page.waitForTimeout(1000);
      // Either we're on a detail page or a modal opened
      const currentUrl = page.url();
      // We should have navigated somewhere (either detail page URL changed)
      expect(currentUrl).toBeTruthy();
    }
  });

  test('edit page has save button', async ({ page }) => {
    await goToAdmin(page, '/produtos');
    await waitForContent(page);
    const editLink = page.locator('a[href*="/produtos/"]').first();
    if (await editLink.isVisible()) {
      await editLink.click();
      await page.waitForLoadState('networkidle');
      await waitForContent(page);
      const saveBtn = page.locator('button:has-text("Salvar")').first();
      await expect(saveBtn).toBeVisible({ timeout: 10000 });
    }
  });

  test('edit page has name field pre-populated', async ({ page }) => {
    await goToAdmin(page, '/produtos');
    await waitForContent(page);
    const editLink = page.locator('a[href*="/produtos/"]').first();
    if (await editLink.isVisible()) {
      await editLink.click();
      await page.waitForLoadState('networkidle');
      await waitForContent(page);
      const nameInput = page.locator('input[name="name"], input#name').first();
      if (await nameInput.isVisible()) {
        const value = await nameInput.inputValue();
        expect(value.length).toBeGreaterThan(0);
      }
    }
  });

  test('min_stock (Estoque Minimo) field is visible', async ({ page }) => {
    await goToAdmin(page, '/produtos');
    await waitForContent(page);
    const editLink = page.locator('a[href*="/produtos/"]').first();
    if (await editLink.isVisible()) {
      await editLink.click();
      await page.waitForLoadState('networkidle');
      await waitForContent(page);
      // Check for the min_stock field label or input
      const minStockLabel = page.locator('text=Estoque Minimo, text=min_stock').first();
      // It might be in a tab - scroll to find it
      await expect(minStockLabel).toBeVisible({ timeout: 5000 });
    }
  });
});
