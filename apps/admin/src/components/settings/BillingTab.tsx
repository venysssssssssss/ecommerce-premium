'use client';

import { useMemo } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  CheckCircle,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Sparkles,
  Zap,
  AlertTriangle,
  Download,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { Badge } from '@/components/ui/Badge';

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
  data_cohort: 'Cohort e retencao',
  abc_curve: 'Curva ABC automatica',
  export: 'Exportacao avancada',
  api: 'API comercial',
  multi_brand: 'Multi-loja / multi-marca',
  whatsapp: 'WhatsApp e recuperacao',
  coupons: 'Cupons e promocoes',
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

function invoiceStatusLabel(status: string): { label: string; variant: 'accent' | 'warning' | 'danger' | 'neutral' } {
  switch (status) {
    case 'paid': return { label: 'Pago', variant: 'accent' };
    case 'open': return { label: 'Pendente', variant: 'warning' };
    case 'void': return { label: 'Cancelado', variant: 'neutral' };
    case 'uncollectible': return { label: 'Falhou', variant: 'danger' };
    default: return { label: status, variant: 'neutral' };
  }
}

function usageTone(current: number, max: number): { bar: string; text: string; bg: string } {
  if (max < 0) return { bar: 'var(--accent)', text: 'var(--accent-text)', bg: 'var(--green-50)' };
  if (max === 0) return { bar: 'var(--ink-300)', text: 'var(--ink-500)', bg: 'var(--ink-50)' };
  const pct = Math.min(100, Math.round((current / max) * 100));
  if (pct >= 90) return { bar: 'var(--danger)', text: 'var(--danger)', bg: 'var(--danger-tint)' };
  if (pct >= 70) return { bar: 'var(--warning)', text: 'var(--warning)', bg: 'var(--warning-tint)' };
  return { bar: 'var(--accent)', text: 'var(--accent-text)', bg: 'var(--green-50)' };
}

function featureRows(features: Record<string, unknown>) {
  const limits = [
    ['max_products', `${formatLimit(Number(features.max_products ?? 0))} produtos`],
    ['max_orders_month', `${formatLimit(Number(features.max_orders_month ?? 0))} pedidos/mes`],
    ['max_stores', `${formatLimit(Number(features.max_stores ?? 0))} loja(s)`],
    ['max_users', `${formatLimit(Number(features.max_users ?? 0))} usuarios`],
    ['transaction_fee_pct', `${features.transaction_fee_pct ?? 0}% por transacao`],
  ];

  const capabilities = Object.entries(FEATURE_LABELS)
    .filter(([key]) => features[key] === true)
    .map(([key, label]) => [key, label] as const);

  return [...limits, ...capabilities];
}

function ptbrStripeError(message: string): string {
  const translations: Record<string, string> = {
    'card_declined': 'Cartao recusado. Verifique os dados e tente novamente.',
    'insufficient_funds': 'Saldo insuficiente no cartao.',
    'expired_card': 'Cartao vencido. Utilize outro cartao.',
    'incorrect_cvc': 'Codigo de seguranca (CVC) incorreto.',
    'processing_error': 'Erro ao processar pagamento. Tente novamente.',
    'incorrect_number': 'Numero do cartao invalido.',
    'invalid_expiry_month': 'Mes de validade invalido.',
    'invalid_expiry_year': 'Ano de validade invalido.',
    'invalid_cvc': 'Codigo de seguranca (CVC) invalido.',
    'payment_intent_unexpected_state': 'Estado do pagamento inesperado.',
    'Stripe not configured': 'Stripe nao configurado. Defina STRIPE_SECRET_KEY no servidor.',
  };
  for (const [key, pt] of Object.entries(translations)) {
    if (message.includes(key)) return pt;
  }
  return message;
}

