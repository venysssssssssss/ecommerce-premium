'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2, Plus, Minus, ShoppingCart, ArrowRight, Tag } from 'lucide-react';
import { api } from '@/lib/api';
import { useCartStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import type { ApiResponse, Cart } from '@thuram/types';

export default function CartPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { cartId, setCartId, setCart, clearCart } = useCartStore();

  const { data, isLoading } = useQuery<ApiResponse<Cart>>({
    queryKey: ['cart', cartId],
    queryFn: () => api.get(`/cart/${cartId}`),
    enabled: !!cartId,
  });

  const cart = data?.data;

  const updateItemMutation = useMutation({
    mutationFn: async ({ itemId, quantity }: { itemId: string; quantity: number }) => {
      return api.patch(`/cart/${cartId}/items/${itemId}`, { quantity });
    },
    onSuccess: (res: any) => {
      if (res.data) setCart(res.data);
      queryClient.invalidateQueries({ queryKey: ['cart', cartId] });
    },
  });

  const removeItemMutation = useMutation({
    mutationFn: async (itemId: string) => {
      return api.delete(`/cart/${cartId}/items/${itemId}`);
    },
    onSuccess: (res: any) => {
      if (res.data) setCart(res.data);
      queryClient.invalidateQueries({ queryKey: ['cart', cartId] });
    },
  });

  const applyCouponMutation = useMutation({
    mutationFn: async (code: string) => {
      return api.post(`/cart/${cartId}/coupons`, { code });
    },
    onSuccess: (res: any) => {
      if (res.data) setCart(res.data);
      queryClient.invalidateQueries({ queryKey: ['cart', cartId] });
    },
  });

  if (!cartId) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <ShoppingCart className="h-16 w-16 text-premium-muted mx-auto mb-4" />
        <h2 className="text-xl font-bold text-premium-text mb-2">
          Carrinho vazio
        </h2>
        <p className="text-premium-muted mb-6">
          Adicione produtos para começar suas compras.
        </p>
        <Link href="/produtos">
          <Button>
            Ver Produtos
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 animate-pulse space-y-4">
        <div className="h-8 bg-surface rounded w-1/4" />
        <div className="h-32 bg-surface rounded-2xl" />
        <div className="h-32 bg-surface rounded-2xl" />
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <ShoppingCart className="h-16 w-16 text-premium-muted mx-auto mb-4" />
        <h2 className="text-xl font-bold text-premium-text mb-2">
          Carrinho vazio
        </h2>
        <Link href="/produtos">
          <Button>
            Ver Produtos
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Carrinho</h1>

      {/* Items */}
      <div className="space-y-4 mb-6">
        {cart.items.map((item) => (
          <div
            key={item.id}
            className="card-premium p-4 flex gap-4"
          >
            {/* Image */}
            <div className="h-24 w-24 bg-surface rounded-xl flex items-center justify-center shrink-0">
              <ShoppingCart className="h-8 w-8 text-gold/30" />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-premium-text truncate">{item.product_name}</h3>
              {item.variant_name && (
                <p className="text-sm text-premium-muted">{item.variant_name}</p>
              )}
              <p className="text-sm font-semibold text-gold mt-1">
                R$ {item.unit_price.toFixed(2)}
              </p>
            </div>

            {/* Quantity */}
            <div className="flex items-center gap-3">
              <div className="flex items-center border border-border rounded-lg">
                <button
                  onClick={() =>
                    updateItemMutation.mutate({
                      itemId: item.id,
                      quantity: Math.max(0, item.quantity - 1),
                    })
                  }
                  className="p-2 text-premium-muted hover:text-premium-text disabled:opacity-30"
                  disabled={updateItemMutation.isPending}
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="px-3 text-sm font-medium">{item.quantity}</span>
                <button
                  onClick={() =>
                    updateItemMutation.mutate({
                      itemId: item.id,
                      quantity: item.quantity + 1,
                    })
                  }
                  className="p-2 text-premium-muted hover:text-premium-text disabled:opacity-30"
                  disabled={updateItemMutation.isPending}
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>

              <button
                onClick={() => removeItemMutation.mutate(item.id)}
                className="p-2 text-premium-muted hover:text-danger transition-colors"
                disabled={removeItemMutation.isPending}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Coupon */}
      <div className="card-premium p-4 mb-6">
        <div className="flex items-center gap-2 mb-3">
          <Tag className="h-4 w-4 text-gold" />
          <span className="text-sm font-medium text-premium-text">Cupom de desconto</span>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.target as HTMLFormElement;
            const input = form.elements.namedItem('coupon') as HTMLInputElement;
            if (input.value.trim()) {
              applyCouponMutation.mutate(input.value.trim().toUpperCase());
            }
          }}
          className="flex gap-2"
        >
          <input
            name="coupon"
            placeholder="Digite o código"
            className="input-premium flex-1 text-sm"
          />
          <Button type="submit" variant="secondary" size="sm" disabled={applyCouponMutation.isPending}>
            Aplicar
          </Button>
        </form>
        {cart.coupon_code && (
          <div className="mt-2 flex items-center justify-between">
            <span className="text-sm text-success">Cupom {cart.coupon_code} aplicado</span>
            <button
              onClick={() => {
                api.delete(`/cart/${cartId}/coupons/${cart.coupon_code}`).then((res: any) => {
                  if (res.data) setCart(res.data);
                });
              }}
              className="text-xs text-danger hover:underline"
            >
              Remover
            </button>
          </div>
        )}
      </div>

      {/* Totals */}
      <div className="card-premium p-6">
        <div className="space-y-2 mb-4">
          <div className="flex justify-between text-sm">
            <span className="text-premium-muted">Subtotal</span>
            <span className="text-premium-text">R$ {cart.subtotal.toFixed(2)}</span>
          </div>
          {cart.discount > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-success">Desconto</span>
              <span className="text-success">-R$ {cart.discount.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span className="text-premium-muted">Frete</span>
            <span className="text-premium-text">
              {cart.shipping_cost > 0 ? `R$ ${cart.shipping_cost.toFixed(2)}` : 'A calcular'}
            </span>
          </div>
          <div className="border-t border-border pt-2 flex justify-between">
            <span className="text-base font-bold text-premium-text">Total</span>
            <span className="text-base font-bold text-gold">R$ {cart.total.toFixed(2)}</span>
          </div>
        </div>

        <Button
          size="lg"
          className="w-full"
          onClick={() => router.push(`/checkout/${cartId}`)}
        >
          Finalizar Compra
          <ArrowRight className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}
