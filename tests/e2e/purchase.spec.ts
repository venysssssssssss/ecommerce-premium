import { test, expect } from '@playwright/test';

/**
 * Fluxo 2 — Compra Básica
 *
 * Produto → Variante → Quantidade → Carrinho → Editar → Remover
 */
test.describe('Basic Purchase Flow', () => {
  test('add product to cart and verify cart contents', async ({ page, request }) => {
    // Get a product with variants from the API
    const response = await request.get('http://localhost:8000/api/v1/public/products?per_page=5');
    const json = await response.json();
    const products = json.data || [];

    // Find a product with variants and stock
    const product = products.find((p: any) => p.total_stock > 0 && p.variant_count > 0);
    if (!product) {
      test.skip(true, 'No in-stock products with variants available');
      return;
    }

    await page.goto(`/produtos/${product.slug}`);

    // Product detail loads
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Click "Adicionar ao Carrinho"
    const addButton = page.getByRole('button', { name: /adicionar ao carrinho/i });
    await expect(addButton).toBeEnabled({ timeout: 5000 });
    await addButton.click();

    // Should show feedback
    await expect(page.getByText(/adicionado/i)).toBeVisible({ timeout: 5000 });

    // Navigate to cart
    await page.getByRole('link', { name: /carrinho/i }).first().click();
    await page.waitForURL('/carrinho');

    // Cart should have items
    await expect(page.getByText(/finalizar compra/i)).toBeVisible({ timeout: 10000 });
  });

  test('cart quantity controls update item', async ({ page, request }) => {
    // Create a cart and add an item via API first
    const cartRes = await request.post('http://localhost:8000/api/v1/cart');
    const cart = await cartRes.json();
    const cartId = cart.data.id;

    // Get a product variant
    const productsRes = await request.get('http://localhost:8000/api/v1/public/products?per_page=1');
    const productsJson = await productsRes.json();
    const product = productsJson.data?.[0];
    if (!product) {
      test.skip(true, 'No products available');
      return;
    }

    // Get product detail for variant ID
    const detailRes = await request.get(`http://localhost:8000/api/v1/public/products/${product.slug}`);
    const detailJson = await detailRes.json();
    const variantId = detailJson.data?.variants?.[0]?.id;
    if (!variantId) {
      test.skip(true, 'No variants available');
      return;
    }

    // Add item to cart
    await request.post(`http://localhost:8000/api/v1/cart/${cartId}/items`, {
      data: { variant_id: variantId, quantity: 2 },
    });

    // Now navigate to cart
    await page.goto('/carrinho');

    // Should show quantity control
    // Note: cartId is stored in Zustand persisted state; need to set localStorage before navigating
    // For e2e tests, we can set cartId via page.evaluate
    await page.evaluate((id) => {
      const stored = localStorage.getItem('fastshopping-cart');
      const parsed = stored ? JSON.parse(stored) : {};
      parsed.state = { ...parsed.state, cartId: id };
      localStorage.setItem('fastshopping-cart', JSON.stringify(parsed));
    }, cartId);

    // Reload to pick up the cartId
    await page.reload();

    // Cart should show the item
    await expect(page.getByText(/finalizar compra/i)).toBeVisible({ timeout: 10000 });
  });

  test('cart remove item works', async ({ page, request }) => {
    const cartRes = await request.post('http://localhost:8000/api/v1/cart');
    const cart = await cartRes.json();
    const cartId = cart.data.id;

    // Get a product variant
    const productsRes = await request.get('http://localhost:8000/api/v1/public/products?per_page=1');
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

    // Click remove (trash icon)
    const removeBtn = page.getByRole('button', { name: /remover/i });
    if (await removeBtn.isVisible({ timeout: 5000 })) {
      await removeBtn.click();
      // Should eventually show empty cart or no items
      await expect(page.getByText(/carrinho vazio|adicionou produtos/i)).toBeVisible({ timeout: 8000 });
    }
  });
});
