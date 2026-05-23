'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle, CreditCard, ExternalLink, FileText, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';

interface Plan {
  id: string;
  name: string;
  slug: string;
  price_monthly: number;
  price_yearly: number;
  features: Record<string, unknown>;
}

interface TenantInfo {
  id: string;
  name: string;
  plan: string;
  plan_slug: string;
  subscription_status: string;
  role: string;
  usage: {
    products: number;
    orders_this_month: number;
    users: number;
    stores: number;
  };
  limits: {
    max_products: number;
    max_orders_month: number;
    max_users: number;
    max_stores: number;
  };
}

interface Invoice {
  id: string;
  amount: number;
  currency: string;
  status: string;
  created: number;
  pdf_url: string;
}

function formatBRL(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    cents / 100,
  );
}

function statusLabel(status: string): { label: string; tone: string } {
  switch (status) {
    case 'active':
      return { label: 'Ativa', tone: 'bg-emerald-500/10 text-emerald-400' };
    case 'trialing':
      return { label: 'Trial', tone: 'bg-sky-500/10 text-sky-400' };
    case 'past_due':
      return { label: 'Em atraso', tone: 'bg-amber-500/10 text-amber-400' };
    case 'none':
      return { label: 'Sem assinatura', tone: 'bg-gray-500/10 text-gray-400' };
    default:
      return { label: status, tone: 'bg-gray-500/10 text-gray-400' };
  }
}

function usageBar(current: number, max: number): string {
  if (max <= 0) return 'w-0';
  const pct = Math.min(100, Math.round((current / max) * 100));
  if (pct >= 90) return 'bg-red-500';
  if (pct >= 70) return 'bg-amber-500';
  return 'bg-gold';
}

