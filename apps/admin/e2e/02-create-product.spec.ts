import { test, expect } from './fixtures';

test('create product end-to-end', async ({ authedPage: page }) => {
  await page.goto('/produtos/novo');
  const ts = Date.now();
  const name = `E2E Test Product ${ts}`;

  await page.getByLabel(/nome/i).first().fill(name);
  await page.getByLabel(/descri.*curta/i).fill('E2E descrição curta');
  await page.getByLabel(/descri.*completa|descri.*long/i).fill('Descrição completa do produto E2E.');

  const skuInput = page.locator('input[name*="sku"], input[placeholder*="SKU"i]').first();
  await skuInput.fill(`E2E-${ts}`);

  const priceInput = page.locator('input[type="number"][name*="price"], input[placeholder*="Preço"i]').first();
  await priceInput.fill('199.90');

  const stockInput = page.locator('input[type="number"][name*="stock"]').first();
  if (await stockInput.count()) await stockInput.fill('10');

  await page.getByRole('button', { name: /salvar|criar|cadastrar/i }).first().click();

  await expect(page.getByText(/sucesso|criado|salvo/i).first()).toBeVisible({ timeout: 10_000 });
  await page.goto('/produtos');
  await expect(page.getByText(name)).toBeVisible({ timeout: 10_000 });
});
