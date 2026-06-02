import { test, expect } from './fixtures';

/**
 * S4.1.1a — Signup → Onboarding → Template select → Storefront live.
 * Local app has no separate merchant signup page; the seeded admin runs the
 * 5-step onboarding wizard (store → template → theme → products → go-live),
 * which is the same path a freshly-provisioned tenant follows.
 */
test('onboarding wizard completes through template select to go-live', async ({ authedPage: page }) => {
  await page.goto('/admin/onboarding');

  // Step 1 — store name
  await expect(page.getByRole('heading', { name: /dados da loja/i })).toBeVisible({ timeout: 10000 });
  await page.getByPlaceholder('Minha Loja').fill('Loja Onboarding E2E');
  await page.getByRole('button', { name: /continuar/i }).click();

  // Step 2 — template select
  await expect(page.getByRole('heading', { name: /escolha um template/i })).toBeVisible({ timeout: 10000 });
  await page.getByRole('button').filter({ hasText: 'Obra' }).first().click();
  await page.getByRole('button', { name: /continuar/i }).click();

  // Step 3 — theme
  await expect(page.getByRole('heading', { name: /configure o tema/i })).toBeVisible({ timeout: 10000 });
  await page.getByRole('button', { name: /continuar/i }).click();

  // Step 4 — products (skip)
  await expect(page.getByRole('heading', { name: /adicione seus primeiros produtos/i })).toBeVisible({ timeout: 10000 });
  await page.getByRole('button', { name: /^pular$/i }).click();

  // Step 5 — go live
  await expect(page.getByRole('heading', { name: /pronto para publicar/i })).toBeVisible({ timeout: 10000 });
  await page.getByRole('button', { name: /publicar loja/i }).click();

  // Lands back on the dashboard (wizard left)
  await page.waitForURL((u) => !u.pathname.includes('/onboarding'), { timeout: 10000 });
});
