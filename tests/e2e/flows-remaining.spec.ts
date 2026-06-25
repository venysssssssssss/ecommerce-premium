import { test, expect, type APIRequestContext, type Page } from '@playwright/test';

const API = 'http://localhost:8000/api/v1';
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || 'admin@fastshopping.com.br';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || 'Admin@2026!';

async function firstVariant(request: APIRequestContext): Promise<{ slug: string; variantId: string } | null> {
  const res = await request.get(`${API}/public/products?per_page=1&status=published`);
  const slug = (await res.json()).data?.[0]?.slug;
  if (!slug) return null;
  const detail = await request.get(`${API}/public/products/${slug}`);
  const variantId = (await detail.json()).data?.variants?.[0]?.id;
  return variantId ? { slug, variantId } : null;
}

async function seedCartWithItem(page: Page, request: APIRequestContext, variantId: string): Promise<string | null> {
  const cartRes = await request.post(`${API}/cart`);
  const cartId = (await cartRes.json()).data?.id;
  if (!cartId) return null;
  await request.post(`${API}/cart/${cartId}/items`, { data: { variant_id: variantId, quantity: 1 } });
  await page.addInitScript((id) => {
    const stored = localStorage.getItem('fastshopping-cart');
    const parsed = stored ? JSON.parse(stored) : {};
    parsed.state = { ...parsed.state, cartId: id };
    localStorage.setItem('fastshopping-cart', JSON.stringify(parsed));
  }, cartId);
  return cartId;
}

/**
 * S4.1.1c — Checkout → payment → order status update.
 * Stripe is provider-swappable; locally the default provider issues the order.
 * We complete a real checkout via the UI, capture the order_id from the
 * /complete response, then transition its status through the admin API.
 */
test.describe('S4.1.1c — Payment to order status', () => {
  test('completed checkout order can be advanced by admin', async ({ page, request }) => {
    test.skip(test.info().project.name !== 'chromium', 'Run once on chromium');

    const v = await firstVariant(request);
    test.skip(!v, 'No published product with variant');
    const cartId = await seedCartWithItem(page, request, v!.variantId);
    test.skip(!cartId, 'Could not seed cart');

    await page.goto(`/checkout/${cartId}`);
    await expect(page.getByRole('heading', { name: /finalizar pedido/i })).toBeVisible({ timeout: 10000 });

    await page.getByPlaceholder(/nome completo/i).fill('João Pagamento E2E');
    await page.getByPlaceholder(/telefone/i).fill('11999999999');
    await page.getByPlaceholder(/cpf ou cnpj/i).fill('11144477735');
    await page.getByRole('button', { name: /continuar para pagamento/i }).click();

    await expect(page.getByText(/método de pagamento/i)).toBeVisible({ timeout: 5000 });

    const [completeRes] = await Promise.all([
      page.waitForResponse((r) => /\/checkout\/.+\/complete/.test(r.url()) && r.request().method() === 'POST'),
      page.getByRole('button', { name: /pagar\s+r\$/i }).click(),
    ]);
    expect(completeRes.status()).toBeLessThan(400);
    const orderId = (await completeRes.json()).data?.order_id;
    expect(orderId, 'complete response returns order_id').toBeTruthy();

    await expect(page.getByText(/pedido confirmado/i)).toBeVisible({ timeout: 10000 });

    // Admin transitions the order status.
    const login = await request.post(`${API}/auth/login`, {
      data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    expect(login.ok()).toBeTruthy();
    const token = (await login.json()).access_token;
    expect(token).toBeTruthy();

    const patch = await request.patch(`${API}/admin/orders/${orderId}/status`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { status: 'paid' },
    });
    expect(patch.ok(), `status update returned ${patch.status()}`).toBeTruthy();
    expect((await patch.json()).data?.status ?? 'paid').toBe('paid');
  });
});

/**
 * S4.1.1f — Customer account: signup (authenticates), view orders, edit profile.
 */
test.describe('S4.1.1f — Customer account', () => {
  test('signup, see orders panel, edit profile', async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium', 'Run once on chromium');

    const email = `e2e+${Date.now()}@fastshopping.com.br`;
    await page.goto('/cadastro');
    await page.locator('#name').fill('Cliente E2E');
    await page.locator('#email').fill(email);
    await page.locator('#phone').fill('11988887777');
    await page.locator('#password').fill('Senha@2026!');
    await page.getByRole('button', { name: /criar conta/i }).click();

    // Authenticated → account page
    await page.waitForURL(/\/minha-conta/, { timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Cliente E2E' })).toBeVisible({ timeout: 10000 });

    // View orders panel
    await expect(page.getByRole('heading', { name: /meus pedidos/i })).toBeVisible();

    // Edit profile — change name and save
    const nameField = page.locator('#acc-name');
    await expect(nameField).toBeVisible();
    await nameField.fill('Cliente E2E Editado');
    await page.getByRole('button', { name: /salvar dados/i }).click();
    await expect(page.getByText(/dados atualizados com sucesso/i)).toBeVisible({ timeout: 10000 });
  });
});
