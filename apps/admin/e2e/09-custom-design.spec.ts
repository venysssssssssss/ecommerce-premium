import { test, expect } from './fixtures';

/**
 * S4.1.1e — Custom design request submission.
 * The "Design sob demanda" panel on Aparência lets a tenant request a bespoke
 * storefront design.
 */
test('submitting a custom design request shows confirmation', async ({ authedPage: page }) => {
  await page.goto('/admin/configuracoes/aparencia');

  await page.getByRole('button', { name: /solicitar design custom/i }).click();

  // Step 1: Description
  await page.getByPlaceholder(/landing page de lancamento/i).fill('Landing de lancamento E2E');
  await page.getByPlaceholder(/o que voce imagina/i).fill('Descricao detalhada E2E para o design customizado.');
  await page.getByRole('button', { name: /proximo/i }).click();

  // Step 2: References
  await page.getByRole('button', { name: /proximo/i }).click();

  // Step 3: Details
  await page.getByRole('button', { name: /proximo/i }).click();

  // Step 4: Confirm
  await page.getByRole('button', { name: /enviar solicitacao/i }).click();

  await expect(page.getByText(/solicitacao enviada/i)).toBeVisible({ timeout: 10000 });
});
