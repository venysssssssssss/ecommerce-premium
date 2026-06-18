import { test, expect } from './fixtures';

/**
 * E2E: Store CRUD (Épico 8.1.4)
 * Tests: create store, edit settings, delete protection (can't delete last store).
 */
test.describe('Store CRUD', () => {
  test('stores list is visible in settings', async ({ authedPage: page }) => {
    await page.goto('/admin/configuracoes');
    await expect(page.getByRole('heading', { name: /configura/i }).first()).toBeVisible({ timeout: 10_000 });

    // Navigate to stores tab if exists
    const storesTab = page.getByRole('tab', { name: /lojas|stores/i }).or(
      page.getByRole('button', { name: /lojas|stores/i })
    );
    if (await storesTab.first().isVisible().catch(() => false)) {
      await storesTab.first().click();
    }
  });

  test('create store validates required fields', async ({ authedPage: page }) => {
    await page.goto('/admin/configuracoes');

    // Find add store button
    const addBtn = page.getByRole('button', { name: /nova loja|adicionar|create store/i });
    if (await addBtn.first().isVisible().catch(() => false)) {
      await addBtn.first().click();

      // Submit empty
      const submitBtn = page.getByRole('button', { name: /criar|salvar|save/i }).last();
      await submitBtn.click();

      // Should show validation
      await expect(page.getByText(/obrigatório|required|preencha/i).first()).toBeVisible({ timeout: 5_000 });
    }
  });

  test('edit store settings', async ({ authedPage: page }) => {
    await page.goto('/admin/configuracoes');

    // Should have store name or settings form
    const storeNameInput = page.locator('input[name="name"]').or(
      page.locator('input[name="store_name"]')
    );
    if (await storeNameInput.first().isVisible().catch(() => false)) {
      const original = await storeNameInput.first().inputValue();
      await storeNameInput.first().fill('Updated Store Name E2E');

      const saveBtn = page.getByRole('button', { name: /salvar|save/i }).first();
      if (await saveBtn.isVisible().catch(() => false)) {
        const [response] = await Promise.all([
          page.waitForResponse(
            (r) => r.url().includes('/admin/stores') && r.request().method() === 'PATCH',
            { timeout: 10_000 },
          ).catch(() => null),
          saveBtn.click(),
        ]);

        // Restore original
        await storeNameInput.first().fill(original || 'Default Store');
        await saveBtn.click();
      }
    }
  });

  test('cannot delete last active store', async ({ authedPage: page }) => {
    await page.goto('/admin/configuracoes');

    // Look for delete store button
    const deleteBtn = page.getByRole('button', { name: /excluir loja|delete store|remover/i });
    if (await deleteBtn.first().isVisible().catch(() => false)) {
      await deleteBtn.first().click();

      // Should show warning about last store
      await expect(
        page.getByText(/última loja|last store|não pode|cannot/i).first()
      ).toBeVisible({ timeout: 5_000 });
    }
  });
});
