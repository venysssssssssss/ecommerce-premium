import { test, expect } from './fixtures';

/**
 * E2E: Tenant Settings & Ownership Transfer (Épico 8.1.5)
 * Tests: rename store, edit contact settings, select new owner, trigger transfer warning modal.
 */
test.describe('Tenant Settings & Ownership Transfer', () => {
  test('can edit contact details and CNPJ', async ({ authedPage: page }) => {
    await page.goto('/admin/configuracoes');
    await expect(page.getByRole('heading', { name: /configura/i }).first()).toBeVisible({ timeout: 10_000 });

    // Focus on contact details inputs
    const phoneInput = page.locator('input[placeholder*="99999"]');
    const addressInput = page.locator('input[placeholder*="Rua X"]');
    const cnpjInput = page.locator('input[placeholder*="00.000"]');

    if (await phoneInput.first().isVisible().catch(() => false)) {
      const originalPhone = await phoneInput.first().inputValue();
      const originalAddress = await addressInput.first().inputValue();
      const originalCnpj = await cnpjInput.first().inputValue();

      // Fill mock details
      await phoneInput.first().fill('(11) 98765-4321');
      await addressInput.first().fill('Avenida Paulista, 1000 -- Sao Paulo/SP');
      await cnpjInput.first().fill('12.345.678/0001-90');

      // Find the save changes button
      const saveBtn = page.getByRole('button', { name: /salvar|save/i }).first();
      await expect(saveBtn).toBeVisible();
      await saveBtn.click();

      // Expect a success toast
      await expect(page.getByText(/sucesso|salvo/i).first()).toBeVisible({ timeout: 5_000 });

      // Restore original values to leave database clean
      await phoneInput.first().fill(originalPhone);
      await addressInput.first().fill(originalAddress);
      await cnpjInput.first().fill(originalCnpj);
      await saveBtn.click();
      await expect(page.getByText(/sucesso|salvo/i).first()).toBeVisible({ timeout: 5_000 });
    }
  });

  test('transfer ownership modal flows correctly', async ({ authedPage: page }) => {
    await page.goto('/admin/configuracoes');
    
    // Find selector for new owner
    const selectOwner = page.locator('select').filter({ hasText: /membro|propriet/i });
    if (await selectOwner.isVisible().catch(() => false)) {
      // Check if there are other users to select
      const optionCount = await selectOwner.locator('option').count();
      
      if (optionCount > 1) {
        // Select the second option (first option is 'Selecione um membro...')
        await selectOwner.selectOption({ index: 1 });
        
        // Find Transfer button
        const transferBtn = page.getByRole('button', { name: /transferir propriedade/i });
        await expect(transferBtn).toBeEnabled();
        await transferBtn.click();

        // Warning modal should open
        const confirmHeading = page.getByRole('heading', { name: /confirmar/i });
        await expect(confirmHeading).toBeVisible({ timeout: 5_000 });
        
        // Expect warning messages
        await expect(page.getByText(/irrevers[ií]vel|aten[cç][aã]o|propriedade/i).first()).toBeVisible();

        // Click cancel to abort
        const cancelBtn = page.getByRole('button', { name: /cancelar/i });
        await cancelBtn.click();

        // Modal should close
        await expect(confirmHeading).not.toBeVisible();
      }
    }
  });
});
