import { test, expect } from './fixtures';

test.describe('FastShopping visual baseline', () => {
  test('dashboard light shell screenshot', async ({ authedPage }) => {
    await authedPage.goto('/admin');
    await expect(authedPage.getByRole('heading', { name: /dashboard/i })).toBeVisible();
    await expect(authedPage).toHaveScreenshot('admin-dashboard-light.png', { fullPage: true });
  });

  test('assinatura page screenshot', async ({ authedPage }) => {
    await authedPage.goto('/admin/assinatura');
    await expect(authedPage.getByRole('heading', { name: /assinatura/i })).toBeVisible();
    await expect(authedPage).toHaveScreenshot('admin-assinatura-light.png', { fullPage: true });
  });
});