export function BillingTab() {
  const toast = useToast();

  const plansQuery = useQuery<{ data: Plan[] }>({
    queryKey: ['admin', 'billing', 'plans'],
    queryFn: () => api.get('/admin/billing/plans'),
  });

  const tenantQuery = useQuery<{ data: TenantInfo }>({
    queryKey: ['admin', 'tenant'],
    queryFn: () => api.get('/admin/tenant'),
  });

  const invoicesQuery = useQuery<{ data: Invoice[] }>({
    queryKey: ['admin', 'billing', 'invoices'],
    queryFn: () => api.get('/admin/billing/invoices'),
  });

  const checkout = useMutation<
    { data: { checkout_url: string } },
    Error,
    { plan_slug: string }
  >({
    mutationFn: (body) => api.post('/admin/billing/checkout', body),
    onSuccess: (res) => {
      window.location.href = res.data.checkout_url;
    },
    onError: (err) => {
      if (err.message.includes('Stripe not configured')) {
        toast.error('Stripe não configurado. Defina STRIPE_SECRET_KEY no servidor.');
      } else {
        toast.error(err.message);
      }
    },
  });

  const portal = useMutation<{ data: { portal_url: string } }, Error, void>({
    mutationFn: () => api.get('/admin/billing/portal'),
    onSuccess: (res) => {
      window.location.href = res.data.portal_url;
    },
    onError: (err) => {
      if (err.message.includes('Stripe not configured')) {
        toast.error('Stripe não configurado. Defina STRIPE_SECRET_KEY no servidor.');
      } else if (err.message.includes('No Stripe customer')) {
        toast.error('Tenant sem cliente Stripe. Faça upgrade primeiro.');
      } else {
        toast.error(err.message);
      }
    },
  });

  const plans = plansQuery.data?.data ?? [];
  const tenant = tenantQuery.data?.data;
  const invoices = invoicesQuery.data?.data ?? [];

  const stripeUnavailable =
    plansQuery.error?.message.includes('Stripe not configured') ||
    invoicesQuery.error?.message.includes('Stripe not configured');

  return (
    <div className="space-y-6">
      {/* Current plan + usage */}
      <div className="card-admin p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap mb-4">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-gold" /> Plano atual
            </h2>
            {tenantQuery.isLoading ? (
              <div className="h-8 w-48 bg-[#141414] animate-pulse rounded mt-2" />
            ) : tenant ? (
              <div className="mt-2 flex items-center gap-3 flex-wrap">
                <span className="text-2xl font-bold text-gold">{tenant.plan}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-semibold ${statusLabel(tenant.subscription_status).tone}`}
                >
                  {statusLabel(tenant.subscription_status).label}
                </span>
              </div>
            ) : (
              <p className="text-sm text-red-400 mt-2">Erro ao carregar plano</p>
            )}
          </div>
          <button
            onClick={() => portal.mutate()}
            disabled={portal.isPending}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg text-sm font-semibold hover:border-gold disabled:opacity-50"
          >
            <CreditCard className="h-4 w-4" /> Gerenciar pagamento
            <ExternalLink className="h-3 w-3" />
          </button>
        </div>

        {tenant && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: 'Produtos',
                cur: tenant.usage.products,
                max: tenant.limits.max_products,
              },
              {
                label: 'Pedidos no mês',
                cur: tenant.usage.orders_this_month,
                max: tenant.limits.max_orders_month,
              },
              {
                label: 'Usuários',
                cur: tenant.usage.users,
                max: tenant.limits.max_users,
              },
              {
                label: 'Lojas',
                cur: tenant.usage.stores,
                max: tenant.limits.max_stores,
              },
            ].map((u) => (
              <div
                key={u.label}
                className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg p-3"
              >
                <p className="text-[10px] uppercase tracking-wide text-[#A0A0A0]">
                  {u.label}
                </p>
                <p className="text-lg font-bold mt-1">
                  {u.cur}
                  <span className="text-xs font-normal text-[#A0A0A0]"> / {u.max}</span>
                </p>
                <div className="mt-2 h-1.5 bg-[#0A0A0A] rounded-full overflow-hidden">
                  <div
                    className={`h-full ${usageBar(u.cur, u.max)}`}
                    style={{
                      width: `${Math.min(100, Math.round((u.cur / Math.max(1, u.max)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Plans */}
      <div className="card-admin p-6">
        <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-gold" /> Planos disponíveis
        </h2>

        {stripeUnavailable && (
          <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg text-xs text-amber-300">
            Stripe ainda não está configurado neste servidor. Defina
            <code className="mx-1 font-mono">STRIPE_SECRET_KEY</code> para habilitar checkout
            e fatura.
          </div>
        )}

        {plansQuery.isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-64 bg-[#141414] animate-pulse rounded-lg" />
            ))}
          </div>
        ) : plansQuery.isError ? (
          <div className="text-center py-8">
            <p className="text-sm text-red-400 mb-3">
              {plansQuery.error?.message || 'Erro ao carregar planos'}
            </p>
            <button
              onClick={() => plansQuery.refetch()}
              className="px-3 py-1.5 text-xs bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg hover:border-gold"
            >
              Tentar novamente
            </button>
          </div>
        ) : plans.length === 0 ? (
          <p className="text-center text-sm text-[#A0A0A0] py-8">Nenhum plano disponível.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {plans.map((p) => {
              const isCurrent = tenant?.plan_slug === p.slug;
              const features = Object.entries(p.features as Record<string, unknown>);
              return (
                <div
                  key={p.id}
                  data-testid={`plan-${p.slug}`}
                  className={`rounded-xl border p-5 flex flex-col ${
                    isCurrent
                      ? 'border-gold/60 bg-gold/5'
                      : 'border-[#2E2E2E] bg-[#1A1A1A]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-bold">{p.name}</h3>
                    {isCurrent && (
                      <span className="text-[10px] uppercase tracking-wide text-gold font-semibold">
                        Atual
                      </span>
                    )}
                  </div>
                  <p className="text-2xl font-bold mb-1">
                    {formatBRL(p.price_monthly)}
                    <span className="text-xs font-normal text-[#A0A0A0]">/mês</span>
                  </p>
                  {p.price_yearly > 0 && (
                    <p className="text-xs text-[#A0A0A0] mb-3">
                      ou {formatBRL(p.price_yearly)}/ano
                    </p>
                  )}
                  <ul className="text-xs text-[#A0A0A0] space-y-1 mb-4 flex-1">
                    {features.map(([key, value]) => (
                      <li key={key} className="flex items-start gap-2">
                        <CheckCircle className="h-3 w-3 text-gold shrink-0 mt-0.5" />
                        <span>
                          <span className="text-[#F5F5F5]">{String(value)}</span>{' '}
                          {key.replace(/_/g, ' ')}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => checkout.mutate({ plan_slug: p.slug })}
                    disabled={isCurrent || checkout.isPending}
                    className={`w-full py-2 rounded-lg text-sm font-semibold transition-all ${
                      isCurrent
                        ? 'bg-[#0A0A0A] text-[#A0A0A0] cursor-default'
                        : 'bg-gold text-[#0A0A0A] hover:shadow-gold disabled:opacity-50'
                    }`}
                  >
                    {isCurrent ? 'Plano atual' : 'Fazer upgrade'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Invoices */}
      <div className="card-admin p-6">
        <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
          <FileText className="h-4 w-4 text-gold" /> Histórico de faturas
        </h2>
        {invoicesQuery.isLoading ? (
          <div className="h-24 bg-[#141414] animate-pulse rounded" />
        ) : invoicesQuery.isError ? (
          <p className="text-sm text-red-400">
            {invoicesQuery.error?.message || 'Erro ao carregar faturas'}
          </p>
        ) : invoices.length === 0 ? (
          <p className="text-center text-sm text-[#A0A0A0] py-6">
            Sem faturas ainda. O histórico aparece após a primeira cobrança.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b border-[#2E2E2E]">
                  <th className="py-2 text-xs uppercase text-[#A0A0A0]">Data</th>
                  <th className="py-2 text-xs uppercase text-[#A0A0A0]">Valor</th>
                  <th className="py-2 text-xs uppercase text-[#A0A0A0]">Status</th>
                  <th className="py-2 text-xs uppercase text-[#A0A0A0]" />
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id} className="border-b border-[#2E2E2E]">
                    <td className="py-2">
                      {new Date(inv.created * 1000).toLocaleDateString('pt-BR')}
                    </td>
                    <td className="py-2">
                      {new Intl.NumberFormat('pt-BR', {
                        style: 'currency',
                        currency: inv.currency || 'BRL',
                      }).format(inv.amount)}
                    </td>
                    <td className="py-2">{inv.status}</td>
                    <td className="py-2 text-right">
                      {inv.pdf_url && (
                        <a
                          href={inv.pdf_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-gold hover:underline inline-flex items-center gap-1 text-xs"
                        >
                          PDF <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
