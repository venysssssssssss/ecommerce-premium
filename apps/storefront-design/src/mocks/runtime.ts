import {
  OrderStatus,
  PaymentMethod,
  ShippingMethod,
  type Cart,
  type CheckoutCompleteResponse,
  type Order,
  type Review,
} from '@fastshopping/types';
import {
  buildCheckoutResponse,
  getInitialReviews,
  getProductAndVariantByVariantId,
  getProductById,
  getSeedOrders,
} from '@/mocks/catalog';
import { lookupAddressByZipCode as findZipAddress } from '@/mocks/catalog';

const STORAGE_KEYS = {
  users: 'storefront-design-users',
  carts: 'storefront-design-carts',
  reviews: 'storefront-design-reviews',
  orders: 'storefront-design-orders',
  checkoutSessions: 'storefront-design-checkout-sessions',
} as const;

interface DemoUser {
  id: string;
  name: string;
  email: string;
  role: string;
  is_admin: boolean;
  is_active: boolean;
  phone?: string;
}

interface CheckoutSessionPayload {
  customer: {
    name: string;
    email?: string;
    phone: string;
    document?: string;
  };
  shipping: {
    method: 'store_pickup' | 'delivery' | 'local_delivery';
    street?: string;
    number?: string;
    complement?: string;
    neighborhood?: string;
    city?: string;
    state?: string;
    zip_code?: string;
    recipient_name?: string;
    recipient_phone?: string;
  };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function safeJsonParse<T>(value: string | null, fallback: T): T {
  if (!value) return clone(fallback);
  try {
    return JSON.parse(value) as T;
  } catch {
    return clone(fallback);
  }
}

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') {
    return clone(fallback);
  }
  return safeJsonParse<T>(window.localStorage.getItem(key), fallback);
}

function writeStorage<T>(key: string, value: T) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function getNowIso() {
  return new Date().toISOString();
}

function demoUser(): DemoUser {
  return {
    id: 'user-demo',
    name: 'Cliente Demo',
    email: 'demo@fastshopping.com',
    role: 'customer',
    is_admin: false,
    is_active: true,
    phone: '11999999999',
  };
}

function getUsers(): DemoUser[] {
  const fallback = [demoUser()];
  return readStorage<DemoUser[]>(STORAGE_KEYS.users, fallback);
}

function saveUsers(users: DemoUser[]) {
  writeStorage(STORAGE_KEYS.users, users);
}

function getCarts(): Record<string, Cart> {
  return readStorage<Record<string, Cart>>(STORAGE_KEYS.carts, {});
}

function saveCarts(carts: Record<string, Cart>) {
  writeStorage(STORAGE_KEYS.carts, carts);
}

function getReviews(): Review[] {
  return readStorage<Review[]>(STORAGE_KEYS.reviews, getInitialReviews());
}

function saveReviews(reviews: Review[]) {
  writeStorage(STORAGE_KEYS.reviews, reviews);
}

function getOrders(): Order[] {
  return readStorage<Order[]>(STORAGE_KEYS.orders, getSeedOrders());
}

function saveOrders(orders: Order[]) {
  writeStorage(STORAGE_KEYS.orders, orders);
}

function getCheckoutSessions(): Record<string, CheckoutSessionPayload> {
  return readStorage<Record<string, CheckoutSessionPayload>>(STORAGE_KEYS.checkoutSessions, {});
}

function saveCheckoutSessions(sessions: Record<string, CheckoutSessionPayload>) {
  writeStorage(STORAGE_KEYS.checkoutSessions, sessions);
}

function getCurrentAuthUser(): DemoUser | null {
  if (typeof window === 'undefined') return demoUser();
  const authState = safeJsonParse<any>(window.localStorage.getItem('fastshopping-auth'), null);
  return authState?.state?.user ?? authState?.user ?? null;
}

function getUnitPrice(amount: { promotional_price: number | null; price: number }) {
  return amount.promotional_price ?? amount.price;
}

function calculateDiscount(subtotal: number, couponCode: string | null): number {
  if (!couponCode) return 0;
  const normalized = couponCode.toUpperCase();
  if (normalized === 'DESIGN10') return Number((subtotal * 0.1).toFixed(2));
  if (normalized === 'VIP15') return Number((subtotal * 0.15).toFixed(2));
  if (normalized === 'FRETEGRATIS') return 0;
  return 0;
}

