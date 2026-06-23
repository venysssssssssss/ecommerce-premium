import { test, expect } from '@playwright/test';

/**
 * Fluxo 3 — Checkout PIX
 *
 * Carrinho → Checkout → Dados → Retirada → PIX → Finalizar → Confirmação
 */
test.describe('Checkout PIX Flow', () => {
  test('complete checkout with store pickup and PIX', async ({ page, request }) => {
    // Setup: create cart and add item via API
    const cartRes = await request.post('http://localhost:8000/api/v1/cart');
    const cart = await cartRes.json();
    const cartId = cart.data?.id;

    if (!cartId) {
      test.skip(true, 'Failed to create cart');
      return;
    }

    const productsRes = await request.get(
      'http://localhost:8000/api/v1/public/products?per_page=1&status=published'
    );
    const productsJson = await productsRes.json();
    const product = productsJson.data?.[0];
    if (!product) {
      test.skip(true, 'No products available');
      return;
    }

    const detailRes = await request.get(
      `http://localhost:8000/api/v1/public/products/${product.slug}`
    );
    const detailJson = await detailRes.json();
    const variantId = detailJson.data?.variants?.[0]?.id;
    if (!variantId) {
      test.skip(true, 'No variants available');
      return;
    }

    await request.post(`http://localhost:8000/api/v1/cart/${cartId}/items`, {
      data: { variant_id: variantId, quantity: 1 },
    });

    // Seed cartId before the app boots (correct origin)
    await page.addInitScript((id) => {
      const stored = localStorage.getItem('fastshopping-cart');
      const parsed = stored ? JSON.parse(stored) : {};
      parsed.state = { ...parsed.state, cartId: id };
      localStorage.setItem('fastshopping-cart', JSON.stringify(parsed));
    }, cartId);

    // Navigate to checkout
    await page.goto(`/checkout/${cartId}`);

    // Step 1: Fill customer details
    await expect(page.getByRole('heading', { name: /finalizar pedido/i })).toBeVisible({
      timeout: 10000,
    });

    // Fill name
    const nameInput = page.getByPlaceholder(/nome completo/i);
    await nameInput.fill('João Teste E2E');

    // Fill phone
    const phoneInput = page.getByPlaceholder(/telefone/i);
    await phoneInput.fill('11999999999');

    // Fill CPF (required by the form)
    const documentInput = page.getByPlaceholder(/cpf ou cnpj/i);
    await documentInput.fill('11144477735');

    // Shipping method: store pickup (default)
    await expect(page.getByText(/retirar na loja/i)).toBeVisible();

    // Click continue
    const continueBtn = page.getByRole('button', { name: /continuar para pagamento/i });
    await continueBtn.click();

    // Step 2: Payment
    await expect(page.getByText(/método de pagamento/i)).toBeVisible({ timeout: 5000 });

    // Select PIX (should be default)
    await expect(page.getByText(/pix/i).first()).toBeVisible();

    // Click pay (submit button shows the total, e.g. "Pagar R$ 34,90")
    const payBtn = page.getByRole('button', { name: /pagar\s+r\$/i });
    await payBtn.click();

    // Step 3: Confirmation
    await expect(page.getByText(/pedido confirmado/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/registrado com sucesso/i)).toBeVisible();

    // Should have an order number rendered (in a <strong> within the confirmation copy)
    await expect(page.locator('strong').first()).toBeVisible();
  });

  test('checkout requires name and phone', async ({ page, request }) => {
    const cartRes = await request.post('http://localhost:8000/api/v1/cart');
    const cart = await cartRes.json();
    const cartId = cart.data?.id;

    if (!cartId) {
      test.skip(true, 'Failed to create cart');
      return;
    }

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

    await page.addInitScript((id) => {
      const stored = localStorage.getItem('fastshopping-cart');
      const parsed = stored ? JSON.parse(stored) : {};
      parsed.state = { ...parsed.state, cartId: id };
      localStorage.setItem('fastshopping-cart', JSON.stringify(parsed));
    }, cartId);

    await page.goto(`/checkout/${cartId}`);
    await expect(page.getByRole('heading', { name: /finalizar pedido/i })).toBeVisible({
      timeout: 10000,
    });

    // Try to continue with empty form — form validation should block
    const continueBtn = page.getByRole('button', { name: /continuar para pagamento/i });
    await continueBtn.click();

    // Should still be on details step (heading still visible)
    await expect(page.getByText(/dados do cliente/i)).toBeVisible();
  });

  test('checkout with delivery shows address fields', async ({ page, request }) => {
    const cartRes = await request.post('http://localhost:8000/api/v1/cart');
    const cart = await cartRes.json();
    const cartId = cart.data?.id;

    if (!cartId) {
      test.skip(true, 'Failed to create cart');
      return;
    }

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

    await page.addInitScript((id) => {
      const stored = localStorage.getItem('fastshopping-cart');
      const parsed = stored ? JSON.parse(stored) : {};
      parsed.state = { ...parsed.state, cartId: id };
      localStorage.setItem('fastshopping-cart', JSON.stringify(parsed));
    }, cartId);

    await page.goto(`/checkout/${cartId}`);
    await expect(page.getByRole('heading', { name: /finalizar pedido/i })).toBeVisible({
      timeout: 10000,
    });

    // Click "Entrega" shipping method
    const deliveryBtn = page.getByRole('button', { name: /entrega/i });
    await deliveryBtn.click();

    // Address fields should appear
    await expect(page.getByPlaceholder(/rua/i)).toBeVisible();
    await expect(page.getByPlaceholder(/número/i)).toBeVisible();
    await expect(page.getByPlaceholder(/bairro/i)).toBeVisible();
    await expect(page.getByPlaceholder(/cidade/i)).toBeVisible();
    await expect(page.getByPlaceholder(/cep/i)).toBeVisible();
  });
});
