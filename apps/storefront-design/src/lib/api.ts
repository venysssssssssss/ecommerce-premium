import { PaymentMethod, type ListResponse, type Product } from '@fastshopping/types';
import { getCategories, getProductBySlug, listProducts } from '@/mocks/catalog';
import {
  addCartItem,
  addProductReview,
  applyCouponToCart,
  applyShippingToCart,
  completeCheckout,
  createCart,
  getCart,
  getCustomerOrder,
  getProductReviews,
  listCustomerOrders,
  loginOrBootstrapUser,
  registerDesignUser,
  removeCartItem,
  removeCouponFromCart,
  startCheckout,
  updateCartItem,
} from '@/mocks/runtime';

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | undefined>;
}

function normalizeEndpoint(endpoint: string): string {
  return endpoint.startsWith('/api/v1') ? endpoint.replace('/api/v1', '') : endpoint;
}

function toNumber(value: string | number | undefined, fallback: number) {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseBody(body?: BodyInit | null): any {
  if (!body) return undefined;
  if (typeof body === 'string') {
    return JSON.parse(body);
  }
  return body;
}

async function resolveRoute<T>(endpoint: string, method: string, params?: Record<string, string | number | undefined>, body?: unknown): Promise<T> {
  const normalized = normalizeEndpoint(endpoint);

  if (method === 'GET' && normalized === '/public/categories') {
    return { data: getCategories(), meta: { page: 1, per_page: getCategories().length, total: getCategories().length, total_pages: 1 } } as T;
  }

  if (method === 'GET' && normalized === '/public/products') {
    return listProducts({
      category: typeof params?.category === 'string' ? params.category : undefined,
      search: typeof params?.search === 'string' ? params.search : undefined,
      sort: typeof params?.sort === 'string' ? params.sort : undefined,
      featured:
        typeof params?.featured === 'number'
          ? String(params.featured)
          : (params?.featured as string | boolean | undefined),
      page: params?.page,
      per_page: params?.per_page,
    }) as T;
  }

  if (method === 'GET' && normalized.startsWith('/public/products/')) {
    const slug = normalized.replace('/public/products/', '');
    const product = getProductBySlug(slug);
    if (!product) throw new Error('Produto não encontrado');
    return { data: product } as T;
  }

  if (method === 'POST' && normalized === '/auth/login') {
    return loginOrBootstrapUser(body as { email: string; password: string }) as T;
  }

  if (method === 'POST' && normalized === '/auth/register') {
    return registerDesignUser(body as { name: string; email: string; password: string; phone?: string }) as T;
  }

  if (method === 'POST' && normalized === '/cart') {
    return { data: createCart() } as T;
  }

  if (method === 'GET' && normalized.startsWith('/cart/')) {
    const cartId = normalized.replace('/cart/', '');
    return { data: getCart(cartId) } as T;
  }

  if (method === 'POST' && /\/cart\/[^/]+\/items$/.test(normalized)) {
    const [, cartId] = normalized.match(/^\/cart\/([^/]+)\/items$/) || [];
    if (!cartId) throw new Error('Carrinho inválido');
    const payload = body as { variant_id: string; quantity: number };
    return { data: addCartItem(cartId, payload.variant_id, payload.quantity) } as T;
  }

  if (method === 'PATCH' && /\/cart\/[^/]+\/items\/[^/]+$/.test(normalized)) {
    const [, cartId, itemId] = normalized.match(/^\/cart\/([^/]+)\/items\/([^/]+)$/) || [];
    if (!cartId || !itemId) throw new Error('Item de carrinho inválido');
    const payload = body as { quantity: number };
    return { data: updateCartItem(cartId, itemId, payload.quantity) } as T;
  }

  if (method === 'DELETE' && /\/cart\/[^/]+\/items\/[^/]+$/.test(normalized)) {
    const [, cartId, itemId] = normalized.match(/^\/cart\/([^/]+)\/items\/([^/]+)$/) || [];
    if (!cartId || !itemId) throw new Error('Item de carrinho inválido');
    return { data: removeCartItem(cartId, itemId) } as T;
  }

  if (method === 'POST' && /\/cart\/[^/]+\/shipping$/.test(normalized)) {
    const [, cartId] = normalized.match(/^\/cart\/([^/]+)\/shipping$/) || [];
    if (!cartId) throw new Error('Carrinho inválido');
    const payload = body as { zip_code: string };
    return { data: applyShippingToCart(cartId, payload.zip_code) } as T;
  }

  if (method === 'POST' && /\/cart\/[^/]+\/coupons$/.test(normalized)) {
    const [, cartId] = normalized.match(/^\/cart\/([^/]+)\/coupons$/) || [];
    if (!cartId) throw new Error('Carrinho inválido');
    const payload = body as { code: string };
    return { data: applyCouponToCart(cartId, payload.code) } as T;
  }

  if (method === 'DELETE' && /\/cart\/[^/]+\/coupons\/[^/]+$/.test(normalized)) {
    const [, cartId] = normalized.match(/^\/cart\/([^/]+)\/coupons\/([^/]+)$/) || [];
    if (!cartId) throw new Error('Carrinho inválido');
    return { data: removeCouponFromCart(cartId) } as T;
  }

  if (method === 'POST' && /\/checkout\/[^/]+\/start$/.test(normalized)) {
    const [, cartId] = normalized.match(/^\/checkout\/([^/]+)\/start$/) || [];
    if (!cartId) throw new Error('Checkout inválido');
    return { data: startCheckout(cartId, body as any) } as T;
  }

  if (method === 'POST' && /\/checkout\/[^/]+\/complete$/.test(normalized)) {
    const [, cartId] = normalized.match(/^\/checkout\/([^/]+)\/complete$/) || [];
    if (!cartId) throw new Error('Checkout inválido');
    const payload = body as { method: PaymentMethod };
    return { data: completeCheckout(cartId, payload.method) } as T;
  }

  if (method === 'GET' && normalized.startsWith('/customer/products/') && normalized.endsWith('/reviews')) {
    const productId = normalized.replace('/customer/products/', '').replace('/reviews', '').replace(/\/$/, '');
    return { data: getProductReviews(productId) } as T;
  }

  if (method === 'POST' && normalized.startsWith('/customer/products/') && normalized.endsWith('/reviews')) {
    const productId = normalized.replace('/customer/products/', '').replace('/reviews', '').replace(/\/$/, '');
    return { data: addProductReview(productId, body as { rating: number; title: string; comment: string }) } as T;
  }

  if (method === 'GET' && normalized === '/customer/orders') {
    const limit = toNumber(params?.limit, 20);
    return { data: listCustomerOrders(limit) } as T;
  }

  if (method === 'GET' && normalized.startsWith('/customer/orders/')) {
    const orderId = normalized.replace('/customer/orders/', '');
    const order = getCustomerOrder(orderId);
    if (!order) throw new Error('Pedido não encontrado');
    return { data: order } as T;
  }

  throw new Error(`Endpoint mock não implementado: ${method} ${normalized}`);
}

async function apiRequest<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { params, body, method = 'GET' } = options;
  return resolveRoute<T>(endpoint, method, params, parseBody(body));
}

export const api = {
  get: <T>(endpoint: string, params?: Record<string, string | number | undefined>) =>
    apiRequest<T>(endpoint, { method: 'GET', params }),

  post: <T>(endpoint: string, body?: unknown) =>
    apiRequest<T>(endpoint, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),

  patch: <T>(endpoint: string, body?: unknown) =>
    apiRequest<T>(endpoint, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),

  delete: <T>(endpoint: string) =>
    apiRequest<T>(endpoint, { method: 'DELETE' }),
};