function recalculateCart(cart: Cart): Cart {
  const subtotal = cart.items.reduce((sum, item) => sum + item.total_price, 0);
  const discount = calculateDiscount(subtotal, cart.coupon_code);
  const shippingCost = cart.coupon_code?.toUpperCase() === 'FRETEGRATIS' ? 0 : cart.shipping_cost;
  const total = Number((subtotal - discount + shippingCost).toFixed(2));
  return {
    ...cart,
    subtotal,
    discount,
    shipping_cost: shippingCost,
    total,
    item_count: cart.items.reduce((sum, item) => sum + item.quantity, 0),
    updated_at: getNowIso(),
  };
}

function buildEmptyCart(cartId?: string): Cart {
  const now = getNowIso();
  return {
    id: cartId ?? makeId('cart'),
    session_id: makeId('session'),
    customer_id: null,
    subtotal: 0,
    discount: 0,
    shipping_cost: 0,
    total: 0,
    coupon_code: null,
    item_count: 0,
    items: [],
    created_at: now,
    updated_at: now,
  };
}

function ensureCart(cartId: string): Cart {
  const carts = getCarts();
  if (!carts[cartId]) {
    carts[cartId] = buildEmptyCart(cartId);
    saveCarts(carts);
  }
  return clone(carts[cartId]);
}

export function loginOrBootstrapUser(payload: { email: string; password: string }) {
  if (!payload.email || !payload.password) {
    throw new Error('Informe e-mail e senha para acessar o ambiente de design');
  }

  const users = getUsers();
  const existing = users.find((user) => user.email.toLowerCase() === payload.email.toLowerCase());
  if (existing) {
    return {
      access_token: `design-token-${existing.id}`,
      token_type: 'bearer',
      user: existing,
    };
  }

  const generated = {
    id: makeId('user'),
    name: payload.email.split('@')[0].replace(/[._-]+/g, ' ').replace(/(^|\s)\w/g, (letter) => letter.toUpperCase()).trim(),
    email: payload.email,
    role: 'customer',
    is_admin: false,
    is_active: true,
  };
  users.push(generated);
  saveUsers(users);

  return {
    access_token: `design-token-${generated.id}`,
    token_type: 'bearer',
    user: generated,
  };
}

export function registerDesignUser(payload: { name: string; email: string; password: string; phone?: string }) {
  const users = getUsers();
  if (users.some((user) => user.email.toLowerCase() === payload.email.toLowerCase())) {
    throw new Error('Já existe um usuário com este e-mail no ambiente de design');
  }

  const user: DemoUser = {
    id: makeId('user'),
    name: payload.name,
    email: payload.email,
    role: 'customer',
    is_admin: false,
    is_active: true,
    phone: payload.phone,
  };
  users.push(user);
  saveUsers(users);

  return {
    access_token: `design-token-${user.id}`,
    token_type: 'bearer',
    user,
  };
}

export function createCart() {
  const carts = getCarts();
  const cart = buildEmptyCart();
  carts[cart.id] = cart;
  saveCarts(carts);
  return { id: cart.id };
}

export function getCart(cartId: string): Cart {
  return ensureCart(cartId);
}

export function addCartItem(cartId: string, variantId: string, quantity: number): Cart {
  const match = getProductAndVariantByVariantId(variantId);
  if (!match) {
    throw new Error('Variação não encontrada no catálogo de design');
  }

  const carts = getCarts();
  const cart = carts[cartId] ?? buildEmptyCart(cartId);
  const existing = cart.items.find((item) => item.variant_id === variantId);
  const unitPrice = getUnitPrice(match.variant);

  if (existing) {
    existing.quantity += quantity;
    existing.total_price = Number((existing.quantity * existing.unit_price).toFixed(2));
  } else {
    cart.items.push({
      id: makeId('cart-item'),
      variant_id: match.variant.id,
      product_id: match.product.slug,
      product_name: match.product.name,
      variant_name: match.variant.name,
      sku: match.variant.sku,
      quantity,
      unit_price: unitPrice,
      total_price: Number((unitPrice * quantity).toFixed(2)),
      image_url: match.product.images[0]?.url ?? '',
    });
  }

  carts[cartId] = recalculateCart(cart);
  saveCarts(carts);
  return clone(carts[cartId]);
}

