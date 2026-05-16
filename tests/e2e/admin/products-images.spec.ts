import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Product Images', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
  });

  test('image upload section is visible on edit page', async ({ page }) => {
    await goToAdmin(page, '/produtos');
    await waitForContent(page);
    const editLink = page.locator('a[href*="/produtos/"]').first();
    if (await editLink.isVisible()) {
      await editLink.click();
      await page.waitForLoadState('networkidle');
      await waitForContent(page);
      // Image section should be present (ImageUploader component)
      const imageSection = page.locator(
        'text=Imagens, text=Adicionar Imagem, text=Upload, input[type="file"]'
      ).first();
      await expect(imageSection).toBeVisible({ timeout: 10000 });
    }
  });

  test('product edit page loads without errors', async ({ page }) => {
    await goToAdmin(page, '/produtos');
    await waitForContent(page);
    const editLink = page.locator('a[href*="/produtos/"]').first();
    if (await editLink.isVisible()) {
      await editLink.click();
      await page.waitForLoadState('networkidle');
      await waitForContent(page);
      // Page should have rendered content, not an error state
      const errorState = page.locator('text=Erro ao carregar').first();
      await expect(errorState).not.toBeVisible({ timeout: 10000 });
    }
  });
});
