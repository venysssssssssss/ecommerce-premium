'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import {
  CheckCircle,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Sparkles,
  Zap,
} from 'lucide-react';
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
  subscription_ends_at?: string | null;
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
  features?: Record<string, unknown>;
}

interface Invoice {
  id: string;
  amount: number;
  currency: string;
  status: string;
  created: number;
  pdf_url: string;
}

const FEATURE_LABELS: Record<string, string> = {
  data_basic: 'KPIs essenciais',
  data_cohort: 'Cohort e retenção',
  abc_curve: 'Curva ABC automática',
  export: 'Exportação avançada',
  api: 'API comercial',
  multi_brand: 'Multi-loja / multi-marca',
  whatsapp: 'WhatsApp e recuperação',
  coupons: 'Cupons e promoções',
};

function formatBRL(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    cents / 100,
  );
}

function formatLimit(value: number): string {
  return value < 0 ? 'Ilimitado' : new Intl.NumberFormat('pt-BR').format(value);
}

function daysUntil(iso?: string | null): number | null {
  if (!iso) return null;
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return null;
  return Math.max(0, Math.ceil((time - Date.now()) / 86_400_000));
}

function statusLabel(status: string): { label: string; tone: string } {
  switch (status) {
    case 'active':
      return { label: 'Ativa', tone: 'bg-green-50 text-green-700 border-green-200' };
    case 'trialing':
      return { label: 'Trial', tone: 'bg-blue-50 text-blue-700 border-blue-200' };
    case 'past_due':
      return { label: 'Em atraso', tone: 'bg-amber-50 text-amber-700 border-amber-200' };
    case 'none':
      return { label: 'Sem assinatura', tone: 'bg-ink-50 text-ink-500 border-ink-200' };
    default:
      return { label: status, tone: 'bg-ink-50 text-ink-500 border-ink-200' };
  }
}

function usageTone(current: number, max: number): string {
  if (max < 0) return 'bg-accent';
  if (max === 0) return 'bg-ink-300';
  const pct = Math.min(100, Math.round((current / max) * 100));
  if (pct >= 90) return 'bg-[var(--danger)]';
  if (pct >= 70) return 'bg-[var(--warning)]';
  return 'bg-accent';
}

