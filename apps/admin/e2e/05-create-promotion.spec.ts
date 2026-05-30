import { test, expect } from './fixtures';

test('create promotion end-to-end', async ({ authedPage: page }) => {
  await page.goto('/admin/promocoes');
  await expect(page.getByRole('heading', { name: /promoç/i }).first()).toBeVisible();

  await page.getByRole('button', { name: /nova promoç/i }).first().click();

  const ts = Date.now();
  const promoName = `E2E Promo ${ts}`;

  // Controlled modal form — labels are not associated, so target by structure.
  const form = page.locator('form');
  // First free-text input is "Nome" (type defaults to percentage_discount).
  await form
    .locator('input:not([type="number"]):not([type="datetime-local"]):not([type="checkbox"])')
    .first()
    .fill(promoName);
  // Discount value is the first numeric input.
  await form.locator('input[type="number"]').first().fill('10');

  await page.getByRole('button', { name: /^criar$/i }).click();

  // On success the modal closes and the new promotion appears in the list.
  await expect(page.getByRole('heading', { name: /nova promoç/i })).toHaveCount(0, {
    timeout: 10_000,
  });
  await expect(page.getByText(promoName)).toBeVisible({ timeout: 10_000 });
});
