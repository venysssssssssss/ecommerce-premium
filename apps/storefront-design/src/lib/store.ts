import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Cart, CartItem } from '@fastshopping/types';

interface CartState {
  cart: Cart | null;
  cartId: string | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  setCartId: (id: string) => void;
  setCart: (cart: Cart) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearCart: () => void;

  // Computed
  itemCount: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      cart: null,
      cartId: null,
      isLoading: false,
      error: null,

      setCartId: (id) => set({ cartId: id }),
      setCart: (cart) => set({ cart, cartId: cart.id }),
      setLoading: (isLoading) => set({ isLoading }),
      setError: (error) => set({ error }),
      clearCart: () => set({ cart: null, cartId: null, error: null }),

      itemCount: () => {
        const cart = get().cart;
        if (!cart) return 0;
        return cart.items.reduce((sum, item) => sum + item.quantity, 0);
      },
    }),
    {
      name: 'fastshopping-cart',
      partialize: (state) => ({ cartId: state.cartId }),
    }
  )
);
