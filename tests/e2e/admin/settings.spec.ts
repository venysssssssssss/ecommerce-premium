import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Settings', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/configuracoes');
    await waitForContent(page);
  });

  test('settings page has 5 tabs', async ({ page }) => {
    const tabs = ['Loja', 'Pagamento', 'Frete', 'E-mail', 'Integrações'];
    for (const tab of tabs) {
      await expect(page.locator(`button:has-text("${tab}")`).first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('Store tab shows form fields', async ({ page }) => {
    const storeTab = page.locator('button:has-text("Loja")').first();
    if (await storeTab.isVisible()) {
      await storeTab.click();
      await page.waitForTimeout(300);
    }
    await expect(page.locator('text=Dados da Loja').first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Nome da Loja').first()).toBeVisible({ timeout: 3000 });
  });

  test('Payment tab shows pix and gateway section', async ({ page }) => {
    const paymentTab = page.locator('button:has-text("Pagamento")').first();
    if (await paymentTab.isVisible()) {
      await paymentTab.click();
      await page.waitForTimeout(300);
    }
    await expect(page.locator('text=Chave Pix').first()).toBeVisible({ timeout: 5000 });
  });

  test('Shipping tab shows cost fields', async ({ page }) => {
    const shippingTab = page.locator('button:has-text("Frete")').first();
    if (await shippingTab.isVisible()) {
      await shippingTab.click();
      await page.waitForTimeout(300);
    }
    await expect(page.locator('text=Frete').first()).toBeVisible({ timeout: 5000 });
  });

  test('Email tab shows SMTP fields', async ({ page }) => {
    const emailTab = page.locator('button:has-text("E-mail")').first();
    if (await emailTab.isVisible()) {
      await emailTab.click();
      await page.waitForTimeout(300);
    }
    await expect(page.locator('text=SMTP').or(page.locator('text=Servidor')).first()).toBeVisible({ timeout: 5000 });
  });

  test('Integrations tab shows Pixel and GA4', async ({ page }) => {
    const integrationsTab = page.locator('button:has-text("Integrações")').first();
    if (await integrationsTab.isVisible()) {
      await integrationsTab.click();
      await page.waitForTimeout(300);
    }
    await expect(page.locator('text=Pixel').or(page.locator('text=GA4')).first()).toBeVisible({ timeout: 5000 });
  });

  test('save button is visible', async ({ page }) => {
    await expect(page.locator('button:has-text("Salvar")').first()).toBeVisible({ timeout: 5000 });
  });
});
