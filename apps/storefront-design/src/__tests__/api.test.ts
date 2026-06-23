import { beforeEach, describe, expect, it } from 'vitest';
import type { ApiResponse, Cart, CheckoutCompleteResponse, ListResponse, Product } from '@fastshopping/types';
import { api } from '@/lib/api';

describe('design storefront api', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns featured products from local catalog', async () => {
    const response = await api.get<ListResponse<Product>>('/public/products', {
      featured: 'true',
      per_page: 2,
      page: 1,
    });

    expect(response.data.length).toBeGreaterThan(0);
    expect(response.meta?.page).toBe(1);
    expect(response.data.every((product: any) => product.is_featured)).toBe(true);
  });

  it('creates a cart and adds an item using mock runtime state', async () => {
    const cartResponse = await api.post<ApiResponse<{ id: string }>>('/cart');
    const cartId = cartResponse.data.id;

    const updatedCart = await api.post<ApiResponse<Cart>>(`/cart/${cartId}/items`, {
      variant_id: 'variant-iphone-15-128-natural',
      quantity: 2,
    });

    expect(updatedCart.data.id).toBe(cartId);
    expect(updatedCart.data.item_count).toBe(2);
    expect(updatedCart.data.items).toHaveLength(1);
  });

  it('completes a mock checkout and returns confirmation payload', async () => {
    const cartResponse = await api.post<ApiResponse<{ id: string }>>('/cart');
    const cartId = cartResponse.data.id;

    await api.post<ApiResponse<Cart>>(`/cart/${cartId}/items`, {
      variant_id: 'variant-iphone-15-128-natural',
      quantity: 1,
    });

    await api.post(`/checkout/${cartId}/start`, {
      customer: {
        name: 'Cliente Demo',
        email: 'demo@fastshopping.com',
        phone: '11999999999',
        document: '52998224725',
      },
      shipping: {
        method: 'store_pickup',
      },
    });

    const confirmation = await api.post<ApiResponse<CheckoutCompleteResponse>>(`/checkout/${cartId}/complete`, {
      method: 'pix',
    });

    expect(confirmation.data.order_id).toBeTruthy();
    expect(confirmation.data.payment_method).toBe('pix');
    expect(confirmation.data.order_number).toContain('TC-');
  });
});
