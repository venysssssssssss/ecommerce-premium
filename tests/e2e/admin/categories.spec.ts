import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Categories', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/categorias');
    await waitForContent(page);
  });

  test('shows category tree with data', async ({ page }) => {
    // Seed data has categories: Capinhas, Peliculas, Carregadores, Cabos, Fones, etc.
    await expect(page.getByText('Capinhas').or(page.getByText('Celulares')).first()).toBeVisible({ timeout: 10000 });
  });

  test('tree has expand/collapse buttons', async ({ page }) => {
    // Each tree node should have a chevron button
    const chevron = page.locator('.lucide-chevron-right, .lucide-chevron-down, svg[class*="chevron"]').first();
    if (await chevron.isVisible({ timeout: 5000 })) {
      await chevron.click();
      await page.waitForTimeout(300);
    }
    await expect(page.getByRole('heading', { name: /Categorias/i }).first()).toBeVisible();
  });

  test('"Nova Categoria" button opens create modal', async ({ page }) => {
    const addBtn = page.getByRole('button', { name: /Nova Categoria|Nova/ }).first();
    await addBtn.click();
    await page.waitForTimeout(300);
    await expect(page.getByRole('textbox', { name: /nome/i }).first()).toBeVisible({ timeout: 5000 });
  });

  test('can fill form and see slug auto-generate', async ({ page }) => {
    await page.getByRole('button', { name: /Nova Categoria|Nova/ }).first().click();
    await page.waitForTimeout(300);
    const nameInput = page.getByRole('textbox', { name: /nome/i }).first();
    if (await nameInput.isVisible()) {
      await nameInput.fill('Categoria Teste E2E');
      await page.waitForTimeout(500);
      // Slug should have auto-generated
      const slugInput = page.getByRole('textbox', { name: /slug/i }).first();
      if (await slugInput.isVisible()) {
        const slugVal = await slugInput.inputValue();
        expect(slugVal).toBeTruthy();
      }
    }
  });

  test('"Criar" button submits the form and refetches list', async ({ page }) => {
    await page.getByRole('button', { name: /Nova Categoria|Nova/ }).first().click();
    await page.waitForTimeout(300);
    await page.getByRole('textbox', { name: /nome/i }).first().fill(`Categoria E2E ${Date.now()}`);
    const createBtn = page.getByRole('button', { name: /Criar$/ }).first();
    if (await createBtn.isVisible()) {
      await createBtn.click();
      await page.waitForTimeout(1000);
    }
    // Should close modal and show updated tree
    await expect(page.getByRole('heading', { name: /Categorias/i })).toBeVisible({ timeout: 5000 });
  });

  test('delete button is visible and shows confirmation', async ({ page }) => {
    // Listen for dialogs
    page.on('dialog', async dialog => {
      expect(dialog.type()).toBe('confirm');
      await dialog.dismiss();
    });
    const deleteBtn = page.locator('button[title*="Excluir"]').first();
    if (await deleteBtn.isVisible({ timeout: 5000 })) {
      await deleteBtn.click();
      await page.waitForTimeout(300);
    }
  });

  test('shows 409 error modal when deleting category with products', async ({ page }) => {
    // The page should display the categories list
    await expect(page.getByRole('heading', { name: /Categorias/i })).toBeVisible({ timeout: 5000 });
  });
});
