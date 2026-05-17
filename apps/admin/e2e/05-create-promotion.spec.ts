import { test, expect } from './fixtures';

test('create promotion end-to-end', async ({ authedPage: page }) => {
  await page.goto('/promocoes');
  await expect(page.getByRole('heading', { name: /promoç/i }).first()).toBeVisible();

  await page.getByRole('button', { name: /nova|criar|adicionar/i }).first().click();

  const ts = Date.now();
  await page.getByLabel(/nome|título/i).first().fill(`E2E Promo ${ts}`);

  const typeSel = page.locator('select[name*="type"], select[name*="discount"]').first();
  if (await typeSel.count()) await typeSel.selectOption({ index: 0 });

  const valueInput = page.locator('input[type="number"]').first();
  await valueInput.fill('10');

  const startInput = page.locator('input[type="date"], input[type="datetime-local"]').first();
  if (await startInput.count()) {
    const today = new Date().toISOString().slice(0, 10);
    await startInput.fill(today);
  }

  await page.getByRole('button', { name: /salvar|criar/i }).first().click();
  await expect(page.getByText(/sucesso|criad/i).first()).toBeVisible({ timeout: 10_000 });
});
