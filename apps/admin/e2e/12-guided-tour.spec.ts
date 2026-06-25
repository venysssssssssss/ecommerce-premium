import { test, expect, ADMIN_EMAIL, ADMIN_PASSWORD } from './fixtures';

async function expectTourStepWithinViewport(page: import('@playwright/test').Page) {
  const step = page.locator('[data-tour-step]').first();
  await expect(step).toBeVisible({ timeout: 20_000 });

  const box = await step.boundingBox();
  const viewport = page.viewportSize();

  expect(box, 'tour popover should have a bounding box').not.toBeNull();
  expect(viewport, 'viewport should be set').not.toBeNull();

  if (!box || !viewport) return;

  expect(box.x).toBeGreaterThanOrEqual(8);
  expect(box.y).toBeGreaterThanOrEqual(8);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width - 8);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height - 8);
}

test.describe('Guided Tour flow', () => {
  test('first-access tour triggers, navigates, and skips', async ({ page }) => {
    // Clear debug log
    const fs = require('fs');
    fs.writeFileSync('apps/admin/e2e-debug.log', '=== E2E TOUR DEBUG START ===\n');

    // Log all requests
    page.on('request', request => {
      fs.appendFileSync('apps/admin/e2e-debug.log', `[REQUEST] ${request.url()} [${request.method()}]\n`);
    });
    // Log browser console
    page.on('console', msg => {
      fs.appendFileSync('apps/admin/e2e-debug.log', `[CONSOLE] ${msg.type()}: ${msg.text()}\n`);
    });

    // Mock preferences to return empty completed tours
    await page.route('**/admin/users/*/preferences', async (route) => {
      fs.appendFileSync('apps/admin/e2e-debug.log', `[MOCK HIT] ${route.request().url()}\n`);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { completedTours: [] } }),
      });
    });

    // Clear completed tours to trigger auto-start
    await page.addInitScript(() => {
      localStorage.setItem('fastshopping-onboarding-dismissed', 'true');
      localStorage.setItem('fastshopping_tours_completed', JSON.stringify([]));
    });

    await page.goto('/admin/login');
    await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
    await page.getByLabel('Senha', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /entrar|login/i }).click();
    await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 30_000 });

    // Step 1: Sidebar
    const step0 = page.locator('[data-tour-step="0"]');
    await expect(step0).toBeVisible({ timeout: 20_000 });
    await expect(step0.locator('h3')).toHaveText('Menu Principal');

    // Click next -> Step 2
    await step0.getByRole('button', { name: 'Próximo' }).click();
    const step1 = page.locator('[data-tour-step="1"]');
    await expect(step1).toBeVisible({ timeout: 5000 });
    await expect(step1.locator('h3')).toHaveText('Dashboard de Métricas');

    // Click previous -> Step 1 again
    await step1.getByRole('button', { name: 'Passo anterior' }).click();
    await expect(step0).toBeVisible({ timeout: 5000 });

    // Click Skip -> tooltip goes away
    await step0.getByRole('button', { name: 'Pular' }).first().click();
    await expect(page.locator('[data-tour-step]')).not.toBeVisible();
  });

  test('contextual product creation tour triggers', async ({ page }) => {
    // Mock preferences to return first-access completed
    await page.route('**/admin/users/*/preferences', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { completedTours: ['first-access'] } }),
      });
    });

    await page.addInitScript(() => {
      localStorage.setItem('fastshopping-onboarding-dismissed', 'true');
      localStorage.setItem('fastshopping_tours_completed', JSON.stringify(['first-access']));
    });

    await page.goto('/admin/login');
    await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
    await page.getByLabel('Senha', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /entrar|login/i }).click();
    await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 30_000 });

    // Navigate to create product page
    await page.goto('/admin/produtos/novo');
    
    // Step 1 should trigger
    const step0 = page.locator('[data-tour-step="0"]');
    await expect(step0).toBeVisible({ timeout: 20_000 });
    await expect(step0.locator('h3')).toHaveText('Dados do Produto');

    // Skip it
    await step0.getByRole('button', { name: 'Pular' }).first().click();
    await expect(page.locator('[data-tour-step]')).not.toBeVisible();
  });

  test('re-trigger tour via Help Menu', async ({ page }) => {
    // Mock preferences to return all tours completed
    await page.route('**/admin/users/*/preferences', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { completedTours: ['first-access', 'create-product', 'manage-order', 'configure-payment'] } }),
      });
    });

    await page.addInitScript(() => {
      localStorage.setItem('fastshopping-onboarding-dismissed', 'true');
      localStorage.setItem(
        'fastshopping_tours_completed',
        JSON.stringify(['first-access', 'create-product', 'manage-order', 'configure-payment'])
      );
    });

    await page.goto('/admin/login');
    await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
    await page.getByLabel('Senha', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /entrar|login/i }).click();
    await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 30_000 });

    // Click Help Menu button to open it
    const helpTrigger = page.locator('[data-tour-help-trigger]');
    await helpTrigger.click();

    // Trigger first-access tour
    const retriggerBtn = page.locator('[data-tour-help-item="first-access"]');
    await retriggerBtn.click();

    // Guided tour tooltip should show up
    const step0 = page.locator('[data-tour-step="0"]');
    await expect(step0).toBeVisible({ timeout: 20_000 });
    await expect(step0.locator('h3')).toHaveText('Menu Principal');
  });

  test('contextual order management tour triggers', async ({ page }) => {
    // Mock preferences to return first-access and create-product completed
    await page.route('**/admin/users/*/preferences', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { completedTours: ['first-access', 'create-product'] } }),
      });
    });

    await page.addInitScript(() => {
      localStorage.setItem('fastshopping-onboarding-dismissed', 'true');
      localStorage.setItem('fastshopping_tours_completed', JSON.stringify(['first-access', 'create-product']));
    });

    await page.goto('/admin/login');
    await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
    await page.getByLabel('Senha', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /entrar|login/i }).click();
    await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 30_000 });

    // Navigate to orders page
    await page.goto('/admin/pedidos');

    // Step 0: Lista de Pedidos
    const step0 = page.locator('[data-tour-step="0"]');
    await expect(step0).toBeVisible({ timeout: 20_000 });
    await expect(step0.locator('h3')).toHaveText('Lista de Pedidos');

    // Click next -> Step 1: Filtros Rápidos
    await step0.getByRole('button', { name: 'Próximo' }).click();
    const step1 = page.locator('[data-tour-step="1"]');
    await expect(step1).toBeVisible({ timeout: 5000 });
    await expect(step1.locator('h3')).toHaveText('Filtros Rápidos');

    // Click next -> Step 2: Detalhes do Pedido
    await step1.getByRole('button', { name: 'Próximo' }).click();
    const step2 = page.locator('[data-tour-step="2"]');
    await expect(step2).toBeVisible({ timeout: 5000 });
    await expect(step2.locator('h3')).toHaveText('Detalhes do Pedido');

    // Click on the order card/row to open details modal and trigger next step
    await page.locator('[data-tour="order-row-0"]').first().click();

    // Click next -> Step 3: Alterar Status
    await step2.getByRole('button', { name: 'Próximo' }).click();
    const step3 = page.locator('[data-tour-step="3"]');
    await expect(step3).toBeVisible({ timeout: 20_000 });
    await expect(step3.locator('h3')).toHaveText('Alterar Status');

    // Finish tour
    await step3.getByRole('button', { name: 'Começar' }).click();
    await expect(page.locator('[data-tour-step]')).not.toBeVisible();
  });

  test('contextual payment configuration tour triggers', async ({ page }) => {
    // Mock preferences to return tours completed up to manage-order
    await page.route('**/admin/users/*/preferences', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { completedTours: ['first-access', 'create-product', 'manage-order'] } }),
      });
    });

    await page.addInitScript(() => {
      localStorage.setItem('fastshopping-onboarding-dismissed', 'true');
      localStorage.setItem('fastshopping_tours_completed', JSON.stringify(['first-access', 'create-product', 'manage-order']));
    });

    await page.goto('/admin/login');
    await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
    await page.getByLabel('Senha', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /entrar|login/i }).click();
    await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 30_000 });

    // Navigate to settings page directly on the Payment tab
    await page.goto('/admin/configuracoes?tab=payment');

    // Step 0: Configurar PIX
    const step0 = page.locator('[data-tour-step="0"]');
    await expect(step0).toBeVisible({ timeout: 20_000 });
    await expect(step0.locator('h3')).toHaveText('Configurar PIX');

    // Click next -> Step 1: Cartão & Boleto
    await step0.getByRole('button', { name: 'Próximo' }).click();
    const step1 = page.locator('[data-tour-step="1"]');
    await expect(step1).toBeVisible({ timeout: 5000 });
    await expect(step1.locator('h3')).toHaveText('Cartão & Boleto');

    // Check credit card gateway checkbox to make "payment-test" button visible
    await page.locator('[data-tour="payment-gateway"] input[type="checkbox"]').first().check({ force: true });

    // Click next -> Step 2: Testar Integração
    await step1.getByRole('button', { name: 'Próximo' }).click();
    const step2 = page.locator('[data-tour-step="2"]');
    await expect(step2).toBeVisible({ timeout: 20_000 });
    await expect(step2.locator('h3')).toHaveText('Testar Integração');

    // Finish tour
    await step2.getByRole('button', { name: 'Começar' }).click();
    await expect(page.locator('[data-tour-step]')).not.toBeVisible();
  });

  for (const viewport of [
    { width: 360, height: 640 },
    { width: 768, height: 1024 },
    { width: 1440, height: 900 },
  ]) {
    test(`keeps first-access popovers inside ${viewport.width}x${viewport.height} viewport`, async ({ page }) => {
      await page.setViewportSize(viewport);

      await page.route('**/admin/users/*/preferences', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: { completedTours: [] } }),
        });
      });

      await page.addInitScript(() => {
        localStorage.setItem('thuram-onboarding-dismissed', 'true');
        localStorage.setItem('thuram_tours_completed', JSON.stringify([]));
      });

      await page.goto('/admin/login');
      await page.getByLabel(/e-?mail/i).fill(ADMIN_EMAIL);
      await page.getByLabel('Senha', { exact: true }).fill(ADMIN_PASSWORD);
      await page.getByRole('button', { name: /entrar|login/i }).click();
      await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 30_000 });

      await expectTourStepWithinViewport(page);
      await page.locator('[data-tour-step]').first().getByRole('button', { name: 'Próximo' }).click();
      await expectTourStepWithinViewport(page);
    });
  }
});
