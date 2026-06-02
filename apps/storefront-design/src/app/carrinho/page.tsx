'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2, Plus, Minus, ShoppingCart, ArrowRight, Tag, PackageOpen, Truck } from 'lucide-react';
import { api } from '@/lib/api';
import { useCartStore } from '@/lib/store';
import { formatPrice } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@fastshopping/ui';
import type { ApiResponse, Cart } from '@fastshopping/types';

export default function CartPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { cartId, setCartId, setCart, clearCart } = useCartStore();
  const [zipCode, setZipCode] = useState('');
  const [shippingError, setShippingError] = useState<string | null>(null);

  const { data, isLoading } = useQuery<ApiResponse<Cart>>({
    queryKey: ['cart', cartId],
    queryFn: () => api.get(`/cart/${cartId}`),
    enabled: !!cartId,
  });

  const cart = data?.data;

  const calculateShippingMutation = useMutation({
    mutationFn: async (cep: string) => {
      return api.post(`/cart/${cartId}/shipping`, { zip_code: cep });
    },
    onSuccess: (res: any) => {
      if (res.data) setCart(res.data);
      queryClient.invalidateQueries({ queryKey: ['cart', cartId] });
      setShippingError(null);
    },
    onError: (err: any) => {
      setShippingError(err.message || 'Erro ao calcular frete');
    },
  });

  const handleCalculateShipping = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCep = zipCode.replace(/\D/g, '');
    if (cleanCep.length !== 8) {
      setShippingError('CEP inválido (deve conter 8 dígitos)');
      return;
    }
    calculateShippingMutation.mutate(cleanCep);
  };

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

  const removeCouponMutation = useMutation({
    mutationFn: async (code: string) => {
      return api.delete(`/cart/${cartId}/coupons/${code}`);
    },
    onSuccess: (res: any) => {
      if (res.data) setCart(res.data);
      queryClient.invalidateQueries({ queryKey: ['cart', cartId] });
    },
  });

  // Decrement quantity: remove item if quantity would go to 0
  const handleDecrement = (itemId: string, currentQty: number) => {
    if (currentQty <= 1) {
      removeItemMutation.mutate(itemId);
    } else {
      updateItemMutation.mutate({ itemId, quantity: currentQty - 1 });
    }
  };

  if (!cartId) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20">
        <EmptyState
          icon={<PackageOpen className="h-16 w-16 text-premium-muted" />}
          title="Carrinho vazio"
          description="Adicione produtos para começar suas compras."
          action={
            <Link href="/produtos">
              <Button>
                Ver Produtos
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          }
        />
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
      <div className="max-w-3xl mx-auto px-4 py-20">
        <EmptyState
          icon={<PackageOpen className="h-16 w-16 text-premium-muted" />}
          title="Carrinho vazio"
          description="Adicione produtos para começar suas compras."
          action={
            <Link href="/produtos">
              <Button>
                Ver Produtos
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Carrinho</h1>

      {/* Items */}
      <div className="space-y-4 mb-6">
        {cart.items.map((item) => (
          <div key={item.id} className="card-premium p-4 flex gap-4">
            {/* Image */}
            <div className="h-24 w-24 bg-surface rounded-xl flex items-center justify-center shrink-0 overflow-hidden">
              {item.image_url ? (
                <img
                  src={item.image_url}
                  alt={item.product_name}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                    (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
                  }}
                />
              ) : null}
              <ShoppingCart
                className={`h-8 w-8 text-gold/30 ${item.image_url ? 'hidden' : ''}`}
                aria-hidden="true"
              />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <Link
                href={`/produtos/${item.product_id || '#'}`}
                className="font-medium text-premium-text truncate hover:text-gold transition-colors block"
              >
                {item.product_name}
              </Link>
              {item.variant_name && (
                <p className="text-sm text-premium-muted">{item.variant_name}</p>
              )}
              <p className="text-sm font-semibold text-gold mt-1">
                {formatPrice(item.unit_price)}
              </p>
            </div>

            {/* Quantity */}
            <div className="flex items-center gap-3">
              <div className="flex items-center border border-border rounded-lg">
                <button
                  onClick={() => handleDecrement(item.id, item.quantity)}
                  className="p-2 text-premium-muted hover:text-premium-text disabled:opacity-30"
                  disabled={updateItemMutation.isPending || removeItemMutation.isPending}
                  aria-label={`Diminuir quantidade de ${item.product_name}`}
                >
                  <Minus className="h-3 w-3" aria-hidden="true" />
                </button>
                <span className="px-3 text-sm font-medium min-w-[2ch] text-center">
                  {item.quantity}
                </span>
                <button
                  onClick={() =>
                    updateItemMutation.mutate({
                      itemId: item.id,
                      quantity: item.quantity + 1,
                    })
                  }
                  className="p-2 text-premium-muted hover:text-premium-text disabled:opacity-30"
                  disabled={updateItemMutation.isPending}
                  aria-label={`Aumentar quantidade de ${item.product_name}`}
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              <button
                onClick={() => removeItemMutation.mutate(item.id)}
                className="p-2 text-premium-muted hover:text-danger transition-colors"
                disabled={removeItemMutation.isPending}
                aria-label={`Remover ${item.product_name} do carrinho`}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Coupon */}
      <div className="card-premium p-4 mb-6">
        <div className="flex items-center gap-2 mb-3">
          <Tag className="h-4 w-4 text-gold" aria-hidden="true" />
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
          <label htmlFor="coupon-input" className="sr-only">
            Código do cupom
          </label>
          <input
            id="coupon-input"
            name="coupon"
            placeholder="Digite o código"
            className="input-premium flex-1 text-sm"
          />
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            disabled={applyCouponMutation.isPending}
          >
            {applyCouponMutation.isPending ? '...' : 'Aplicar'}
          </Button>
        </form>
        {applyCouponMutation.isError && (
          <p className="text-xs text-danger mt-2">
            {(applyCouponMutation.error as Error)?.message || 'Cupom inválido'}
          </p>
        )}
        {cart.coupon_code && (
          <div className="mt-2 flex items-center justify-between">
            <span className="text-sm text-success">Cupom {cart.coupon_code} aplicado</span>
            <button
              onClick={() => removeCouponMutation.mutate(cart.coupon_code!)}
              className="text-xs text-danger hover:underline disabled:opacity-50"
              disabled={removeCouponMutation.isPending}
            >
              {removeCouponMutation.isPending ? 'Removendo...' : 'Remover'}
            </button>
          </div>
        )}
      </div>

      {/* Shipping Calculation */}
      <div className="card-premium p-4 mb-6">
        <div className="flex items-center gap-2 mb-3">
          <Truck className="h-4 w-4 text-gold" aria-hidden="true" />
          <span className="text-sm font-medium text-premium-text">Calcular frete</span>
        </div>
        <form onSubmit={handleCalculateShipping} className="flex gap-2">
          <label htmlFor="shipping-input" className="sr-only">
            CEP de destino
          </label>
          <input
            id="shipping-input"
            name="zip_code"
            value={zipCode}
            onChange={(e) => setZipCode(e.target.value)}
            placeholder="00000-000"
            className="input-premium flex-1 text-sm"
          />
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            disabled={calculateShippingMutation.isPending}
          >
            {calculateShippingMutation.isPending ? '...' : 'Calcular'}
          </Button>
        </form>
        {shippingError && (
          <p className="text-xs text-danger mt-2">{shippingError}</p>
        )}
      </div>

      {/* Totals */}
      <div className="card-premium p-6">
        <div className="space-y-2 mb-4">
          <div className="flex justify-between text-sm">
            <span className="text-premium-muted">Subtotal</span>
            <span className="text-premium-text">{formatPrice(cart.subtotal)}</span>
          </div>
          {cart.discount > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-success">Desconto</span>
              <span className="text-success">-{formatPrice(cart.discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span className="text-premium-muted">Frete</span>
            <span className="text-premium-text">
              {cart.shipping_cost > 0 ? formatPrice(cart.shipping_cost) : 'A calcular'}
            </span>
          </div>
          <div className="border-t border-border pt-2 flex justify-between">
            <span className="text-base font-bold text-premium-text">Total</span>
            <span className="text-base font-bold text-gold">{formatPrice(cart.total)}</span>
          </div>
        </div>

        <Button
          size="lg"
          className="w-full"
          onClick={() => router.push(`/checkout/${cartId}`)}
          disabled={cart.items.length === 0}
        >
          Finalizar Compra
          <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
