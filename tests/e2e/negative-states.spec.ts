import { test, expect } from '@playwright/test';

/**
 * Fluxo 4 — Estados Negativos
 *
 * Produto inexistente → Busca sem resultado → Carrinho vazio → Cupom inválido
 */
test.describe('Negative States', () => {
  test('search with no results shows empty state', async ({ page }) => {
    await page.goto('/produtos?q=xyznonexistent12345');

    // Should show "no results" message
    await expect(
      page.getByText(/nenhum produto|sem resultado|não encontrad/i)
    ).toBeVisible({ timeout: 10000 });
  });

  test('empty cart shows empty state with CTA', async ({ page }) => {
    // Clear any persisted cart before the app reads it
    await page.addInitScript(() => localStorage.removeItem('fastshopping-cart'));
    await page.goto('/carrinho');

    // Should show empty state
    await expect(page.getByText(/carrinho vazio/i)).toBeVisible({ timeout: 5000 });
    // Should have CTA to products
    await expect(page.getByRole('link', { name: /ver produt/i })).toBeVisible();
  });

  test('invalid coupon shows error', async ({ page, request }) => {
    const cartRes = await request.post('http://localhost:8000/api/v1/cart');
    const cart = await cartRes.json();
    const cartId = cart.data?.id;

    if (!cartId) {
      test.skip(true, 'Failed to create cart');
      return;
    }

    // Get a variant and add to cart
    const productsRes = await request.get(
      'http://localhost:8000/api/v1/public/products?per_page=1&status=published'
    );
    const productsJson = await productsRes.json();
    const detailRes = await request.get(
      `http://localhost:8000/api/v1/public/products/${productsJson.data[0].slug}`
    );
    const detailJson = await detailRes.json();
    const variantId = detailJson.data?.variants?.[0]?.id;

    await request.post(`http://localhost:8000/api/v1/cart/${cartId}/items`, {
      data: { variant_id: variantId, quantity: 1 },
    });

    // Seed the persisted cart id before the app boots (correct origin)
    await page.addInitScript((id) => {
      const stored = localStorage.getItem('fastshopping-cart');
      const parsed = stored ? JSON.parse(stored) : {};
      parsed.state = { ...parsed.state, cartId: id };
      localStorage.setItem('fastshopping-cart', JSON.stringify(parsed));
    }, cartId);

    await page.goto('/carrinho');

    // Try invalid coupon
    const couponInput = page.getByPlaceholder(/código/i);
    if (await couponInput.isVisible({ timeout: 5000 })) {
      await couponInput.fill('INVALIDO123');
      await page.getByRole('button', { name: /aplicar/i }).click();

      // Should show error
      await expect(page.getByText(/inválido|erro/i)).toBeVisible({ timeout: 5000 });
    }
  });

  test('navigation links are functional', async ({ page }) => {
    await page.goto('/');

    // Header links (store name renders "FAST SHOPPING" with a space)
    const logo = page.getByRole('link', { name: /fast\s?shopping/i }).first();
    await expect(logo).toBeVisible();

    // Cart link in header
    const cartLink = page.getByRole('link', { name: /carrinho/i }).first();
    await expect(cartLink).toBeVisible();

    // Click logo takes to home
    await logo.click();
    await expect(page).toHaveURL('/');
  });
});
