import { test, expect } from './fixtures';

/**
 * S4.1.1e — Custom design request submission.
 * The "Design sob demanda" panel on Aparência lets a tenant request a bespoke
 * storefront design.
 */
test('submitting a custom design request shows confirmation', async ({ authedPage: page }) => {
  await page.goto('/admin/configuracoes/aparencia');

  await page.getByRole('button', { name: /solicitar design custom/i }).click();

  await page.getByPlaceholder(/landing page de lançamento/i).fill('Landing de lançamento E2E');
  await page.getByRole('button', { name: /enviar solicitação/i }).click();

  await expect(page.getByText(/solicitação enviada/i)).toBeVisible({ timeout: 10000 });
});
