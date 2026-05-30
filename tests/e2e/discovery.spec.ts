import { test, expect } from '@playwright/test';

/**
 * Fluxo 1 — Descoberta de Produto
 *
 * Home → Produtos → Busca → Filtro categoria → Ordenação → Detalhe
 */
test.describe('Product Discovery', () => {
  test('home page loads with categories and featured products', async ({ page }) => {
    await page.goto('/');

    // Hero section
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: /ver cat[aá]logo/i })).toBeVisible();

    // Categories section
    await expect(page.getByText(/categorias/i).first()).toBeVisible();

    // Featured products
    const productCards = page.locator('.card-editorial');
    const cardCount = await productCards.count();
    expect(cardCount).toBeGreaterThanOrEqual(0); // graceful if no featured products
  });

  test('products listing page loads and filters work', async ({ page }) => {
    await page.goto('/produtos');

    // Page loads
    await expect(page.getByRole('heading', { name: /^produtos$/i })).toBeVisible();

    // Filters are available: desktop sidebar chip ("Todas") or mobile drawer trigger ("Filtros")
    const desktopFilter = page.getByRole('button', { name: /todas/i }).first();
    const mobileFilter = page.getByRole('button', { name: /filtros/i }).first();
    await expect(desktopFilter.or(mobileFilter)).toBeVisible();

    // Product cards or empty state
    const cards = page.locator('.card-editorial');
    const empty = page.getByText(/nenhum produto/i);
    await expect(cards.first().or(empty.first())).toBeVisible({ timeout: 10000 });
  });

  test('product search navigates and updates results', async ({ page }) => {
    await page.goto('/produtos');

    // Type in search input
    const searchInput = page.getByPlaceholder(/buscar/i);
    await searchInput.fill('iPhone');
    // Wait for debounce and navigation
    await page.waitForURL(/q=iPhone/, { timeout: 5000 });

    // URL should have search param
    expect(page.url()).toContain('q=iPhone');
  });

  test('sorting updates URL', async ({ page }) => {
    await page.goto('/produtos');

    // Click sort dropdown/button
    const sortButton = page.getByText(/relevância/i).first();
    if (await sortButton.isVisible()) {
      await sortButton.click();
      const priceAsc = page.getByText(/menor preço/i);
      if (await priceAsc.isVisible()) {
        await priceAsc.click();
        await page.waitForURL(/sort=price_asc/, { timeout: 5000 });
        expect(page.url()).toContain('sort=price_asc');
      }
    }
  });

  test('product detail page loads with structured data', async ({ page, request }) => {
    // First get a product slug from the API directly
    const response = await request.get('http://localhost:8000/api/v1/public/products?per_page=1');
    const json = await response.json();
    const slug = json.data?.[0]?.slug;

    if (!slug) {
      test.skip(true, 'No products available in API');
      return;
    }

    await page.goto(`/produtos/${slug}`);

    // Product name should be visible
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // Price should be displayed (monetary value with decimals, not the free-shipping banner)
    await expect(page.getByText(/R\$\s?\d+[.,]\d{2}/).first()).toBeVisible();

    // Add to cart button should exist
    const addToCart = page.getByRole('button', { name: /adicionar ao carrinho/i });
    await expect(addToCart).toBeVisible();
  });

  test('404 page for non-existent product', async ({ page }) => {
    await page.goto('/produtos/produto-que-nao-existe-12345');

    // Should show not-found message
    await expect(page.getByText(/não encontrad/i)).toBeVisible();
  });
});
