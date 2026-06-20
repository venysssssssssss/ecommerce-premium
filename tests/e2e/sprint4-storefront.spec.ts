import { test, expect } from '@playwright/test';

const API_URL = 'http://localhost:8000/api/v1';

test.describe('Sprint 4 Storefront Features', () => {
  let createdProductSlug: string;
  let createdProductName: string;

  test.beforeAll(async ({ request }) => {
    // Authenticate as Admin to seed a product
    const loginRes = await request.post(`${API_URL}/auth/login`, {
      data: { email: 'admin@fastshopping.com.br', password: 'Admin@2026!' },
    });
    const loginBody = await loginRes.text();
    expect(loginRes.ok(), `Admin login failed: ${loginRes.status()} ${loginBody}`).toBeTruthy();
    const loginData = JSON.parse(loginBody);
    const token = loginData.access_token;
    expect(token, 'Admin login response did not include access_token').toBeTruthy();
    const storeSlug = loginData.user?.stores?.[0]?.slug || 'fast-shopping';

    // Seed product via API
    const ts = Date.now();
    createdProductName = `E2E Sprint4 Product ${ts}`;
    createdProductSlug = `e2e-sprint4-product-${ts}`;

    const createProductRes = await request.post(`${API_URL}/admin/products`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Store-Slug': storeSlug,
        'Content-Type': 'application/json',
      },
      data: {
        name: createdProductName,
        slug: createdProductSlug,
        status: 'published',
        short_description: 'Product created for E2E Sprint 4 test',
        variants: [
          {
            sku: `S4-${ts}`,
            name: 'Default',
            price: 299.90,
            stock_quantity: 10,
          },
        ],
      },
    });
    const createProductBody = await createProductRes.text();
    expect(
      createProductRes.ok(),
      `Admin product seed failed: ${createProductRes.status()} ${createProductBody}`
    ).toBeTruthy();
    const createProductData = JSON.parse(createProductBody);
    expect(createProductData.data?.slug).toBe(createdProductSlug);
  });

  test('S4.1.1b: Add product (admin) -> Appears in storefront -> Add to cart -> Checkout -> PIX', async ({ page }) => {
    // Navigate directly to the seeded product detail page
    await page.goto(`/produtos/${createdProductSlug}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(createdProductName);

    // Add to cart
    const addButton = page.getByRole('button', { name: /adicionar ao carrinho/i });
    await expect(addButton).toBeEnabled();
    await addButton.click();

    // Verify feedback
    await expect(page.getByText(/adicionado/i)).toBeVisible({ timeout: 5000 });

    // Navigate to cart
    await page.goto('/carrinho');
    await expect(page.getByText(/finalizar compra/i)).toBeVisible({ timeout: 10000 });

    // Click Finalizar Compra
    await page.getByRole('button', { name: /finalizar compra/i }).click();

    // Checkout Details step
    await expect(page.getByRole('heading', { name: /finalizar pedido/i })).toBeVisible({ timeout: 10000 });

    await page.getByPlaceholder(/nome completo/i).fill('João E2E PIX');
    await page.getByPlaceholder(/telefone/i).fill('11988888888');
    await page.getByPlaceholder(/cpf ou cnpj/i).fill('11144477735');

    // Click continue to Payment
    await page.getByRole('button', { name: /continuar para pagamento/i }).click();

    // Payment step
    await expect(page.getByText(/método de pagamento/i)).toBeVisible({ timeout: 5000 });
    
    // PIX is selected by default, so we click the Pay button
    const payButton = page.getByRole('button', { name: /^pagar\s+r\$/i });
    await payButton.click();

    // Confirmation step
    await expect(page.getByText(/pedido confirmado/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/registrado com sucesso/i)).toBeVisible();
  });

  test('S11.5: Cart can be shared through WhatsApp', async ({ page }) => {
    await page.goto(`/produtos/${createdProductSlug}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(createdProductName);

    await page.getByRole('button', { name: /adicionar ao carrinho/i }).click();
    await expect(page.getByText(/adicionado/i)).toBeVisible({ timeout: 5000 });

    await page.goto('/carrinho');
    const shareButton = page.getByRole('button', { name: /enviar carrinho no whatsapp/i });
    await expect(shareButton).toBeVisible({ timeout: 10000 });

    const popupPromise = page.waitForEvent('popup');
    await shareButton.click();
    const popup = await popupPromise;

    await expect(popup).toHaveURL(/(wa\.me\/5511999999999|api\.whatsapp\.com\/send\/\?phone=5511999999999)/);
    const popupUrl = new URL(popup.url());
    const message = decodeURIComponent(popupUrl.searchParams.get('text') || '');
    expect(message).toContain(createdProductName);
    expect(message).toContain('source=whatsapp');
  });

  test('S4.1.1c: Checkout -> Stripe payment -> Redirect', async ({ page }) => {
    // Go directly to the seeded product
    await page.goto(`/produtos/${createdProductSlug}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Add to cart
    await page.getByRole('button', { name: /adicionar ao carrinho/i }).click();
    await expect(page.getByText(/adicionado/i)).toBeVisible({ timeout: 5000 });

    // Go to checkout (we let cart page load it)
    await page.goto('/carrinho');
    await page.getByRole('button', { name: /finalizar compra/i }).click();

    // Fill customer details
    await expect(page.getByRole('heading', { name: /finalizar pedido/i })).toBeVisible({ timeout: 10000 });
    await page.getByPlaceholder(/nome completo/i).fill('João E2E Stripe');
    await page.getByPlaceholder(/telefone/i).fill('11977777777');
    await page.getByPlaceholder(/cpf ou cnpj/i).fill('11144477735');

    await page.getByRole('button', { name: /continuar para pagamento/i }).click();

    // Payment step: select Card/Stripe payment
    await expect(page.getByText(/método de pagamento/i)).toBeVisible({ timeout: 5000 });
    
    // Click card/Stripe payment option. The checkout uses button cards, not labels.
    await page.getByRole('button', { name: /cartão de crédito/i }).click();

    // Intercept redirect to verify Stripe Checkout URL
    const payButton = page.getByRole('button', { name: /^pagar\s+r\$/i });
    
    // We expect a redirection to happen
    await payButton.click();

    // Stripe checkout uses simulated stripe sessions in dev, checking if URL contains stripe.com or checkout
    await page.waitForTimeout(1000);
    const currentUrl = page.url();
    expect(currentUrl).toMatch(/stripe\.com|checkout|example\.com/);
  });

  test('S4.1.1f: Customer account - registration, login, profile edit, address CRUD', async ({ page }) => {
    const ts = Date.now();
    const email = `e2e-customer-${ts}@test.com`;
    const password = 'Password@2026!';

    // Register a new customer
    await page.goto('/cadastro');
    await page.getByPlaceholder(/seu nome completo/i).fill('João Cliente E2E');
    await page.getByPlaceholder(/seu@email\.com/i).fill(email);
    await page.getByPlaceholder(/\(11\) 99999-9999/i).fill('11966666666');
    await page.getByPlaceholder(/mínimo 8 caracteres/i).fill(password);

    await page.getByRole('button', { name: /criar conta/i }).click();

    // Registration redirects to /minha-conta
    await page.waitForURL('/minha-conta');
    await expect(page.locator('text=João Cliente E2E').first()).toBeVisible({ timeout: 10000 });

    // Under ProfileSettings (Meus Dados), edit phone
    await page.locator('#acc-phone').fill('11955555555');
    await page.getByRole('button', { name: /salvar dados/i }).click();
    await expect(page.locator('text=Dados atualizados com sucesso.').first()).toBeVisible({ timeout: 5000 });

    // Under AddressBook (Meus Endereços), add address
    await page.getByRole('button', { name: /novo endereço/i }).click();

    await page.getByPlaceholder(/cep/i).fill('20040-002');
    // CEP Autocomplete: we wait for fields to autofill or we fill them
    await page.waitForTimeout(500); // short wait for autocomplete
    await page.getByPlaceholder(/rua/i).fill('Avenida Rio Branco');
    await page.getByPlaceholder(/número/i).fill('100');
    await page.getByPlaceholder(/bairro/i).fill('Centro');
    await page.getByPlaceholder(/cidade/i).fill('Rio de Janeiro');
    await page.getByPlaceholder(/estado/i).fill('RJ');

    await page.getByRole('button', { name: /salvar endereço/i }).click();

    // Address shows up in the list
    await expect(page.locator('text=Avenida Rio Branco, 100').first()).toBeVisible({ timeout: 10000 });
  });
});
