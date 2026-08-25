'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2, Plus, Minus, ShoppingCart, ArrowRight, Tag, PackageOpen, Truck, MessageCircle, Clock } from 'lucide-react';
import { api } from '@/lib/api';
import { useCartStore } from '@/lib/store';
import { formatDateBR, formatPrice } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@fastshopping/ui';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useStoreConfig } from '@/components/layout/Providers';
import type { ApiResponse, Cart, CartItem, SharedCart } from '@fastshopping/types';

export default function CartPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { cartId, setCartId, setCart, clearCart } = useCartStore();
  const config = useStoreConfig();
  const whatsapp = config.merch.whatsapp;
  const whatsappEnabled = whatsapp.enabled && /\d/.test(whatsapp.number);
  const [zipCode, setZipCode] = useState('');
  const [shippingError, setShippingError] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [lastRemoved, setLastRemoved] = useState<{ item: CartItem; index: number } | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const shareCartMutation = useMutation({
    mutationFn: async () => {
      return api.post<ApiResponse<SharedCart>>(`/public/carts/${cartId}/share`, {
        source: 'whatsapp',
      });
    },
    onSuccess: (res) => {
      setShareError(null);
      if (res.data?.whatsapp_url && typeof window !== 'undefined') {
        window.open(res.data.whatsapp_url, '_blank', 'noopener,noreferrer');
      }
    },
    onError: (err: any) => {
      setShareError(err.message || 'Não foi possível gerar o link do WhatsApp');
    },
  });

  // Remove with undo window: keep item+index, clear after 6s
  const handleRemoveItem = (item: CartItem, index: number) => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setLastRemoved({ item, index });
    removeItemMutation.mutate(item.id);
    undoTimerRef.current = setTimeout(() => setLastRemoved(null), 6000);
  };

  // Undo: reinsert via the same add-to-cart endpoint used no PDP
  const handleUndoRemove = async () => {
    if (!lastRemoved) return;
    const { item } = lastRemoved;
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setLastRemoved(null);
    try {
      const res = await api.post<ApiResponse<Cart>>(`/cart/${cartId}/items`, {
        variant_id: item.variant_id,
        quantity: item.quantity,
      });
      if (res.data) setCart(res.data);
      queryClient.invalidateQueries({ queryKey: ['cart', cartId] });
    } catch {
      // Item stays removed; cart refetch keeps UI consistent
      queryClient.invalidateQueries({ queryKey: ['cart', cartId] });
    }
  };

  // Decrement quantity: remove item if quantity would go to 0
  const handleDecrement = (item: CartItem) => {
    if (item.quantity <= 1) {
      const index = cart?.items.findIndex((i) => i.id === item.id) ?? -1;
      if (index >= 0) handleRemoveItem(item, index);
    } else {
      updateItemMutation.mutate({ itemId: item.id, quantity: item.quantity - 1 });
    }
  };

  if (!cartId) {
    return (
      <div className="wrap py-20">
        <EmptyState
          icon={<PackageOpen className="h-16 w-16 text-mute" />}
          title="Carrinho vazio"
          description="Adicione produtos para começar suas compras."
          action={
            <Link
              href="/produtos"
              className="btn-accent inline-flex items-center justify-center gap-2"
            >
              Ver Produtos
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="wrap py-8 animate-pulse space-y-4">
        <div className="h-8 bg-paper-2 rounded-theme w-1/4" />
        <div className="h-32 bg-paper-2 rounded-theme" />
        <div className="h-32 bg-paper-2 rounded-theme" />
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="wrap py-20">
        <EmptyState
          icon={<PackageOpen className="h-16 w-16 text-mute" />}
          title="Carrinho vazio"
          description="Adicione produtos para começar suas compras."
          action={
            <Link
              href="/produtos"
              className="btn-accent inline-flex items-center justify-center gap-2"
            >
              Ver Produtos
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
      </div>
    );
  }

  const expiryNotice = (() => {
    if (!cart.expires_at) return null;
    const expires = new Date(cart.expires_at);
    if (Number.isNaN(expires.getTime())) return null;
    const days = Math.max(0, Math.ceil((expires.getTime() - Date.now()) / 86_400_000));
    const when = formatDateBR(expires);
    return { days, when };
  })();

  return (
    <div className="wrap py-8">
      <SectionHeader as="h1" eyebrow="Seu pedido" title="Carrinho" className="mb-6" />

      {expiryNotice && (
        <div className="mb-6 flex items-start gap-3 rounded-theme border border-hair bg-paper-2 p-3 text-sm text-ink-2">
          <Clock className="h-4 w-4 shrink-0 mt-0.5 text-accent" aria-hidden="true" />
          <p>
            Reservamos seu carrinho até <strong className="text-ink">{expiryNotice.when}</strong>
            {expiryNotice.days > 0 && ` (${expiryNotice.days} dia${expiryNotice.days === 1 ? '' : 's'})`}.
            Finalize a compra antes para garantir os itens e o preço.
          </p>
        </div>
      )}

      <div className="grid lg:grid-cols-[1fr_360px] gap-8 items-start">
        {/* Left column — items */}
        <div className="space-y-4">
        {cart.items.map((item, index) => (
          <div key={item.id} className="card-editorial p-4 flex gap-4">
            {/* Image */}
            <div className="h-24 w-24 bg-paper-2 rounded-theme flex items-center justify-center shrink-0 overflow-hidden">
              {item.image_url ? (
                <Image
                  sizes="96px"
                  src={item.image_url}
                  alt={item.product_name}
                  width={96}
                  height={96}
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                    (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
                  }}
                />
              ) : null}
              <ShoppingCart
                className={`h-8 w-8 text-mute/30 ${item.image_url ? 'hidden' : ''}`}
                aria-hidden="true"
              />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <Link
                href={`/produtos/${item.product_id || '#'}`}
                className="font-medium text-ink truncate hover:text-accent transition-colors block"
              >
                {item.product_name}
              </Link>
              {item.variant_name && (
                <p className="text-sm text-mute">{item.variant_name}</p>
              )}
              <p className="font-mono text-sm font-semibold text-accent mt-1">
                {formatPrice(item.unit_price)}
              </p>
            </div>

            {/* Quantity */}
            <div className="flex items-center gap-3">
              <div className="flex items-center border border-hair rounded-theme">
                <button
                  onClick={() => handleDecrement(item)}
                  className="grid h-10 w-10 place-items-center text-mute hover:text-ink disabled:opacity-30"
                  disabled={updateItemMutation.isPending || removeItemMutation.isPending}
                  aria-label={`Diminuir quantidade de ${item.product_name}`}
                >
                  <Minus className="h-3 w-3" aria-hidden="true" />
                </button>
                <span className="px-3 text-sm font-medium min-w-[2ch] text-center font-mono">
                  {item.quantity}
                </span>
                <button
                  onClick={() =>
                    updateItemMutation.mutate({
                      itemId: item.id,
                      quantity: item.quantity + 1,
                    })
                  }
                  className="grid h-10 w-10 place-items-center text-mute hover:text-ink disabled:opacity-30"
                  disabled={updateItemMutation.isPending}
                  aria-label={`Aumentar quantidade de ${item.product_name}`}
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              <button
                onClick={() => handleRemoveItem(item, index)}
                className="grid h-10 w-10 place-items-center text-mute hover:text-alert transition-colors"
                disabled={removeItemMutation.isPending}
                aria-label={`Remover ${item.product_name} do carrinho`}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
        </div>

        {/* Right column — sticky summary */}
        <aside className="lg:sticky lg:top-28 space-y-6">

      {/* Coupon */}
      <div className="card-editorial p-4">
        <div className="flex items-center gap-2 mb-3">
          <Tag className="h-4 w-4 text-accent" aria-hidden="true" />
          <span className="text-sm font-medium text-ink">Cupom de desconto</span>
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
            autoComplete="off"
            spellCheck={false}
            placeholder="Ex.: PROMO10…"
            className="input-editorial flex-1 text-sm"
          />
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            disabled={applyCouponMutation.isPending}
          >
            {applyCouponMutation.isPending ? '…' : 'Aplicar'}
          </Button>
        </form>
        {applyCouponMutation.isError && (
          <p className="text-xs text-alert mt-2 font-mono">
            {(applyCouponMutation.error as Error)?.message || 'Cupom inválido'}
          </p>
        )}
        {cart.coupon_code && (
          <div className="mt-2 flex items-center justify-between">
            <span className="text-sm text-success">Cupom {cart.coupon_code} aplicado</span>
            <button
              onClick={() => removeCouponMutation.mutate(cart.coupon_code!)}
              className="text-xs text-alert hover:underline disabled:opacity-50 font-mono p-2 -m-2 inline-flex items-center"
              disabled={removeCouponMutation.isPending}
            >
              {removeCouponMutation.isPending ? 'Removendo…' : 'Remover'}
            </button>
          </div>
        )}
      </div>

      {/* Shipping Calculation */}
      <div className="card-editorial p-4">
        <div className="flex items-center gap-2 mb-3">
          <Truck className="h-4 w-4 text-accent" aria-hidden="true" />
          <span className="text-sm font-medium text-ink">Calcular frete</span>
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
            inputMode="numeric"
            className="input-editorial flex-1 text-sm font-mono"
          />
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            disabled={calculateShippingMutation.isPending}
          >
            {calculateShippingMutation.isPending ? '…' : 'Calcular'}
          </Button>
        </form>
        {shippingError && (
          <p className="text-xs text-alert mt-2 font-mono">{shippingError}</p>
        )}
      </div>

      {/* Totals */}
      <div className="card-editorial p-6">
        <div className="space-y-2 mb-4">
          <div className="flex justify-between text-sm">
            <span className="text-mute">Subtotal</span>
            <span className="text-ink font-mono">{formatPrice(cart.subtotal)}</span>
          </div>
          {cart.discount > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-success">Desconto</span>
              <span className="text-success font-mono">-{formatPrice(cart.discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-sm">
            <span className="text-mute">Frete</span>
            <span className="text-ink font-mono">
              {cart.shipping_cost > 0 ? formatPrice(cart.shipping_cost) : 'A calcular'}
            </span>
          </div>
          <div className="border-t border-hair pt-2 flex justify-between items-baseline">
            <span className="text-base font-bold text-ink">Total</span>
            <span className="display text-2xl text-accent tabular-nums">{formatPrice(cart.total)}</span>
          </div>
        </div>

        <div className="space-y-3">
          <Button
            size="lg"
            className="w-full"
            onClick={() => router.push(`/checkout/${cartId}`)}
            disabled={cart.items.length === 0}
          >
            Finalizar Compra
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Button>

          {whatsappEnabled && (
            <Button
              type="button"
              variant="whatsapp"
              size="lg"
              className="w-full"
              onClick={() => shareCartMutation.mutate()}
              disabled={shareCartMutation.isPending || cart.items.length === 0}
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              {shareCartMutation.isPending ? 'Gerando link…' : 'Enviar carrinho no WhatsApp'}
            </Button>
          )}
          {shareError && <p className="text-xs text-alert font-mono">{shareError}</p>}
        </div>
      </div>
        </aside>
      </div>

      {/* Undo toast — anúncio para leitores de tela via aria-live */}
      <div aria-live="polite" className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
        {lastRemoved && (
          <div
            role="status"
            data-testid="undo-toast"
            className="flex items-center gap-4 rounded-theme bg-ink px-4 py-3 text-paper shadow-lg"
          >
            <span className="text-sm">Item removido</span>
            <button
              type="button"
              onClick={handleUndoRemove}
              className="text-sm font-semibold underline underline-offset-2 hover:text-accent transition-colors"
            >
              Desfazer
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
