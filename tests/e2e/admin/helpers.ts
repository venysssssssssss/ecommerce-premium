import { APIRequestContext, BrowserContext, Page, request } from '@playwright/test';

const API_URL = process.env.API_URL || 'http://localhost:8000/api/v1';
const TEST_EMAIL = 'admin@fastshopping.com.br';
const TEST_PASSWORD = 'Admin@2026!';

interface AuthState {
  token: string;
  user: { id: string; name: string; email: string; role: string; stores: Array<{ id: string; name: string; slug: string }> };
}

/**
 * Set up API proxy — intercept /api/** requests from the admin app and forward
 * them to the real API at localhost:8000. This is needed because the admin
 * container's Next.js rewrite (basePath: '/admin') doesn't match bare /api/** paths
 * when accessing the app directly on port 3001.
 */
export async function setupApiProxy(page: Page) {
  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    // Rewrite localhost:3001/api/** -> localhost:8000/api/**
    const apiUrl = url.replace('localhost:3001', 'localhost:8000');
    await route.continue({ url: apiUrl });
  });
}

/**
 * Login via API and inject auth state into the browser page.
 */
export async function loginAs(page: Page, role: 'admin' | 'manager' | 'viewer' = 'admin'): Promise<AuthState> {
  // Set up API proxy before any navigation
  await setupApiProxy(page);
  // Login via API
  const apiCtx = await request.newContext({
    baseURL: API_URL,
    extraHTTPHeaders: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  const loginRes = await apiCtx.post(`${API_URL}/auth/login`, {
    data: { email: TEST_EMAIL, password: TEST_PASSWORD },
  });
  if (!loginRes.ok()) {
    const body = await loginRes.text().catch(() => 'no body');
    console.error(`[loginAs] Login failed: ${loginRes.status()} ${loginRes.statusText()} — ${body}`);
  }
  const loginData = await loginRes.json().catch(() => ({}));

  const token = loginData.access_token;
  const refreshToken = loginData.refresh_token || '';
  const user = loginData.user || {};
  const stores = user.stores || [{ id: 'default', name: 'FAST SHOPPING', slug: 'fast-shopping' }];
  const storeSlug = stores[0]?.slug || 'fast-shopping';

  // Set localStorage BEFORE navigating so AuthProvider reads it on mount.
  // addInitScript runs before any page JavaScript, so AuthProvider will find the tokens.
  await page.addInitScript(
    ({ token, refreshToken, user, storeSlug }) => {
      localStorage.setItem('fastshopping_admin_token', token);
      if (refreshToken) localStorage.setItem('fastshopping_admin_refresh_token', refreshToken);
      localStorage.setItem('fastshopping_admin_user', JSON.stringify(user));
      localStorage.setItem('fastshopping_admin_store_slug', storeSlug);
    },
    { token, refreshToken, user, storeSlug }
  );

  await apiCtx.dispose();
  return { token, user, stores };
}

/**
 * Navigate to an admin page authenticated.
 */
export async function goToAdmin(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  // NOTE: do not wait for 'networkidle' — Next dev keeps an HMR websocket open,
  // so networkidle never settles and every navigation would time out.
  // Wait for sidebar to appear (indicates client hydration + auth resolved)
  await page.locator('nav, aside, [class*="sidebar"]').first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
  // Wait for page content to stabilize
  await page.waitForTimeout(300);
}

/**
 * Wait for loading skeletons to disappear.
 */
export async function waitForContent(page: Page) {
  // Wait for skeleton loaders to be gone
  await page.waitForTimeout(500);
  const skeletons = page.locator('.animate-pulse');
  if (await skeletons.count() > 0) {
    await skeletons.first().waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
  }
}

/**
 * Clear localStorage (logout simulation).
 */
export async function clearAuth(page: Page) {
  await page.evaluate(() => {
    localStorage.removeItem('fastshopping_admin_token');
    localStorage.removeItem('fastshopping_admin_user');
    localStorage.removeItem('fastshopping_admin_store_slug');
  });
}

/**
 * Create a product via API for testing.
 */
export async function seedProduct(apiCtx: APIRequestContext, token: string, storeSlug: string) {
  const res = await apiCtx.post('./admin/products', {
    headers: { Authorization: `Bearer ${token}`, 'X-Store-Slug': storeSlug, 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
    data: {
      name: `Test Product ${Date.now()}`,
      slug: `test-product-${Date.now()}`,
      status: 'published',
      short_description: 'A test product for E2E testing',
      variants: [{ sku: `TST-${Date.now()}`, name: 'Default', price: 99.90, initial_stock: 10 }],
    },
  });
  return res.ok ? await res.json() : null;
}

/**
 * Delete a product via API for cleanup.
 */
export async function deleteProduct(apiCtx: APIRequestContext, token: string, storeSlug: string, productId: string) {
  await apiCtx.delete(`./admin/products/${productId}`, {
    headers: { Authorization: `Bearer ${token}`, 'X-Store-Slug': storeSlug, 'X-Requested-With': 'XMLHttpRequest' },
  });
}

/**
 * Create API request context with auth headers.
 */
export async function createApiContext(token: string): Promise<APIRequestContext> {
  return request.newContext({ baseURL: API_URL });
}
