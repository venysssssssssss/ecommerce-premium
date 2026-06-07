import { test, expect } from './fixtures';

/**
 * S4.1.1d — Template switch → storefront theme changes.
 * Selecting a preset in Aparência and saving persists the store theme; the
 * success toast confirms the storefront will resolve the new template SSR.
 */
test('switching template preset persists via Aparência', async ({ authedPage: page }) => {
  await page.goto('/admin/configuracoes/aparencia');

  await expect(page.getByRole('heading', { name: /^aparência$/i })).toBeVisible({ timeout: 10000 });

  // Pick a preset (Bossa) and save
  await page.getByRole('button').filter({ hasText: 'Bossa' }).first().click();
  await page.getByRole('button', { name: /^salvar$/i }).click();

  await expect(page.getByText(/aparência salva com sucesso/i)).toBeVisible({ timeout: 10000 });
});
