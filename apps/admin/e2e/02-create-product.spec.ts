import { test, expect } from './fixtures';

test('create product end-to-end', async ({ authedPage: page }) => {
  await page.goto('/admin/produtos/novo');
  const ts = Date.now();
  const name = `E2E Test Product ${ts}`;

  // The admin form labels are not associated with inputs, so target RHF field names.
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="short_description"]').fill('E2E descrição curta');
  await page.locator('textarea[name="description"]').fill('Descrição completa do produto E2E.');

  // Default variant row (index 0): sku, name and price are required.
  await page.locator('input[name="variants.0.sku"]').fill(`E2E-${ts}`);
  await page.locator('input[name="variants.0.name"]').fill('Padrão');
  await page.locator('input[name="variants.0.price"]').fill('199.90');

  await page.getByRole('button', { name: /salvar produto/i }).click();

  // On success the form redirects to the products list.
  await page.waitForURL(/\/admin\/produtos(?!\/novo)/, { timeout: 10_000 });
  await expect(page.getByText(name)).toBeVisible({ timeout: 10_000 });
});
