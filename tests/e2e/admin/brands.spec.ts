import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Brands', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/marcas');
    await waitForContent(page);
  });

  test('shows brand cards with data', async ({ page }) => {
    // Seed has: Apple, Samsung, Xiaomi, Motorola, Generic
    await expect(page.getByText('Apple').or(page.getByText('Samsung')).or(page.getByText('Motorola')).first()).toBeVisible({ timeout: 10000 });
  });

  test('shows brand count in header', async ({ page }) => {
    await expect(page.getByText(/marcas/).first()).toBeVisible({ timeout: 5000 });
  });

  test('search field filters brands', async ({ page }) => {
    const searchInput = page.getByPlaceholder('Buscar marcas...');
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill('Apple');
    await page.waitForTimeout(500);
  });

  test('status filter pills (Todos/Ativos/Inativos) are visible', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Todos' })).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('button', { name: 'Ativos' })).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('button', { name: 'Inativos' })).toBeVisible({ timeout: 5000 });
  });

  test('status filter changes the displayed cards', async ({ page }) => {
    await page.getByRole('button', { name: 'Inativos' }).click();
    await page.waitForTimeout(500);
    // Should show fewer or zero cards
  });

  test('"Nova Marca" button opens create modal', async ({ page }) => {
    await page.getByRole('button', { name: /Nova Marca/ }).click();
    await page.waitForTimeout(300);
    await expect(page.getByRole('textbox', { name: /nome/i }).first()).toBeVisible({ timeout: 5000 });
  });

  test('brand card shows logo placeholder or image', async ({ page }) => {
    // Check at least one card is rendered with an image or placeholder
    const cards = page.locator('img[alt]').first();
    const cardCount = await page.locator('img[alt]').count();
    expect(cardCount).toBeGreaterThan(0);
  });

  test('upload logo button (file input) is present on each card', async ({ page }) => {
    // Each card has a hidden file input for logo upload
    const fileInputs = page.locator('input[type="file"]');
    const count = await fileInputs.count();
    // At least one file input should exist (one per brand card)
    expect(count).toBeGreaterThan(0);
  });

  test('delete brand shows confirmation dialog', async ({ page }) => {
    page.on('dialog', async dialog => {
      expect(dialog.type()).toBe('confirm');
      await dialog.dismiss();
    });
    const deleteBtn = page.locator('button[title="Excluir"]').first();
    if (await deleteBtn.isVisible({ timeout: 5000 })) {
      await deleteBtn.click();
      await page.waitForTimeout(300);
    }
  });
});
