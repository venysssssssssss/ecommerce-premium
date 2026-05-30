import { test, expect } from './fixtures';

test('adjust inventory threshold and quantity', async ({ authedPage: page }) => {
  await page.goto('/admin/estoque');
  await expect(page.getByRole('heading', { name: /estoque/i }).first()).toBeVisible();

  const firstItem = page.locator('tbody tr, [data-testid="stock-row"]').first();
  // Wait for the inventory list to load before interacting (avoids a race that
  // would otherwise skip the test before data arrives).
  await firstItem.waitFor({ state: 'visible', timeout: 10_000 });

  const editBtn = firstItem.getByRole('button', { name: /editar|threshold|ajustar/i }).first();
  if (await editBtn.count()) {
    await editBtn.click();
    const input = page.locator('input[type="number"]').first();
    await input.fill('5');
    await page.getByRole('button', { name: /salvar|confirmar/i }).first().click();
    await expect(page.getByText(/atualizad|sucesso/i).first()).toBeVisible({ timeout: 10_000 });
  }
});

test('export inventory CSV', async ({ authedPage: page }) => {
  await page.goto('/admin/estoque');
  const exportBtn = page.getByRole('button', { name: /exportar.*csv|export/i }).first();
  await exportBtn.waitFor({ state: 'visible', timeout: 10_000 });
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 10_000 }),
    exportBtn.click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.csv$/i);
});
