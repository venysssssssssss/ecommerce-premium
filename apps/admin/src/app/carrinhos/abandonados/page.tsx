'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Copy, MessageCircle, RefreshCcw, ShoppingCart } from 'lucide-react';
import { api } from '@/lib/api';
import { friendlyAdminError } from '@/lib/friendly-errors';
import { useToast } from '@/hooks/useToast';

interface AbandonedCartItem {
  id: string;
  product_name: string;
  variant_name?: string;
  quantity: number;
  total_price: number;
}

interface AbandonedCart {
  id: string;
  total: number;
  item_count: number;
  updated_at: string;
  abandoned_minutes: number;
  contacted_at?: string | null;
  checkout_url: string;
  whatsapp_url: string;
  message: string;
  customer: {
    name: string;
    email: string;
    phone: string;
    source: 'checkout_session' | 'customer';
    whatsapp_opt_in: boolean;
  };
  items: AbandonedCartItem[];
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function formatAbandonedTime(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours}h ${rest}min` : `${hours}h`;
}

export default function AbandonedCartsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data, isLoading, error, refetch } = useQuery<{ data: AbandonedCart[] }>({
    queryKey: ['admin-abandoned-carts'],
    queryFn: () => api.get('/admin/carts/abandoned'),
    staleTime: 30_000,
  });

  const markContacted = useMutation({
    mutationFn: (cartId: string) => api.patch(`/admin/carts/abandoned/${cartId}/contacted`),
    onSuccess: () => {
      toast.success('Contato marcado. O carrinho saiu da fila de recuperação.');
      queryClient.invalidateQueries({ queryKey: ['admin-abandoned-carts'] });
      queryClient.invalidateQueries({ queryKey: ['admin-growth-actions'] });
    },
    onError: (err: Error) => toast.error(friendlyAdminError(err.message, 'Não foi possível marcar contato.')),
  });

  async function copyMessage(message: string) {
    try {
      await navigator.clipboard.writeText(message);
      toast.success('Mensagem copiada para o WhatsApp.');
    } catch {
      toast.error('Não foi possível copiar. Selecione a mensagem manualmente.');
    }
  }

  const carts = data?.data || [];

  if (error) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-3xl font-bold text-premium-900 dark:text-white">Carrinhos abandonados</h1>
          <p className="text-premium-muted">Recupere clientes com opt-in no WhatsApp.</p>
        </div>
        <div className="card-admin p-6 border-red-500/20 bg-red-500/5">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-400" />
            <div>
              <h2 className="font-semibold text-red-300">Erro ao carregar carrinhos</h2>
              <p className="text-sm text-premium-muted mt-1">{friendlyAdminError((error as Error).message)}</p>
              <button className="btn-secondary mt-4" onClick={() => refetch()}>
                Tentar de novo
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-premium-900 dark:text-white">Carrinhos abandonados</h1>
          <p className="text-premium-muted">
            Clientes com item no carrinho há mais de 30 minutos e consentimento WhatsApp ativo.
          </p>
        </div>
        <button className="btn-secondary inline-flex items-center gap-2" onClick={() => refetch()}>
          <RefreshCcw className="h-4 w-4" /> Atualizar
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card-admin p-5">
          <p className="text-sm text-premium-muted">Na fila agora</p>
          <p className="mt-2 text-3xl font-bold text-white">{isLoading ? '—' : carts.length}</p>
          <p className="text-xs text-premium-muted mt-1">Sem opt-out e sem contato marcado.</p>
        </div>
        <div className="card-admin p-5 md:col-span-2">
          <p className="text-sm font-medium text-white">Como usar</p>
          <p className="mt-2 text-sm text-premium-muted">
            Abra o WhatsApp, envie a mensagem pronta e marque contato feito para não chamar o mesmo cliente duas vezes.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="card-admin p-5">
              <div className="skeleton h-5 w-48 mb-3" />
              <div className="skeleton h-4 w-full mb-2" />
              <div className="skeleton h-4 w-2/3" />
            </div>
          ))}
        </div>
      ) : carts.length === 0 ? (
        <div className="card-admin p-10 text-center">
          <ShoppingCart className="mx-auto h-10 w-10 text-gold mb-3" />
          <h2 className="text-lg font-semibold text-white">Nenhum carrinho para recuperar agora</h2>
          <p className="text-sm text-premium-muted mt-2">
            Quando um cliente com opt-in abandonar o checkout, ele aparece aqui com mensagem pronta.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {carts.map((cart) => (
            <div key={cart.id} className="card-admin p-5 border border-white/10">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-white">{cart.customer.name || 'Cliente sem nome'}</h2>
                    <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-xs font-semibold text-green-300">
                      Opt-in WhatsApp
                    </span>
                    <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-300">
                      parado há {formatAbandonedTime(cart.abandoned_minutes)}
                    </span>
                  </div>
                  <p className="text-sm text-premium-muted mt-1">
                    {cart.customer.phone} · {cart.customer.email || 'sem e-mail'} · {cart.item_count} item(ns) · {formatCurrency(cart.total)}
                  </p>
                  <div className="mt-4 space-y-2">
                    {cart.items.slice(0, 3).map((item) => (
                      <div key={`${cart.id}-${item.product_name}`} className="flex justify-between gap-3 text-sm">
                        <span className="text-premium-muted">
                          {item.quantity}x {item.product_name}{item.variant_name ? ` · ${item.variant_name}` : ''}
                        </span>
                        <span className="text-white font-medium">{formatCurrency(item.total_price)}</span>
                      </div>
                    ))}
                  </div>
                  <textarea
                    className="input-admin mt-4 h-28 w-full text-xs"
                    readOnly
                    value={cart.message}
                    aria-label="Mensagem pronta para WhatsApp"
                  />
                </div>
                <div className="flex w-full flex-col gap-2 lg:w-56">
                  <a
                    className="btn-gold inline-flex items-center justify-center gap-2 px-4 py-2"
                    href={cart.whatsapp_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-4 w-4" /> Enviar WhatsApp
                  </a>
                  <button className="btn-secondary inline-flex items-center justify-center gap-2" onClick={() => copyMessage(cart.message)}>
                    <Copy className="h-4 w-4" /> Copiar mensagem
                  </button>
                  <button
                    className="btn-secondary inline-flex items-center justify-center gap-2"
                    onClick={() => markContacted.mutate(cart.id)}
                    disabled={markContacted.isPending}
                  >
                    <CheckCircle2 className="h-4 w-4" /> Marcar contato feito
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
