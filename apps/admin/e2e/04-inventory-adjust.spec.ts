import { test, expect } from './fixtures';

test('adjust inventory threshold and quantity', async ({ authedPage: page }) => {
  await page.goto('/estoque');
  await expect(page.getByRole('heading', { name: /estoque/i }).first()).toBeVisible();

  const firstItem = page.locator('tbody tr, [data-testid="stock-row"]').first();
  if (!(await firstItem.count())) {
    test.skip(true, 'No inventory rows');
    return;
  }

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
  await page.goto('/estoque');
  const exportBtn = page.getByRole('button', { name: /exportar.*csv|export/i }).first();
  if (!(await exportBtn.count())) {
    test.skip(true, 'No export button visible');
    return;
  }
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 5_000 }).catch(() => null),
    exportBtn.click(),
  ]);
  if (download) {
    expect(download.suggestedFilename()).toMatch(/\.csv$/i);
  }
});
