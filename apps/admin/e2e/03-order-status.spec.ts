import { test, expect } from './fixtures';

test('change order status via kanban or detail', async ({ authedPage: page }) => {
  await page.goto('/pedidos');
  await expect(page.getByRole('heading', { name: /pedidos/i }).first()).toBeVisible();

  const firstRow = page.locator('[data-testid="order-row"], tbody tr, [role="article"]').first();
  if (!(await firstRow.count())) {
    test.skip(true, 'No orders to update');
    return;
  }
  await firstRow.click();

  const statusSelect = page.locator('select[name*="status"], button[role="combobox"]').first();
  if (await statusSelect.count()) {
    if ((await statusSelect.evaluate((n) => n.tagName.toLowerCase())) === 'select') {
      await statusSelect.selectOption({ index: 1 });
    } else {
      await statusSelect.click();
      await page.getByRole('option').nth(1).click();
    }
    await page.getByRole('button', { name: /atualizar|salvar/i }).first().click();
    await expect(page.getByText(/atualizad|sucesso/i).first()).toBeVisible({ timeout: 10_000 });
  }
});
