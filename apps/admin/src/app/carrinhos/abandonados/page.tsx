'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Copy, MessageCircle, RefreshCcw, ShoppingCart, Clock, BarChart3 } from 'lucide-react';
import { api } from '@/lib/api';
import { friendlyAdminError } from '@/lib/friendly-errors';
import { useToast } from '@/hooks/useToast';
import { Badge } from '@/components/ui/Badge';

interface AbandonedCartItem {
  id: string;
  product_name: string;
  variant_name?: string;
  quantity: number;
  total_price: number;
  image_url?: string;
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

// Urgency color: <1h green, 1-24h amber, >24h red
function getUrgencyColor(minutes: number) {
  if (minutes < 60) return { bg: 'var(--green-50)', text: 'var(--green-700)', border: 'rgba(0,135,92,0.2)', label: 'Recente' };
  if (minutes < 1440) return { bg: 'var(--warning-tint)', text: 'var(--warning)', border: 'rgba(224,138,30,0.2)', label: 'Atencao' };
  return { bg: 'var(--danger-tint)', text: 'var(--danger)', border: 'rgba(192,57,43,0.2)', label: 'Urgente' };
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
      toast.success('Contato marcado. O carrinho saiu da fila de recuperacao.');
      queryClient.invalidateQueries({ queryKey: ['admin-abandoned-carts'] });
      queryClient.invalidateQueries({ queryKey: ['admin-growth-actions'] });
    },
    onError: (err: Error) => toast.error(friendlyAdminError(err.message, 'Nao foi possivel marcar contato.')),
  });

  async function copyMessage(message: string) {
    try {
      await navigator.clipboard.writeText(message);
      toast.success('Mensagem copiada para o WhatsApp.');
    } catch {
      toast.error('Nao foi possivel copiar. Selecione a mensagem manualmente.');
    }
  }

  const carts = data?.data || [];

  // Metrics
  const totalAbandonedValue = carts.reduce((sum, c) => sum + c.total, 0);
  const recoveryRate = carts.length > 0 ? '0%' : '0%';

  if (error) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-3xl font-bold text-ink-950">Carrinhos abandonados</h1>
          <p className="text-ink-500">Recupere clientes com opt-in no WhatsApp.</p>
        </div>
        <div className="card-admin p-6 border-[var(--danger)]/20 bg-red-500/5">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-[var(--danger)]" />
            <div>
              <h2 className="font-semibold text-[var(--danger)]">Erro ao carregar carrinhos</h2>
              <p className="text-sm text-ink-500 mt-1">{friendlyAdminError((error as Error).message)}</p>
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
          <h1 className="text-3xl font-bold text-ink-950">Carrinhos abandonados</h1>
          <p className="text-ink-500">
            Clientes com item no carrinho ha mais de 30 minutos e consentimento WhatsApp ativo.
          </p>
        </div>
        <button className="btn-secondary inline-flex items-center gap-2" onClick={() => refetch()}>
          <RefreshCcw className="h-4 w-4" /> Atualizar
        </button>
      </div>

      {/* Metrics header */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="card-admin p-5">
          <div className="flex items-center gap-2 mb-1">
            <ShoppingCart className="h-4 w-4 text-green-700" />
            <p className="text-sm text-ink-500">Na fila agora</p>
          </div>
          <p className="text-3xl font-bold">{isLoading ? '—' : carts.length}</p>
          <p className="text-xs text-ink-500 mt-1">carrinhos para recuperar</p>
        </div>
        <div className="card-admin p-5">
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="h-4 w-4 text-green-700" />
            <p className="text-sm text-ink-500">Valor total</p>
          </div>
          <p className="text-3xl font-bold text-green-700">{isLoading ? '—' : formatCurrency(totalAbandonedValue)}</p>
          <p className="text-xs text-ink-500 mt-1">em carrinhos abandonados</p>
        </div>
        <div className="card-admin p-5">
          <div className="flex items-center gap-2 mb-1">
            <CheckCircle2 className="h-4 w-4 text-green-700" />
            <p className="text-sm text-ink-500">Taxa de recuperacao</p>
          </div>
          <p className="text-3xl font-bold">{recoveryRate}</p>
          <p className="text-xs text-ink-500 mt-1">dos carrinhos recuperados</p>
        </div>
        <div className="card-admin p-5">
          <p className="text-sm font-medium">Como usar</p>
          <p className="mt-2 text-sm text-ink-500">
            Abra o WhatsApp, envie a mensagem pronta e marque contato feito para nao chamar o mesmo cliente duas vezes.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="card-admin p-5 animate-pulse">
              <div className="skeleton h-5 w-48 mb-3" />
              <div className="skeleton h-4 w-full mb-2" />
              <div className="skeleton h-4 w-2/3" />
            </div>
          ))}
        </div>
      ) : carts.length === 0 ? (
        <div className="card-admin p-10 text-center">
          <ShoppingCart className="mx-auto h-10 w-10 text-green-700 mb-3" />
          <h2 className="text-lg font-semibold">Nenhum carrinho para recuperar agora</h2>
          <p className="text-sm text-ink-500 mt-2">
            Quando um cliente com opt-in abandonar o checkout, ele aparece aqui com mensagem pronta.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {carts.map((cart) => {
            const urgency = getUrgencyColor(cart.abandoned_minutes);
            return (
              <div
                key={cart.id}
                className="card-admin p-5 transition-all hover:shadow-md"
                style={{ borderColor: urgency.border, borderLeftWidth: '3px' }}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold">{cart.customer.name || 'Cliente sem nome'}</h2>
                      <Badge variant="accent" size="sm">Opt-in WhatsApp</Badge>
                      <div
                        className="rounded-full px-2 py-0.5 text-xs font-semibold flex items-center gap-1"
                        style={{ background: urgency.bg, color: urgency.text, border: `1px solid ${urgency.border}` }}
                      >
                        <Clock className="h-3 w-3" />
                        parado ha {formatAbandonedTime(cart.abandoned_minutes)} ({urgency.label})
                      </div>
                    </div>
                    <p className="text-sm text-ink-500 mt-1">
                      {cart.customer.phone} · {cart.customer.email || 'sem e-mail'} · {cart.item_count} item(ns) · <strong className="text-green-700">{formatCurrency(cart.total)}</strong>
                    </p>
                    <div className="mt-4 space-y-2">
                      {cart.items.slice(0, 3).map((item) => (
                        <div key={`${cart.id}-${item.product_name}`} className="flex justify-between gap-3 text-sm items-center">
                          <div className="flex items-center gap-2 min-w-0">
                            {item.image_url ? (
                              <img src={item.image_url} alt="" className="w-8 h-8 rounded object-cover bg-white shrink-0" />
                            ) : (
                              <div className="w-8 h-8 rounded bg-white flex items-center justify-center shrink-0">
                                <ShoppingCart className="h-3.5 w-3.5 text-ink-300" />
                              </div>
                            )}
                            <span className="text-ink-500 truncate">
                              {item.quantity}x {item.product_name}{item.variant_name ? ` · ${item.variant_name}` : ''}
                            </span>
                          </div>
                          <span className="font-medium shrink-0">{formatCurrency(item.total_price)}</span>
                        </div>
                      ))}
                    </div>
                    {/* Recovery message template */}
                    <div className="mt-4">
                      <p className="text-[10px] text-ink-400 uppercase mb-1">Mensagem de recuperacao</p>
                      <div className="bg-[#DCF8C6] border border-[#C8E6C0] rounded-lg p-3 text-sm">
                        <textarea
                          className="w-full bg-transparent resize-none text-sm min-h-[80px] border-none outline-none"
                          readOnly
                          value={cart.message}
                          aria-label="Mensagem pronta para WhatsApp"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex w-full flex-col gap-2 lg:w-56 shrink-0">
                    <a
                      className="btn-primary inline-flex items-center justify-center gap-2 px-4 py-2"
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
                    {cart.checkout_url && (
                      <a
                        href={cart.checkout_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-ink-500 hover:text-green-700 text-center mt-1"
                      >
                        Link de recuperacao
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