export function updateCartItem(cartId: string, itemId: string, quantity: number): Cart {
  const carts = getCarts();
  const cart = carts[cartId] ?? buildEmptyCart(cartId);
  cart.items = cart.items
    .map((item) =>
      item.id === itemId
        ? {
            ...item,
            quantity,
            total_price: Number((item.unit_price * quantity).toFixed(2)),
          }
        : item
    )
    .filter((item) => item.quantity > 0);
  carts[cartId] = recalculateCart(cart);
  saveCarts(carts);
  return clone(carts[cartId]);
}

export function removeCartItem(cartId: string, itemId: string): Cart {
  const carts = getCarts();
  const cart = carts[cartId] ?? buildEmptyCart(cartId);
  cart.items = cart.items.filter((item) => item.id !== itemId);
  carts[cartId] = recalculateCart(cart);
  saveCarts(carts);
  return clone(carts[cartId]);
}

export function applyShippingToCart(cartId: string, zipCode: string): Cart {
  const carts = getCarts();
  const cart = carts[cartId] ?? buildEmptyCart(cartId);
  const address = findZipAddress(zipCode);
  if (!address) {
    throw new Error('CEP inválido para o ambiente de design');
  }
  cart.shipping_cost = address.state === 'SP' ? 19.9 : 29.9;
  carts[cartId] = recalculateCart(cart);
  saveCarts(carts);
  return clone(carts[cartId]);
}

export function applyCouponToCart(cartId: string, code: string): Cart {
  const normalized = code.trim().toUpperCase();
  if (!['DESIGN10', 'VIP15', 'FRETEGRATIS'].includes(normalized)) {
    throw new Error('Cupom não encontrado no ambiente de design');
  }
  const carts = getCarts();
  const cart = carts[cartId] ?? buildEmptyCart(cartId);
  cart.coupon_code = normalized;
  carts[cartId] = recalculateCart(cart);
  saveCarts(carts);
  return clone(carts[cartId]);
}

export function removeCouponFromCart(cartId: string): Cart {
  const carts = getCarts();
  const cart = carts[cartId] ?? buildEmptyCart(cartId);
  cart.coupon_code = null;
  carts[cartId] = recalculateCart(cart);
  saveCarts(carts);
  return clone(carts[cartId]);
}

export function getProductReviews(productId: string): Review[] {
  return getReviews().filter((review) => review.product_id === productId);
}

export function addProductReview(productId: string, payload: { rating: number; title: string; comment: string }) {
  const currentUser = getCurrentAuthUser();
  if (!currentUser) {
    throw new Error('Faça login para avaliar no ambiente de design');
  }
  if (!getProductById(productId)) {
    throw new Error('Produto não encontrado');
  }

  const reviews = getReviews();
  const review: Review = {
    id: makeId('review'),
    product_id: productId,
    user_id: currentUser.id,
    user_name: currentUser.name,
    rating: payload.rating,
    title: payload.title,
    comment: payload.comment,
    is_approved: true,
    created_at: getNowIso(),
  };
  reviews.unshift(review);
  saveReviews(reviews);
  return review;
}

export function startCheckout(cartId: string, payload: CheckoutSessionPayload) {
  const cart = ensureCart(cartId);
  if (cart.items.length === 0) {
    throw new Error('Carrinho vazio para iniciar o checkout');
  }
  const sessions = getCheckoutSessions();
  sessions[cartId] = payload;
  saveCheckoutSessions(sessions);
  return { cart_id: cartId, started: true };
}

