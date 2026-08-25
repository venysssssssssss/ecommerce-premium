'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, Loader2, MessageCircle, PackageOpen } from 'lucide-react';
import { api } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import { useCartStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { ApiResponse, SharedCart } from '@fastshopping/types';

export default function SharedCartPage({ params }: { params: { token: string } }) {
  const { setCart } = useCartStore();

  const { data, isLoading, isError, error } = useQuery<ApiResponse<SharedCart>>({
    queryKey: ['shared-cart', params.token],
    queryFn: () => api.get(`/public/shared-carts/${params.token}`),
    retry: false,
  });

  const sharedCart = data?.data;

  useEffect(() => {
    if (sharedCart?.cart) {
      setCart(sharedCart.cart);
    }
  }, [setCart, sharedCart]);

  if (isLoading) {
    return (
      <div className="wrap py-20 text-center">
        <Loader2 className="mx-auto mb-4 h-10 w-10 animate-spin text-accent" />
        <p className="text-mute">Abrindo carrinho compartilhado…</p>
      </div>
    );
  }

  if (isError || !sharedCart) {
    const message = error instanceof Error ? error.message : 'Link de carrinho inválido';
    const expired = message.toLowerCase().includes('expirado');
    return (
      <div className="wrap py-20">
        <div className="card-editorial mx-auto max-w-xl p-8 text-center">
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-alert" />
          <h1 className="display mb-2 text-2xl text-ink">
            {expired ? 'Link expirado' : 'Carrinho não encontrado'}
          </h1>
          <p className="mb-6 text-sm text-mute">
            {expired
              ? 'Esse link de carrinho expirou. Peça um novo link para a loja.'
              : 'Não encontramos esse carrinho para esta loja.'}
          </p>
          <Link href="/produtos">
            <Button>Ver produtos</Button>
          </Link>
        </div>
      </div>
    );
  }

  const cart = sharedCart.cart;

  return (
    <div className="wrap py-8">
      <SectionHeader
        eyebrow="WhatsApp"
        title="Carrinho compartilhado"
        subtitle="Conferimos os itens enviados pela loja. Você pode revisar ou finalizar a compra com segurança."
        className="mb-6"
      />

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {cart.items.length === 0 ? (
            <div className="card-editorial p-8 text-center text-mute">
              <PackageOpen className="mx-auto mb-3 h-10 w-10" />
              Carrinho compartilhado sem itens.
            </div>
          ) : (
            cart.items.map((item) => (
              <div key={item.id} className="card-editorial flex gap-4 p-4">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-theme bg-paper-2">
                  {item.image_url ? (
                    <Image
                      sizes="80px"
                      src={item.image_url}
                      alt={item.product_name}
                      width={80}
                      height={80}
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-medium text-ink">{item.product_name}</h2>
                  {item.variant_name && <p className="text-sm text-mute">{item.variant_name}</p>}
                  <p className="mt-1 text-sm text-mute">Quantidade: {item.quantity}</p>
                </div>
                <strong className="font-mono text-accent">{formatPrice(item.total_price)}</strong>
              </div>
            ))
          )}
        </div>

        <aside className="card-editorial h-fit p-6">
          <div className="mb-4 flex items-baseline justify-between border-b border-hair pb-3">
            <span className="text-sm text-mute">Total</span>
            <strong className="display text-2xl text-accent">{formatPrice(cart.total)}</strong>
          </div>
          <div className="space-y-3">
            <Link href="/carrinho?source=whatsapp" className="block">
              <Button className="w-full" size="lg">
                Revisar carrinho
                <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
            <Link href={`/checkout/${cart.id}?source=whatsapp`} className="block">
              <Button className="w-full" variant="ghost" size="lg">
                Finalizar compra
              </Button>
            </Link>
            <a href={sharedCart.whatsapp_url} target="_blank" rel="noopener noreferrer" className="block">
              <Button className="w-full" variant="whatsapp" size="lg">
                <MessageCircle className="h-5 w-5" />
                Falar com a loja
              </Button>
            </a>
          </div>
          <p className="mt-4 text-xs text-mute">
            Link válido até {new Date(sharedCart.expires_at).toLocaleString('pt-BR')}.
          </p>
        </aside>
      </div>
    </div>
  );
}
