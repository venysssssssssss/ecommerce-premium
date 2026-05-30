import { test, expect } from '@playwright/test';
import { loginAs, goToAdmin, waitForContent } from './helpers';

test.describe('Sprint 4 Admin Features', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page);
  });

  test('S4.1.1a: Onboarding Wizard flow', async ({ page }) => {
    await goToAdmin(page, '/onboarding');
    await expect(page.locator('text=Vamos configurar sua loja').first()).toBeVisible({ timeout: 15000 });

    // Step 1: Store data
    await page.locator('input[placeholder="Minha Loja"]').fill('E2E Test Store');
    await page.locator('button:has-text("Continuar")').click();
    await page.waitForTimeout(500);

    // Step 2: Choose Template
    await expect(page.locator('text=Escolha um template').first()).toBeVisible({ timeout: 5000 });
    // Click Bossa template preset button
    await page.locator('button:has-text("Bossa")').click();
    await page.locator('button:has-text("Continuar")').click();
    await page.waitForTimeout(500);

    // Step 3: Configure Theme
    await expect(page.locator('text=Configure o tema').first()).toBeVisible({ timeout: 5000 });
    await page.locator('label:has-text("Wordmark") + input').fill('E2E Wordmark');
    await page.locator('button:has-text("Continuar")').click();
    await page.waitForTimeout(500);

    // Step 4: Add Products (Quick add)
    await expect(page.locator('text=Adicione seus primeiros produtos').first()).toBeVisible({ timeout: 5000 });
    await page.locator('input[placeholder="Nome do produto"]').fill('Onboarding Product');
    await page.locator('input[placeholder="Preço"]').fill('150.00');
    await page.locator('button:has-text("Adicionar")').click();
    await expect(page.locator('text=Onboarding Product').first()).toBeVisible({ timeout: 5000 });
    await page.locator('button:has-text("Continuar")').click();
    await page.waitForTimeout(500);

    // Step 5: Go live checklist & publish
    await expect(page.locator('text=Pronto para publicar?').first()).toBeVisible({ timeout: 5000 });
    await page.locator('button:has-text("Publicar loja")').click();

    // Verify it redirects back to dashboard/home
    await page.waitForURL(/\/admin/);
  });

  test('S4.1.1d: Template Switch & Save', async ({ page }) => {
    await goToAdmin(page, '/configuracoes/aparencia');
    await waitForContent(page);

    await expect(page.locator('text=Escolha um template').first()).toBeVisible({ timeout: 5000 });

    // Switch to Hangar
    await page.locator('button:has-text("Hangar")').click();
    
    // Fill wordmark
    await page.locator('label:has-text("Wordmark") + input').fill('E2E Hangar Brand');
    
    // Save
    await page.locator('button:has-text("Salvar")').click();

    // Expect success toast/message
    await expect(page.locator('text=Aparência salva com sucesso').first()).toBeVisible({ timeout: 10000 });
  });

  test('S4.1.1e: Custom Design Request Submission', async ({ page }) => {
    await goToAdmin(page, '/configuracoes/aparencia');
    await waitForContent(page);

    // Click "Solicitar design custom" button to open form
    const trigger = page.locator('button:has-text("Solicitar design custom")');
    await trigger.click();

    // Fill form
    await page.locator('label:has-text("Título") + input').fill('Custom Storefront Concept E2E');
    await page.locator('label:has-text("Descrição") + textarea').fill('Need custom animated banner and carousel');
    await page.locator('label:has-text("Referências") + textarea').fill('https://dribbble.com/example\nhttps://pinterest.com/example');
    await page.locator('label:has-text("Prazo") + input').fill('2 weeks');

    // Submit
    await page.locator('button:has-text("Enviar solicitação")').click();

    // Verify it was added to requests list
    await expect(page.locator('text=Custom Storefront Concept E2E').first()).toBeVisible({ timeout: 10000 });
  });
});
