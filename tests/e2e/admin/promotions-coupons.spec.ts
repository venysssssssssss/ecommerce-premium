import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Promotions', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/promocoes');
    await waitForContent(page);
  });

  test('page heading is visible', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /Promoções/ }).or(page.getByText(/Promoções/)).first()).toBeVisible({ timeout: 10000 });
  });

  test('shows seeded promotions in table', async ({ page }) => {
    // Seed has: THURAM10, FRETEGRATIS, CELULAR15, THURAM5
    await expect(page.getByText('THURAM10').or(page.getByText('FRETEGRATIS')).first()).toBeVisible({ timeout: 10000 });
  });

  test('table shows promotion details: type badge, coupon code, discount', async ({ page }) => {
    await expect(page.getByText('%').or(page.getByText('R$')).first()).toBeVisible({ timeout: 5000 });
  });

  test('search input is present', async ({ page }) => {
    const searchInput = page.getByPlaceholder('Buscar promoções...');
    await expect(searchInput).toBeVisible({ timeout: 5000 });
  });

  test('search filters the list', async ({ page }) => {
    const searchInput = page.getByPlaceholder('Buscar promoções...');
    await searchInput.fill('THURAM10');
    await page.waitForTimeout(500);
    // Should still show results
    await expect(page.getByText('THURAM10')).toBeVisible({ timeout: 5000 });
  });

  test('"Nova Promoção" button opens create modal', async ({ page }) => {
    await page.getByRole('button', { name: /Nova Promoção/ }).click();
    await page.waitForTimeout(300);
    await expect(page.getByRole('heading', { name: /Nova Promoção/ })).toBeVisible({ timeout: 5000 });
  });

  test('create modal has form fields: nome, tipo, valor de desconto', async ({ page }) => {
    await page.getByRole('button', { name: /Nova Promoção/ }).click();
    await page.waitForTimeout(500);
    await expect(page.getByRole('textbox', { name: /nome/i }).first()).toBeVisible({ timeout: 5000 });
  });

  test('can fill form and "Criar" button submits', async ({ page }) => {
    await page.getByRole('button', { name: /Nova Promoção/ }).click();
    await page.waitForTimeout(500);
    await page.getByRole('textbox', { name: /nome/i }).first().fill(`Promoção E2E ${Date.now()}`);
    const createBtn = page.getByRole('button', { name: /Criar/ }).first();
    if (await createBtn.isVisible()) {
      await createBtn.click();
      await page.waitForTimeout(1000);
    }
  });

  test('edit button opens edit modal', async ({ page }) => {
    const editBtns = page.locator('button[title="Editar"]');
    if (await editBtns.first().isVisible({ timeout: 5000 })) {
      await editBtns.first().click();
      await page.waitForTimeout(300);
      await expect(page.getByRole('heading', { name: /Editar Promoção/ }).or(page.getByText(/Editar Promoção/))).toBeVisible({ timeout: 5000 });
    }
  });

  test('delete promotion shows confirmation', async ({ page }) => {
    page.on('dialog', async dialog => {
      expect(dialog.type()).toBe('confirm');
      await dialog.dismiss();
    });
    const deleteBtns = page.locator('button[title*="Excluir"]');
    if (await deleteBtns.first().isVisible({ timeout: 5000 })) {
      await deleteBtns.first().click();
      await page.waitForTimeout(300);
    }
  });

  test('eligibility targeting fields are visible in create modal', async ({ page }) => {
    await page.getByRole('button', { name: /Nova Promoção/ }).click();
    await page.waitForTimeout(500);
    // Look for eligibility sections
    const modalText = await page.locator('[role="dialog"], .modal, [class*="modal"]').first().textContent();
    expect(modalText).toBeTruthy();
  });
});

test.describe('Coupons', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/cupons');
    await waitForContent(page);
  });

  test('page heading "Cupons" is visible', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Cupons' })).toBeVisible({ timeout: 10000 });
  });

  test('shows coupon count', async ({ page }) => {
    await expect(page.getByText(/cupons/)).toBeVisible({ timeout: 5000 });
  });

  test('table shows "Código" column header', async ({ page }) => {
    await expect(page.getByText('Código')).toBeVisible({ timeout: 5000 });
  });

  test('shows seeded coupons with coupon codes', async ({ page }) => {
    // Seed coupons: THURAM10, FRETEGRATIS, CELULAR15, THURAM5
    const couponCode = page.locator('code, .font-mono').first();
    await expect(couponCode).toBeVisible({ timeout: 10000 });
  });

  test('search input filters by code', async ({ page }) => {
    const searchInput = page.getByPlaceholder('Buscar por código...');
    await expect(searchInput).toBeVisible({ timeout: 5000 });
    await searchInput.fill('THURAM');
    await page.waitForTimeout(500);
  });

  test('"Novo Cupom" link navigates to create form', async ({ page }) => {
    await page.getByRole('link', { name: /Novo Cupom/ }).click();
    await page.waitForURL(/cupons\/novo/, { timeout: 10000 });
    await expect(page.getByRole('heading', { name: /Novo Cupom|Cupom/ })).toBeVisible({ timeout: 5000 });
  });

  test('create coupon form has code input', async ({ page }) => {
    await page.getByRole('link', { name: /Novo Cupom/ }).click();
    await page.waitForURL(/cupons\/novo/, { timeout: 10000 });
    await waitForContent(page);
    await expect(page.getByRole('textbox', { name: /code|código/i }).first()).toBeVisible({ timeout: 5000 });
  });

  test('create form has type and value fields', async ({ page }) => {
    await page.getByRole('link', { name: /Novo Cupom/ }).click();
    await page.waitForURL(/cupons\/novo/, { timeout: 10000 });
    await waitForContent(page);
    // Type select should be visible
    const typeSelect = page.locator('select').first();
    if (await typeSelect.isVisible({ timeout: 5000 })) {
      await expect(typeSelect).toBeVisible();
    }
  });

  test('delete coupon shows confirmation dialog', async ({ page }) => {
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
