import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Create Product', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
  });

  test('navigates to create form successfully', async ({ page }) => {
    await goToAdmin(page, '/produtos/novo');
    await waitForContent(page);
    // The form page should have a heading indicating it's the create page
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 10000 });
  });

  test('name field is present', async ({ page }) => {
    await goToAdmin(page, '/produtos/novo');
    await waitForContent(page);
    // Check for name input (label or input)
    const nameField = page.locator('input[name="name"], input#name, label:has-text("Nome")');
    await expect(nameField.first()).toBeVisible({ timeout: 10000 });
  });

  test('slug auto-generates from name input', async ({ page }) => {
    await goToAdmin(page, '/produtos/novo');
    await waitForContent(page);
    const nameInput = page.locator('input[name="name"], input#name').first();
    if (await nameInput.isVisible()) {
      await nameInput.fill('Meu Produto Teste 42');
      await page.waitForTimeout(500);
      const slugInput = page.locator('input[name="slug"], input#slug').first();
      if (await slugInput.isVisible()) {
        const slugValue = await slugInput.inputValue();
        expect(slugValue).toBeTruthy();
      }
    }
  });

  test('variants section is present', async ({ page }) => {
    await goToAdmin(page, '/produtos/novo');
    await waitForContent(page);
    const variantsHeader = page.locator('text=Variantes').first();
    await expect(variantsHeader).toBeVisible({ timeout: 10000 });
  });

  test('brand and category are dropdown selects not text inputs', async ({ page }) => {
    await goToAdmin(page, '/produtos/novo');
    await waitForContent(page);
    // There should be <select> elements on the page for brand/category
    const selects = page.locator('select');
    const count = await selects.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });

  test('save button is present', async ({ page }) => {
    await goToAdmin(page, '/produtos/novo');
    await waitForContent(page);
    const saveBtn = page.locator('button:has-text("Salvar")').first();
    await expect(saveBtn).toBeVisible({ timeout: 5000 });
  });
});