/** Circular donut gauge component used for usage meters */
function DonutGauge({ value, max, label, size = 80 }: { value: number; max: number; label: string; size?: number }) {
  const pct = max < 0 ? 100 : max === 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  const tone = usageTone(value, max);
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;
  const displayMax = max < 0 ? '\u221E' : formatLimit(max);

  return (
    <div className="flex flex-col items-center gap-2" style={{ width: size + 16 }}>
      <svg width={size} height={size} viewBox="0 0 80 80" className="shrink-0">
        <circle cx="40" cy="40" r={radius} fill="none" stroke="var(--ink-100)" strokeWidth="8" />
        <circle
          cx="40" cy="40" r={radius}
          fill="none"
          stroke={tone.bar}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 40 40)"
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
        <text x="40" y="38" textAnchor="middle" className="font-display text-lg font-bold" fill="var(--ink-950)">
          {value}
        </text>
        <text x="40" y="54" textAnchor="middle" className="text-[9px] font-medium" fill="var(--ink-400)">
          {displayMax}
        </text>
      </svg>
      <p className="text-[10px] text-ink-500 font-medium text-center leading-tight">{label}</p>
    </div>
  );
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
    { data: { checkout_url?: string; sandbox?: boolean; plan_name?: string; message?: string } },
    Error,
    { plan_slug: string }
  >({
    mutationFn: (body) => api.post('/admin/billing/checkout', body),
    onSuccess: (res) => {
      if (res.data.sandbox) {
        toast.success(res.data.message || `Plano alterado para ${res.data.plan_name} no sandbox.`);
        tenantQuery.refetch();
        plansQuery.refetch();
      } else if (res.data.checkout_url) {
        window.location.href = res.data.checkout_url;
      }
    },
    onError: (err) => {
      toast.error(ptbrStripeError(err.message));
    },
  });

  const startTrial = useMutation<{ data: { trial_ends_at: string | null } }, Error, void>({
    mutationFn: () => api.post('/admin/billing/start-trial', {}),
    onSuccess: () => {
      toast.success('Trial Growth ativado.');
      tenantQuery.refetch();
    },
    onError: (err) => toast.error(ptbrStripeError(err.message)),
  });

  const portal = useMutation<{ data: { portal_url: string } }, Error, void>({
    mutationFn: () => api.get('/admin/billing/portal'),
    onSuccess: (res) => {
      window.location.href = res.data.portal_url;
    },
    onError: (err) => {
      toast.error(ptbrStripeError(err.message));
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
      {/* Trial banner */}
      {tenant?.subscription_status === 'trialing' && trialDays !== null && (
        <div className="rounded-xl border-2 border-accent bg-gradient-to-r from-green-50 to-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="shrink-0 flex items-center justify-center w-10 h-10 rounded-full bg-accent text-ink-950">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-lg font-bold text-green-700">Periodo de Trial</p>
              <p className="text-sm text-ink-500 mt-0.5">
                {trialDays} {trialDays === 1 ? 'dia restante' : 'dias restantes'} no plano Growth. Aproveite todos os recursos.
              </p>
              <div className="mt-3 h-2 bg-ink-100 rounded-full overflow-hidden w-full max-w-xs">
                <div
                  className="h-full bg-accent rounded-full transition-all"
                  style={{ width: `${Math.max(5, Math.min(100, 100 - (trialDays / 14) * 100))}%` }}
                />
              </div>
            </div>
          </div>
          <button
            onClick={() => checkout.mutate({ plan_slug: 'scale' })}
            disabled={checkout.isPending}
            className="shrink-0 inline-flex items-center gap-2 bg-accent text-ink-950 px-5 py-2.5 rounded-xl text-sm font-bold hover:shadow-md transition-all disabled:opacity-50"
          >
            {checkout.isPending ? (
              <span className="countdown-pulse">Carregando...</span>
            ) : (
              <>{stripeUnavailable ? 'Ativar Scale no sandbox' : 'Fazer upgrade'} <Sparkles className="h-4 w-4" /></>
            )}
          </button>
        </div>
      )}

      {/* Current plan header */}
      <div className="card-admin p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div>
            <p className="eyebrow">Plano atual</p>
            {tenantQuery.isLoading ? (
              <div className="mt-2 h-8 w-48 animate-pulse rounded bg-ink-100" />
            ) : tenant ? (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className="font-display text-2xl font-bold text-green-700">{tenant.plan}</span>
                <Badge variant={
                  tenant.subscription_status === 'active' ? 'accent' :
                  tenant.subscription_status === 'trialing' ? 'info' :
                  tenant.subscription_status === 'past_due' ? 'warning' :
                  'neutral'
                }>
                  {tenant.subscription_status === 'active' ? 'Ativa' :
                   tenant.subscription_status === 'trialing' ? 'Trial' :
                   tenant.subscription_status === 'past_due' ? 'Em atraso' :
                   tenant.subscription_status === 'none' ? 'Sem assinatura' :
                   tenant.subscription_status}
                </Badge>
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
            {!stripeUnavailable && (
              <button
                onClick={() => portal.mutate()}
                disabled={portal.isPending}
                className="inline-flex items-center gap-2 rounded-lg border border-ink-200 bg-white px-4 py-2 text-sm font-semibold hover:border-accent disabled:opacity-50"
              >
                <CreditCard className="h-4 w-4" /> Gerenciar pagamento
                <ExternalLink className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Usage donut gauges */}
        {tenant && (
          <div className="flex flex-wrap justify-center gap-6 pt-2">
            <DonutGauge value={tenant.usage.products} max={tenant.limits.max_products} label="Produtos" />
            <DonutGauge value={tenant.usage.orders_this_month} max={tenant.limits.max_orders_month} label="Pedidos no mes" />
            <DonutGauge value={tenant.usage.users} max={tenant.limits.max_users} label="Usuarios" />
            <DonutGauge value={tenant.usage.stores} max={tenant.limits.max_stores} label="Lojas" />
          </div>
        )}
      </div>

      {/* Plans */}
      <div className="card-admin p-6">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="h-4 w-4 text-green-700" /> Starter, Growth e Scale
        </h2>

        {(stripeUnavailable || checkout.data?.data?.sandbox) && (
          <div className="mb-4 rounded-lg border border-[var(--accent)]/30 bg-green-50/50 p-3 text-xs text-green-700 flex items-start gap-2">
            <Sparkles className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Modo sandbox ativo. Stripe nao configurado — as alteracoes de plano sao simuladas localmente. As funcionalidades e limites sao liberados conforme o plano selecionado.
            </span>
          </div>
        )}

        {plansQuery.isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-72 animate-pulse rounded-lg bg-ink-100" />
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
          <p className="py-8 text-center text-sm text-ink-500">Nenhum plano disponivel.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {plans.map((p) => {
              const isCurrent = tenant?.plan_slug === p.slug;
              const recommended = p.slug === 'growth';
              return (
                <div
                  key={p.id}
                  data-testid={`plan-${p.slug}`}
                  className={`relative flex flex-col rounded-xl border-2 p-5 ${
                    isCurrent
                      ? 'border-accent/60 bg-green-50/50 shadow-md'
                      : recommended
                        ? 'border-green-300 bg-white shadow-md ring-1 ring-green-200'
                        : 'border-ink-200 bg-white'
                  }`}
                >
                  {recommended && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-green-500 to-green-600 text-white px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-md">
                      Mais popular
                    </span>
                  )}
                  <div className="mb-3 mt-2">
                    <h3 className="text-lg font-bold">{p.name}</h3>
                    {isCurrent && <p className="eyebrow mt-1 text-green-700">Plano atual</p>}
                  </div>
                  <p className="mb-1 text-2xl font-bold">
                    {formatBRL(p.price_monthly)}
                    <span className="text-xs font-normal text-ink-500">/mes</span>
                  </p>
                  {p.price_yearly > 0 && (
                    <p className="mb-3 text-xs text-ink-500 flex items-center gap-1">
                      ou {formatBRL(p.price_yearly)}/ano
                      <span className="bg-green-50 text-green-700 px-1.5 py-0.5 rounded text-[10px] font-semibold">
                        Economize {(100 - Math.round((p.price_yearly * 100) / (p.price_monthly * 12)))}%
                      </span>
                    </p>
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
                    className={`w-full rounded-lg py-2.5 text-sm font-bold transition-all ${
                      isCurrent
                        ? 'cursor-default bg-ink-100 text-ink-500 border border-ink-200'
                        : stripeUnavailable
                          ? 'bg-green-600 text-white hover:bg-green-700 disabled:opacity-50'
                          : 'bg-accent text-ink-950 hover:shadow-lg hover:brightness-105 disabled:opacity-50'
                    }`}
                  >
                    {isCurrent ? 'Plano atual' : stripeUnavailable ? 'Ativar no sandbox' : 'Fazer upgrade'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Invoices */}
      <div className="card-admin p-6">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
          <FileText className="h-4 w-4 text-green-700" /> Historico de faturas
        </h2>
        {invoicesQuery.isLoading ? (
          <div className="h-24 animate-pulse rounded bg-ink-100" />
        ) : invoicesQuery.isError ? (
          <p className="text-sm text-[var(--danger)]">
            {ptbrStripeError(invoicesQuery.error?.message || 'Erro ao carregar faturas')}
          </p>
        ) : invoices.length === 0 ? (
          <div className="py-8 text-center">
            <FileText className="h-10 w-10 mx-auto mb-3 text-ink-300" />
            <p className="text-sm text-ink-500">
              Sem faturas ainda. O historico aparece apos a primeira cobranca.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-ink-200 text-left">
                  <th className="py-2 text-xs uppercase tracking-wider text-ink-500">Data</th>
                  <th className="py-2 text-xs uppercase tracking-wider text-ink-500">Valor</th>
                  <th className="py-2 text-xs uppercase tracking-wider text-ink-500">Status</th>
                  <th className="py-2 text-xs uppercase tracking-wider text-ink-500" />
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => {
                  const st = invoiceStatusLabel(inv.status);
                  return (
                    <tr key={inv.id} className="border-b border-ink-200 hover:bg-ink-50">
                      <td className="py-3">{new Date(inv.created * 1000).toLocaleDateString('pt-BR')}</td>
                      <td className="py-3 font-medium">
                        {new Intl.NumberFormat('pt-BR', {
                          style: 'currency',
                          currency: inv.currency || 'BRL',
                        }).format(inv.amount)}
                      </td>
                      <td className="py-3">
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </td>
                      <td className="py-3 text-right">
                        {inv.pdf_url && (
                          <a
                            href={inv.pdf_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-ink-200 text-xs font-semibold text-green-700 hover:border-accent hover:bg-green-50 transition-all"
                          >
                            <Download className="h-3 w-3" /> PDF
                          </a>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