function featureRows(features: Record<string, unknown>) {
  const limits = [
    ['max_products', `${formatLimit(Number(features.max_products ?? 0))} produtos`],
    ['max_orders_month', `${formatLimit(Number(features.max_orders_month ?? 0))} pedidos/mês`],
    ['max_stores', `${formatLimit(Number(features.max_stores ?? 0))} loja(s)`],
    ['max_users', `${formatLimit(Number(features.max_users ?? 0))} usuários`],
    ['transaction_fee_pct', `${features.transaction_fee_pct ?? 0}% por transação`],
  ];

  const capabilities = Object.entries(FEATURE_LABELS)
    .filter(([key]) => features[key] === true)
    .map(([key, label]) => [key, label] as const);

  return [...limits, ...capabilities];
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

  const startTrial = useMutation<{ data: { trial_ends_at: string | null } }, Error, void>({
    mutationFn: () => api.post('/admin/billing/start-trial', {}),
    onSuccess: () => {
      toast.success('Trial Growth ativado.');
      tenantQuery.refetch();
    },
    onError: (err) => toast.error(err.message),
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
  const trialDays = daysUntil(tenant?.subscription_ends_at);

  const stripeUnavailable =
    plansQuery.error?.message.includes('Stripe not configured') ||
    invoicesQuery.error?.message.includes('Stripe not configured');

  return (
    <div className="space-y-6">
      <div className="card-admin p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div>
            <p className="eyebrow">Plano atual</p>
            {tenantQuery.isLoading ? (
              <div className="mt-2 h-8 w-48 animate-pulse rounded bg-ink-100" />
            ) : tenant ? (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className="font-display text-2xl font-bold text-green-700">{tenant.plan}</span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusLabel(tenant.subscription_status).tone}`}
                >
                  {statusLabel(tenant.subscription_status).label}
                </span>
                {tenant.subscription_status === 'trialing' && trialDays !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                    <Clock className="h-3 w-3" /> {trialDays} {trialDays === 1 ? 'dia' : 'dias'} restantes
                  </span>
                )}
              </div>
            ) : (
              <p className="mt-2 text-sm text-[var(--danger)]">Erro ao carregar plano</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {tenant?.subscription_status === 'none' && (
              <button
                onClick={() => startTrial.mutate()}
                disabled={startTrial.isPending}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-ink-950 hover:shadow-md disabled:opacity-50"
              >
                <Zap className="h-4 w-4" /> Ativar trial Growth
              </button>
            )}
            <button
              onClick={() => portal.mutate()}
              disabled={portal.isPending}
              className="inline-flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-4 py-2 text-sm font-semibold hover:border-accent disabled:opacity-50"
            >
              <CreditCard className="h-4 w-4" /> Gerenciar pagamento
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        </div>

        {tenant && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Produtos', cur: tenant.usage.products, max: tenant.limits.max_products },
              { label: 'Pedidos no mês', cur: tenant.usage.orders_this_month, max: tenant.limits.max_orders_month },
              { label: 'Usuários', cur: tenant.usage.users, max: tenant.limits.max_users },
              { label: 'Lojas', cur: tenant.usage.stores, max: tenant.limits.max_stores },
            ].map((u) => {
              const pct = u.max < 0 ? 100 : Math.min(100, Math.round((u.cur / Math.max(1, u.max)) * 100));
              return (
                <div key={u.label} className="rounded-lg border border-ink-200 bg-white p-3">
                  <p className="eyebrow">{u.label}</p>
                  <p className="mt-1 text-lg font-bold">
                    {u.cur}
                    <span className="text-xs font-normal text-ink-500"> / {formatLimit(u.max)}</span>
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-100">
                    <div className={`h-full ${usageTone(u.cur, u.max)}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="card-admin p-6">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="h-4 w-4 text-green-700" /> Starter, Growth e Scale
        </h2>

        {stripeUnavailable && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            Stripe ainda não está configurado neste servidor. Defina
            <code className="mx-1 font-mono">STRIPE_SECRET_KEY</code> para habilitar checkout e fatura.
          </div>
        )}

        {plansQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-64 animate-pulse rounded-lg bg-ink-100" />
            ))}
          </div>
        ) : plansQuery.isError ? (
          <div className="py-8 text-center">
            <p className="mb-3 text-sm text-[var(--danger)]">
              {plansQuery.error?.message || 'Erro ao carregar planos'}
            </p>
            <button
              onClick={() => plansQuery.refetch()}
              className="rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-xs hover:border-accent"
            >
              Tentar novamente
            </button>
          </div>
        ) : plans.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-500">Nenhum plano disponível.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {plans.map((p) => {
              const isCurrent = tenant?.plan_slug === p.slug;
              const recommended = p.slug === 'growth';
              return (
                <div
                  key={p.id}
                  data-testid={`plan-${p.slug}`}
                  className={`relative flex flex-col rounded-xl border p-5 ${
                    isCurrent
                      ? 'border-accent/60 bg-green-50/60'
                      : recommended
                        ? 'border-green-200 bg-white shadow-sm'
                        : 'border-ink-200 bg-white'
                  }`}
                >
                  {recommended && (
                    <span className="absolute right-4 top-4 rounded-full bg-ink-950 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                      Recomendado
                    </span>
                  )}
                  <div className="mb-3 pr-24">
                    <h3 className="text-lg font-bold">{p.name}</h3>
                    {isCurrent && <p className="eyebrow mt-1 text-green-700">Plano atual</p>}
                  </div>
                  <p className="mb-1 text-2xl font-bold">
                    {formatBRL(p.price_monthly)}
                    <span className="text-xs font-normal text-ink-500">/mês</span>
                  </p>
                  {p.price_yearly > 0 && (
                    <p className="mb-3 text-xs text-ink-500">ou {formatBRL(p.price_yearly)}/ano</p>
                  )}
                  <ul className="mb-4 flex-1 space-y-1.5 text-xs text-ink-500">
                    {featureRows(p.features).map(([key, label]) => (
                      <li key={key} className="flex items-start gap-2">
                        <CheckCircle className="mt-0.5 h-3 w-3 shrink-0 text-green-700" />
                        <span>{label}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => checkout.mutate({ plan_slug: p.slug })}
                    disabled={isCurrent || checkout.isPending}
                    className={`w-full rounded-lg py-2 text-sm font-semibold transition-all ${
                      isCurrent
                        ? 'cursor-default bg-ink-100 text-ink-500'
                        : 'bg-accent text-ink-950 hover:shadow-md disabled:opacity-50'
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

      <div className="card-admin p-6">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <FileText className="h-4 w-4 text-green-700" /> Histórico de faturas
        </h2>
        {invoicesQuery.isLoading ? (
          <div className="h-24 animate-pulse rounded bg-ink-100" />
        ) : invoicesQuery.isError ? (
          <p className="text-sm text-[var(--danger)]">
            {invoicesQuery.error?.message || 'Erro ao carregar faturas'}
          </p>
        ) : invoices.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-500">
            Sem faturas ainda. O histórico aparece após a primeira cobrança.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink-200 text-left">
                  <th className="py-2 text-xs uppercase text-ink-500">Data</th>
                  <th className="py-2 text-xs uppercase text-ink-500">Valor</th>
                  <th className="py-2 text-xs uppercase text-ink-500">Status</th>
                  <th className="py-2 text-xs uppercase text-ink-500" />
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id} className="border-b border-ink-200">
                    <td className="py-2">{new Date(inv.created * 1000).toLocaleDateString('pt-BR')}</td>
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
                          className="inline-flex items-center gap-1 text-xs text-green-700 hover:underline"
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
