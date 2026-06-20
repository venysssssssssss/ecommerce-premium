import { test, expect, type APIRequestContext, type Page } from '@playwright/test';

const API = 'http://localhost:8000/api/v1';
const templates = ['hangar', 'obra', 'bossa'] as const;

type VisualTarget = { name: string; path: string };

async function firstProduct(request: APIRequestContext): Promise<{ slug: string; variantId: string } | null> {
  const productsRes = await request.get(`${API}/public/products?per_page=1&status=published`);
  const productsJson = await productsRes.json();
  const slug = productsJson.data?.[0]?.slug;
  if (!slug) return null;

  const detailRes = await request.get(`${API}/public/products/${slug}`);
  const detailJson = await detailRes.json();
  const variantId = detailJson.data?.variants?.[0]?.id;
  return variantId ? { slug, variantId } : null;
}

async function cartWithItem(request: APIRequestContext, variantId: string): Promise<string | null> {
  const cartRes = await request.post(`${API}/cart`);
  const cartJson = await cartRes.json();
  const cartId = cartJson.data?.id;
  if (!cartId) return null;

  const addRes = await request.post(`${API}/cart/${cartId}/items`, {
    data: { variant_id: variantId, quantity: 1 },
  });
  if (!addRes.ok()) return null;
  return cartId;
}

async function seedCartInBrowser(page: Page, cartId: string) {
  await page.addInitScript((id) => {
    const stored = localStorage.getItem('fastshopping-cart');
    const parsed = stored ? JSON.parse(stored) : {};
    parsed.state = { ...parsed.state, cartId: id };
    localStorage.setItem('fastshopping-cart', JSON.stringify(parsed));
  }, cartId);
}

async function prepareVisualPage(page: Page, template: string, target: VisualTarget) {
  await page.goto(target.path, { waitUntil: 'domcontentloaded' });
  await page.locator('html').evaluate((node, value) => node.setAttribute('data-template', value), template);
  // PDP/checkout fetch their data client-side; on slower (mobile) emulation the
  // 250ms wait used to race the fetch, leaving the page without its <h1> and
  // producing a thin screenshot. Wait for the page's main heading to render.
  // (networkidle is unusable here — Next dev keeps an HMR websocket open.)
  await page.locator('h1').first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  // Listing/detail pages lazy-load content (images, sections) on scroll, so a
  // full-page screenshot's height is non-deterministic until everything is in.
  // Scroll through the page, then wait for the document height to settle.
  await page.evaluate(async () => {
    await new Promise<void>((resolve) => {
      let last = -1;
      let stableTicks = 0;
      const step = 600;
      const timer = setInterval(() => {
        window.scrollBy(0, step);
        const h = document.body.scrollHeight;
        const atBottom = window.scrollY + window.innerHeight >= h - 2;
        stableTicks = h === last ? stableTicks + 1 : 0;
        last = h;
        if (atBottom && stableTicks >= 3) {
          clearInterval(timer);
          window.scrollTo(0, 0);
          resolve();
        }
      }, 120);
    });
  });
  await page.waitForTimeout(300);
}

async function criticalA11ySmoke(page: Page) {
  const issues = await page.evaluate(() => {
    const result: string[] = [];
    document.querySelectorAll('img').forEach((img, index) => {
      if (!img.hasAttribute('alt')) result.push(`img[${index}] sem alt`);
    });
    document.querySelectorAll('input, textarea, select').forEach((field, index) => {
      const element = field as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
      if (element.type === 'hidden') return;
      const id = element.getAttribute('id');
      const hasLabel =
        (!!id && !!document.querySelector(`label[for="${CSS.escape(id)}"]`)) ||
        !!element.closest('label');
      const hasName = !!(
        element.getAttribute('aria-label') ||
        element.getAttribute('aria-labelledby') ||
        element.getAttribute('placeholder') ||
        hasLabel
      );
      if (!hasName) result.push(`${element.tagName.toLowerCase()}[${index}] sem nome acessível`);
    });
    document.querySelectorAll('button, a').forEach((node, index) => {
      const element = node as HTMLElement;
      const text = element.innerText.trim();
      const hasName = !!(
        text ||
        element.getAttribute('aria-label') ||
        element.getAttribute('aria-labelledby') ||
        element.getAttribute('title')
      );
      if (!hasName) result.push(`${element.tagName.toLowerCase()}[${index}] sem nome acessível`);
    });
    const h1Count = document.querySelectorAll('h1').length;
    if (h1Count === 0) result.push('página sem h1');
    return result;
  });
  expect(issues).toEqual([]);
}

test.describe('Sprint 11 visual baseline and critical a11y', () => {
  // 9–15 client-rendered page loads + screenshots per test; far beyond the
  // default 30s, especially under mobile (Pixel 5) CPU emulation.
  test.describe.configure({ timeout: 120_000 });

  test('desktop snapshots for Hangar, Obra and Bossa on critical pages', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'Desktop baseline only runs on chromium project');
    const product = await firstProduct(request);
    test.skip(!product, 'No product available for visual baseline');
    const cartId = await cartWithItem(request, product!.variantId);
    test.skip(!cartId, 'Could not create cart for visual baseline');
    await seedCartInBrowser(page, cartId!);

    const targets: VisualTarget[] = [
      { name: 'home', path: '/' },
      { name: 'plp', path: '/produtos' },
      { name: 'pdp', path: `/produtos/${product!.slug}` },
      { name: 'cart', path: '/carrinho' },
      { name: 'checkout', path: `/checkout/${cartId}` },
    ];

    for (const template of templates) {
      for (const target of targets) {
        await prepareVisualPage(page, template, target);
        await criticalA11ySmoke(page);
        await expect(page).toHaveScreenshot(`${template}-${target.name}-desktop.png`, {
          fullPage: true,
          animations: 'disabled',
          maxDiffPixelRatio: 0.03,
        });
      }
    }
  });

  test('mobile snapshots for Hangar, Obra and Bossa on home, PDP and checkout', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'Mobile baseline only runs on mobile project');
    const product = await firstProduct(request);
    test.skip(!product, 'No product available for mobile visual baseline');
    const cartId = await cartWithItem(request, product!.variantId);
    test.skip(!cartId, 'Could not create cart for mobile visual baseline');
    await seedCartInBrowser(page, cartId!);

    const targets: VisualTarget[] = [
      { name: 'home', path: '/' },
      { name: 'pdp', path: `/produtos/${product!.slug}` },
      { name: 'checkout', path: `/checkout/${cartId}` },
    ];

    for (const template of templates) {
      for (const target of targets) {
        await prepareVisualPage(page, template, target);
        await criticalA11ySmoke(page);
        await expect(page).toHaveScreenshot(`${template}-${target.name}-mobile.png`, {
          fullPage: true,
          animations: 'disabled',
          maxDiffPixelRatio: 0.03,
        });
      }
    }
  });
});
