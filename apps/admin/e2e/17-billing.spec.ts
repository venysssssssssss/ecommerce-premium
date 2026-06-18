import { test, expect } from './fixtures';

/**
 * E2E: Billing page (Épico 8.3.1)
 * Tests: view active plan, view usage gauges, verify pricing cards and mock invoices.
 */
test.describe('Billing & Subscription Page', () => {
  test('billing dashboard page is fully accessible', async ({ authedPage: page }) => {
    await page.goto('/admin/assinatura');

    // Title verification
    await expect(page.getByRole('heading', { name: /assinatura/i }).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/plano atual, trial/i).first()).toBeVisible();

    // Verify usage gauges/meters section
    await expect(page.getByText(/uso do inquilino|limites de recursos/i).first()).toBeVisible({ timeout: 5_000 });

    // Verify plans cards
    await expect(page.getByTestId('plan-starter')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('plan-growth')).toBeVisible();
    await expect(page.getByTestId('plan-enterprise')).toBeVisible();

    // Verify current plan button state (should say 'Plano atual')
    const currentPlanCard = page.getByTestId('plan-growth');
    await expect(currentPlanCard.getByRole('button', { name: /plano atual/i })).toBeVisible();

    // Verify invoice history
    await expect(page.getByRole('heading', { name: /faturas/i }).first()).toBeVisible();
  });
});
