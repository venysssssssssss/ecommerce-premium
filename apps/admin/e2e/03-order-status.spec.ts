import { test, expect } from './fixtures';

test('change order status via kanban', async ({ authedPage: page }) => {
  await page.goto('/admin/pedidos');
  await expect(page.getByRole('heading', { name: /pedidos/i }).first()).toBeVisible();

  // Kanban cards expose inline status-transition buttons. Wait for the board to
  // load, then advance the first order that has an available transition.
  const transitionBtn = page.locator('.card-admin .border-t button').first();
  await transitionBtn.waitFor({ state: 'visible', timeout: 10_000 });

  const [resp] = await Promise.all([
    page.waitForResponse(
      (r) => /\/admin\/orders\/.+\/status/.test(r.url()) && r.request().method() === 'PATCH',
      { timeout: 10_000 },
    ),
    transitionBtn.click(),
  ]);
  expect(resp.status()).toBe(200);

  // The board refetches after a successful transition.
  await expect(page.getByRole('heading', { name: /pedidos/i }).first()).toBeVisible();
});
