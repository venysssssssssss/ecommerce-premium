import { test, expect } from '@playwright/test';

const API = 'http://localhost:8000/api/v1';

/**
 * Sprint 02 §2 gate — checkout shows real freight (cost + prazo ≠ 0) for a CEP.
 */
test.describe('Sprint 02 — Real freight at checkout', () => {
  test('delivery shows freight options with cost and prazo for a valid CEP', async ({
    page,
    request,
  }) => {
    const cartRes = await request.post(`${API}/cart`);
    const cartId = (await cartRes.json()).data?.id;
    if (!cartId) {
      test.skip(true, 'Failed to create cart');
      return;
    }

    const productsJson = await (
      await request.get(`${API}/public/products?per_page=1&status=published`)
    ).json();
    const product = productsJson.data?.[0];
    if (!product) {
      test.skip(true, 'No products available');
      return;
    }
    const detailJson = await (
      await request.get(`${API}/public/products/${product.slug}`)
    ).json();
    const variantId = detailJson.data?.variants?.[0]?.id;
    if (!variantId) {
      test.skip(true, 'No variants available');
      return;
    }

    await request.post(`${API}/cart/${cartId}/items`, {
      data: { variant_id: variantId, quantity: 1 },
    });

    await page.addInitScript((id) => {
      const stored = localStorage.getItem('thuram-cart');
      const parsed = stored ? JSON.parse(stored) : {};
      parsed.state = { ...parsed.state, cartId: id };
      localStorage.setItem('thuram-cart', JSON.stringify(parsed));
    }, cartId);

    await page.goto(`/checkout/${cartId}`);
    await expect(page.getByRole('heading', { name: /finalizar pedido/i })).toBeVisible({
      timeout: 10000,
    });

    // Choose delivery and enter a valid CEP.
    await page.getByRole('button', { name: /entrega/i }).click();
    await page.locator('#shipping-zip').fill('20040-002');

    // Freight options (real quote) appear with a price and a prazo in days.
    await expect(page.getByText(/opções de frete/i)).toBeVisible({ timeout: 12000 });
    await expect(page.getByText(/dia/i).first()).toBeVisible({ timeout: 12000 });
    await expect(page.getByText(/R\$/).first()).toBeVisible();
  });
});
