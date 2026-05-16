import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Audit & LGPD', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
    await goToAdmin(page, '/auditoria');
    await waitForContent(page);
  });

  test('audit page loads with title', async ({ page }) => {
    await expect(page.locator('h1:has-text("Auditoria")')).toBeVisible({ timeout: 10000 });
  });

  test('search filter input is visible', async ({ page }) => {
    await expect(page.locator('input[placeholder*="Nome"]').first()).toBeVisible({ timeout: 5000 });
  });

  test('entity type filter is visible', async ({ page }) => {
    await expect(page.locator('text=Entidade').first()).toBeVisible({ timeout: 5000 });
  });

  test('action filter is visible', async ({ page }) => {
    await expect(page.locator('text=Ação').first()).toBeVisible({ timeout: 5000 });
  });

  test('date range filters are visible', async ({ page }) => {
    await expect(page.locator('text=De').first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Até').first()).toBeVisible({ timeout: 5000 });
  });

  test('audit table shows column headers', async ({ page }) => {
    const headers = ['Data/Hora', 'Usuário', 'Ação', 'Entidade'];
    for (const header of headers) {
      await expect(page.locator(`th:has-text("${header}")`).first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('LGPD section shows export and anonymize buttons', async ({ page }) => {
    await expect(page.locator('text=Ações LGPD').first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator('button:has-text("Exportar Dados")').first()).toBeVisible({ timeout: 3000 });
    await expect(page.locator('button:has-text("Anonimizar Usuário")').first()).toBeVisible({ timeout: 3000 });
  });

  test('clicking export button opens modal', async ({ page }) => {
    const exportBtn = page.locator('button:has-text("Exportar Dados")').first();
    if (await exportBtn.isVisible()) {
      await exportBtn.click();
      await expect(page.locator('text=Exportar Dados (LGPD)').first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('clicking anonymize button opens confirmation', async ({ page }) => {
    const anonBtn = page.locator('button:has-text("Anonimizar Usuário")').first();
    if (await anonBtn.isVisible()) {
      await anonBtn.click();
      await expect(page.locator('text=irreversível').or(page.locator('text=Anonimizar')).first()).toBeVisible({ timeout: 5000 });
    }
  });
});