export function completeCheckout(cartId: string, paymentMethod: PaymentMethod): CheckoutCompleteResponse {
  const carts = getCarts();
  const cart = carts[cartId] ?? buildEmptyCart(cartId);
  if (cart.items.length === 0) {
    throw new Error('Carrinho vazio para concluir o checkout');
  }

  const sessions = getCheckoutSessions();
  const session = sessions[cartId] ?? {
    customer: {
      name: getCurrentAuthUser()?.name ?? 'Cliente Demo',
      email: getCurrentAuthUser()?.email ?? 'demo@fastshopping.com',
      phone: getCurrentAuthUser()?.phone ?? '11999999999',
      document: '52998224725',
    },
    shipping: {
      method: 'store_pickup',
      recipient_name: getCurrentAuthUser()?.name ?? 'Cliente Demo',
      recipient_phone: getCurrentAuthUser()?.phone ?? '11999999999',
    },
  };

  const status = paymentMethod === PaymentMethod.PIX ? OrderStatus.PENDING_PAYMENT : OrderStatus.CONFIRMED;
  const now = getNowIso();
  const order: Order = {
    id: makeId('order'),
    order_number: `TC-${new Date().getFullYear()}-${Math.floor(Math.random() * 900000 + 100000)}`,
    customer_name: session.customer.name,
    customer_email: session.customer.email || getCurrentAuthUser()?.email || 'demo@fastshopping.com',
    customer_phone: session.customer.phone,
    status,
    subtotal: cart.subtotal,
    discount: cart.discount,
    shipping_cost: cart.shipping_cost,
    total: cart.total,
    coupon_code: cart.coupon_code,
    shipping_method:
      session.shipping.method === 'delivery'
        ? ShippingMethod.DELIVERY
        : session.shipping.method === 'local_delivery'
        ? ShippingMethod.LOCAL_DELIVERY
        : ShippingMethod.STORE_PICKUP,
    tracking_code: status === OrderStatus.CONFIRMED ? `TRK-${Math.random().toString(36).slice(2, 8).toUpperCase()}` : null,
    notes: 'Pedido gerado no ambiente storefront-design.',
    items: cart.items.map((item) => ({
      id: makeId('order-item'),
      product_name: item.product_name,
      variant_name: item.variant_name,
      sku: item.sku,
      quantity: item.quantity,
      unit_price: item.unit_price,
      total_price: item.total_price,
      image_url: item.image_url,
    })),
    addresses: [
      {
        id: makeId('address'),
        type: session.shipping.method,
        street: session.shipping.street || 'Retirada na loja FAST SHOPPING',
        number: session.shipping.number || 's/n',
        complement: session.shipping.complement || '',
        neighborhood: session.shipping.neighborhood || 'Centro',
        city: session.shipping.city || 'São Paulo',
        state: session.shipping.state || 'SP',
        zip_code: session.shipping.zip_code || '01310930',
        recipient_name: session.shipping.recipient_name || session.customer.name,
        recipient_phone: session.shipping.recipient_phone || session.customer.phone,
      },
    ],
    payments: [
      {
        id: makeId('payment'),
        method: paymentMethod,
        amount: cart.total,
        status: paymentMethod === PaymentMethod.PIX ? 'pending' : 'approved',
        pix_code: paymentMethod === PaymentMethod.PIX ? `00020126580014BR.GOV.BCB.PIX0136fastshopping-design-${cart.id}` : null,
        pix_qr_code_url:
          paymentMethod === PaymentMethod.PIX
            ? 'https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=fastshopping-design-pix'
            : undefined,
        paid_at: paymentMethod === PaymentMethod.PIX ? null : now,
      },
    ],
    status_history: [
      {
        id: makeId('status'),
        old_status: 'draft',
        new_status: status,
        note: paymentMethod === PaymentMethod.PIX ? 'Aguardando pagamento PIX' : 'Pedido confirmado no ambiente de design',
        created_at: now,
      },
    ],
    created_at: now,
    updated_at: now,
  };

  const orders = getOrders();
  orders.unshift(order);
  saveOrders(orders);
  delete carts[cartId];
  saveCarts(carts);
  delete sessions[cartId];
  saveCheckoutSessions(sessions);

  return buildCheckoutResponse(order, paymentMethod);
}

export function listCustomerOrders(limit?: number): Order[] {
  const currentUser = getCurrentAuthUser();
  const orders = getOrders().filter((order) => !currentUser || order.customer_email === currentUser.email);
  return typeof limit === 'number' ? orders.slice(0, limit) : orders;
}

export function getCustomerOrder(orderId: string): Order | null {
  return listCustomerOrders().find((order) => order.id === orderId) ?? null;
}
