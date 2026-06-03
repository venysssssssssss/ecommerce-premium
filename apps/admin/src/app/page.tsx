'use client';

import { Suspense, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DollarSign,
  ShoppingBag,
  TrendingUp,
  Package,
  AlertTriangle,
  Tag,
  ArrowUpRight,
  Bell,
  Download,
  FileText,
  Lightbulb,
  CheckCircle2,
  EyeOff,
  Brain,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Skeleton, ErrorState } from '@fastshopping/ui';
import { OrderTimeDistribution, ConversionRateWidget } from '@/components/dashboard/AdvancedWidgets';
import { ReportModal } from '@/components/dashboard/ReportModal';
import { MetricCard } from '@/components/data/MetricCard';
import { DataTable, type DataTableColumn } from '@/components/data/DataTable';
import { CHART_COLORS, chartAxisTick, chartTooltipStyle } from '@/lib/chartTheme';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

const PERIOD_OPTIONS = [
  { label: '7 dias', value: '7' },
  { label: '30 dias', value: '30' },
  { label: '90 dias', value: '90' },
  { label: 'Personalizado', value: 'custom' },
] as const;

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

function exportCSV(rows: any[], filename: string) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => JSON.stringify(r[h] ?? '')).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface GrowthAction {
  id: string;
  title: string;
  impact: string;
  reason: string;
  severity: 'urgent' | 'opportunity' | 'info';
  count: number;
  cta: { label: string; href: string };
}

const ACTION_SEVERITY_STYLES: Record<GrowthAction['severity'], string> = {
  urgent: 'border-[var(--danger)]/25 bg-[var(--danger-tint)] text-[var(--danger)]',
  opportunity: 'border-green-200 bg-green-50 text-green-700',
  info: 'border-ink-200 bg-ink-50 text-ink-700',
};

const ACTION_SEVERITY_LABELS: Record<GrowthAction['severity'], string> = {
  urgent: 'Urgente',
  opportunity: 'Oportunidade',
  info: 'Info',
};

function DashboardContent() {
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState('30');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showReport, setShowReport] = useState(false);

  const params: Record<string, string> = { period };
  if (period === 'custom' && customStart && customEnd) {
    params.start_date = customStart;
    params.end_date = customEnd;
  }

  const { data, isLoading, error, refetch } = useQuery<{ data: any }>({
    queryKey: ['admin-dashboard', period, customStart, customEnd],
    queryFn: () => api.get('/admin/dashboard', params),
    refetchInterval: 30_000,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const { data: growthActionsData, isLoading: growthActionsLoading } = useQuery<{ data: GrowthAction[] }>({
    queryKey: ['admin-growth-actions'],
    queryFn: () => api.get('/admin/growth/actions'),
    staleTime: 60_000,
  });

  const dismissGrowthAction = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'dismissed' | 'completed' }) =>
      api.patch(`/admin/growth/actions/${id}/dismiss`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-growth-actions'] }),
  });

  if (error) {
    return (
      <ErrorState
        title="Erro ao carregar dashboard"
        message={(error as Error).message || 'Falha na conexao com o servidor'}
        onRetry={() => refetch()}
      />
    );
  }

  const stats = data?.data?.kpis;
  const revenueByDay = data?.data?.revenue_by_day || [];
  const funnel = data?.data?.funnel || [];
  const topProducts = data?.data?.top_products || [];
  const recentOrders = data?.data?.recent_orders || [];
  const alerts = data?.data?.alerts || { low_stock: 0, pending_orders: 0, pending_reviews: 0 };
  const ordersByHour = data?.data?.orders_by_hour || [];
  const conversionData = data?.data?.conversion || { visits: 0, orders: 0, paid: 0 };
  const growthActions = growthActionsData?.data || [];
  const insights = data?.data?.insights || [];

  const kpis = [
    { label: 'Faturamento Bruto', value: stats?.gross_revenue != null ? formatCurrency(stats.gross_revenue) : '—', sub: `${stats?.paid_orders ?? 0} pedidos pagos`, icon: DollarSign, iconTone: 'accent' as const, status: 'active' as const, trendPct: stats?.gross_revenue_trend_pct ?? null },
    { label: 'Pedidos Totais', value: stats?.total_orders ?? '—', sub: `${stats?.pending_orders ?? 0} pendentes`, icon: ShoppingBag, iconTone: 'accent' as const, status: 'active' as const, trendPct: stats?.total_orders_trend_pct ?? null },
    { label: 'Ticket Medio', value: stats?.average_ticket ? formatCurrency(stats.average_ticket) : '—', sub: `${stats?.canceled_orders ?? 0} cancelados`, icon: TrendingUp, iconTone: 'ink' as const, status: stats?.average_ticket > 0 ? 'active' as const : 'warning' as const, trendPct: stats?.average_ticket_trend_pct ?? null },
    { label: 'Produtos', value: stats?.total_products ?? '—', sub: `${stats?.low_stock_products ?? 0} com estoque baixo`, icon: Package, iconTone: 'ink' as const, status: 'active' as const, trendPct: null },
    { label: 'Promocoes Ativas', value: stats?.active_promotions ?? '—', sub: 'ativas no momento', icon: Tag, iconTone: 'warning' as const, status: (stats?.active_promotions ?? 0) > 0 ? 'active' as const : 'warning' as const, trendPct: null },
    { label: 'Estoque Baixo', value: stats?.low_stock_products ?? '—', sub: 'precisam reposicao', icon: AlertTriangle, iconTone: 'danger' as const, status: (stats?.low_stock_products ?? 0) > 0 ? 'error' as const : 'active' as const, trendPct: null },
  ];

  if (isLoading) {
    return (
      <div>
        <div className="skeleton h-8 w-48 mb-2" />
        <div className="skeleton h-4 w-64 mb-8" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card-admin p-5">
              <div className="skeleton h-4 w-24 mb-3" />
              <div className="skeleton h-8 w-32 mb-1" />
              <div className="skeleton h-3 w-20" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const chartData = revenueByDay.map((d: any) => ({
    date: formatDate(d.date),
    revenue: d.revenue,
  }));

  const statusColors: Record<string, string> = {
    pending_payment: 'bg-[#E08A1E]',
    paid: 'bg-ink-300',
    confirmed: 'bg-accent',
    picking: 'bg-ink-500',
    shipped: 'bg-ink-700',
    delivered: 'bg-green-700',
    canceled: 'bg-[var(--danger)]',
  };

  const funnelGradients: Record<string, string> = {
    pending_payment: 'linear-gradient(90deg, #E08A1E, #F6C45D)',
    paid: 'linear-gradient(90deg, var(--ink-300), var(--ink-200))',
    confirmed: 'linear-gradient(90deg, var(--green-700), var(--accent))',
    picking: 'linear-gradient(90deg, var(--ink-600), var(--ink-400))',
    shipped: 'linear-gradient(90deg, var(--ink-700), var(--ink-500))',
    delivered: 'linear-gradient(90deg, var(--green-700), var(--green-300))',
    canceled: 'linear-gradient(90deg, #C0392B, #E56B61)',
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.04em] text-ink-950">Dashboard</h1>
          <p className="text-ink-500 text-sm mt-1">Visao geral do negocio</p>
        </div>

        {/* Date Range Picker */}
        <div className="flex items-center gap-1 bg-white rounded-xl p-1 border border-ink-200">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setPeriod(opt.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                period === opt.value
                  ? 'bg-accent text-ink-950'
                  : 'text-ink-500 hover:text-ink-950'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Date Range */}
      {period === 'custom' && (
        <div className="flex items-center gap-3 mb-4 px-4 py-3 bg-white rounded-xl border border-ink-200">
          <label className="eyebrow">De:</label>
          <input type="date" className="input-admin text-sm" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
          <label className="eyebrow">Ate:</label>
          <input type="date" className="input-admin text-sm" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
        </div>
      )}

      {/* Command Center */}
      {(growthActionsLoading || growthActions.length > 0) && (
        <div className="card-admin p-5 mb-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-green-700" /> O que fazer hoje
              </h2>
              <p className="eyebrow mt-1">
                Ações práticas calculadas pelos dados da loja.
              </p>
            </div>
            {growthActions.length > 0 && (
              <span className="eyebrow font-mono">{growthActions.length}/7 ações</span>
            )}
          </div>

          {growthActionsLoading ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="border border-ink-200 rounded-xl p-4 animate-pulse">
                  <div className="h-4 bg-white rounded w-24 mb-3" />
                  <div className="h-5 bg-white rounded w-4/5 mb-2" />
                  <div className="h-3 bg-white rounded w-full" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {growthActions.map((action) => (
                <div
                  key={action.id}
                  className={`rounded-xl border p-4 bg-white ${ACTION_SEVERITY_STYLES[action.severity]}`}
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <span className="text-[10px] uppercase tracking-wider font-semibold">
                      {ACTION_SEVERITY_LABELS[action.severity]}
                    </span>
                    <span className="text-xs font-mono opacity-80">{action.count}</span>
                  </div>
                  <h3 className="font-semibold text-sm text-ink-950 mb-2">{action.title}</h3>
                  <p className="eyebrow mb-2">{action.impact}</p>
                  <p className="text-[11px] text-ink-500 mb-4">Por que apareceu: {action.reason}</p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={action.cta.href}
                      className="inline-flex items-center rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-ink-950 hover:shadow-md transition-all"
                    >
                      {action.cta.label}
                    </a>
                    <button
                      type="button"
                      onClick={() => dismissGrowthAction.mutate({ id: action.id, status: 'completed' })}
                      className="inline-flex items-center gap-1 rounded-lg border border-ink-200 px-2.5 py-1.5 eyebrow hover:text-ink-950"
                      disabled={dismissGrowthAction.isPending}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Concluir
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissGrowthAction.mutate({ id: action.id, status: 'dismissed' })}
                      className="inline-flex items-center gap-1 rounded-lg border border-ink-200 px-2.5 py-1.5 eyebrow hover:text-ink-950"
                      disabled={dismissGrowthAction.isPending}
                    >
                      <EyeOff className="h-3.5 w-3.5" /> Ocultar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {insights.length > 0 && (
        <div className="card-admin p-5 mb-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Brain className="h-5 w-5 text-green-700" /> Insights automáticos
              </h2>
              <p className="eyebrow mt-1">Sinais calculados do funil, ABC, estoque e pedidos.</p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {insights.map((insight: any) => (
              <div
                key={insight.id}
                className={`rounded-xl border p-4 ${
                  insight.tone === 'urgent'
                    ? 'border-[var(--danger)]/25 bg-[var(--danger-tint)]'
                    : insight.tone === 'opportunity'
                      ? 'border-green-200 bg-green-50'
                      : 'border-ink-200 bg-white'
                }`}
              >
                <p className="eyebrow mb-2">{insight.tone}</p>
                <h3 className="text-sm font-semibold text-ink-950">{insight.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-500">{insight.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {kpis.map(({ label, value, sub, icon, iconTone, status, trendPct }) => (
          <MetricCard
            key={label}
            label={label}
            value={value}
            sub={sub}
            icon={icon}
            iconTone={iconTone}
            status={status}
            trend={trendPct == null ? undefined : { value: trendPct, label: `${trendPct > 0 ? '+' : ''}${trendPct.toFixed(1)}% vs período anterior` }}
          />
        ))}
      </div>

      {/* Alerts Card */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {[
          { label: 'Estoque Baixo', count: alerts.low_stock ?? stats?.low_stock_products ?? 0, icon: AlertTriangle },
          { label: 'Pedidos Pendentes >24h', count: alerts.pending_orders ?? 0, icon: Bell },
          { label: 'Reviews Pendentes', count: alerts.pending_reviews ?? 0, icon: Bell },
        ].map(({ label, count, icon: Icon }) => (
          <div
            key={label}
            className={`card-admin p-4 flex items-center gap-3 border-l-4 ${
              count > 0 ? 'border-l-[var(--danger)]' : 'border-l-accent'
            }`}
          >
            <div className={`p-2 rounded-xl ${count > 0 ? 'bg-[var(--danger-tint)]' : 'bg-green-50'}`}>
              <Icon className={`h-5 w-5 ${count > 0 ? 'text-[var(--danger)]' : 'text-green-700'}`} />
            </div>
            <div>
              <p className="eyebrow">{label}</p>
              <p className={`text-lg font-bold ${count > 0 ? 'text-[var(--danger)]' : 'text-green-700'}`}>{count}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Revenue Chart with Recharts */}
        <div className="card-admin p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink-950">
              <TrendingUp className="h-4 w-4 text-green-700" /> Receita ({period} dias)
            </h3>
            <button
              onClick={() => exportCSV(chartData, `receita-${period}d.csv`)}
              className="p-1.5 text-ink-500 hover:text-green-700 transition-colors"
              title="Exportar CSV"
            >
              <Download className="h-4 w-4" />
            </button>
          </div>
          {revenueByDay.length === 0 ? (
            <p className="text-ink-500 text-sm text-center py-8">Sem dados</p>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                <XAxis dataKey="date" tick={chartAxisTick} />
                <YAxis tick={chartAxisTick} />
                <Tooltip
                  contentStyle={chartTooltipStyle}
                  formatter={(value: number) => [formatCurrency(value), 'Receita']}
                />
                <Bar dataKey="revenue" fill={CHART_COLORS.primary} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Order Funnel */}
        <div className="card-admin p-6">
          <h3 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ink-950">
            <ShoppingBag className="h-4 w-4 text-green-700" /> Funil de Pedidos
          </h3>
          {funnel.length === 0 ? (
            <p className="text-ink-500 text-sm text-center py-8">Sem dados</p>
          ) : (
            <div className="space-y-3">
              {funnel.map((f: any) => {
                const maxCount = Math.max(...funnel.map((x: any) => x.count), 1);
                return (
                  <div key={f.stage} className="flex items-center gap-3">
                    <div className={`w-2.5 h-2.5 rounded-full ${statusColors[f.stage] || 'bg-ink-300'}`} />
                    <span className="text-sm text-ink-500 w-28">{f.label}</span>
                    <div className="flex-1 h-6 bg-ink-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${(f.count / maxCount) * 100}%`,
                          background: funnelGradients[f.stage] || '#6b7280',
                          opacity: 0.8,
                        }}
                      />
                    </div>
                    <span className="text-sm font-semibold w-8 text-right">{f.count}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Top Products */}
      <div className="card-admin p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink-950">
            <Package className="h-4 w-4 text-green-700" /> Top Produtos ({period} dias)
          </h3>
          <button
            onClick={() => exportCSV(topProducts, `top-produtos-${period}d.csv`)}
            className="p-1.5 text-ink-500 hover:text-green-700 transition-colors"
            title="Exportar CSV"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
        {topProducts.length === 0 ? (
          <p className="text-ink-500 text-sm text-center py-8">Sem vendas no período</p>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={topProducts} layout="vertical" margin={{ left: 80 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
              <XAxis type="number" tick={chartAxisTick} />
              <YAxis dataKey="name" type="category" tick={chartAxisTick} width={140} />
              <Tooltip
                contentStyle={chartTooltipStyle}
                formatter={(value: number, key: string) => key === 'revenue' ? [formatCurrency(value), 'Receita'] : [value, 'Unidades']}
              />
              <Bar dataKey="revenue" fill={CHART_COLORS.primary} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Advanced Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <OrderTimeDistribution data={ordersByHour} />
        <ConversionRateWidget
          visitCount={conversionData.visits || stats?.total_orders * 12 || 0}
          orderCount={conversionData.orders || stats?.total_orders || 0}
          paidCount={conversionData.paid || stats?.paid_orders || 0}
        />
      </div>

      {/* Report Button */}
      <div className="flex justify-end mb-6">
        <button
          onClick={() => setShowReport(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-accent text-ink-950 rounded-xl text-sm font-semibold hover:shadow-md transition-all"
          aria-label="Gerar relatório gerencial"
        >
          <FileText className="h-4 w-4" /> Gerar Relatório
        </button>
      </div>

      {/* Report Modal */}
      {showReport && stats && (
        <ReportModal
          data={{
            period: period === 'custom' ? `${customStart} - ${customEnd}` : `Últimos ${period} dias`,
            kpis: {
              gross_revenue: stats.gross_revenue || 0,
              total_orders: stats.total_orders || 0,
              average_ticket: stats.average_ticket || 0,
              paid_orders: stats.paid_orders || 0,
              canceled_orders: stats.canceled_orders || 0,
              total_products: stats.total_products || 0,
              low_stock_products: stats.low_stock_products || 0,
            },
            topProducts,
            revenueByDay,
          }}
          onClose={() => setShowReport(false)}
        />
      )}

      {/* Recent Orders */}
      <div className="card-admin p-6">
        <h3 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ink-950">
          <ArrowUpRight className="h-4 w-4 text-green-700" /> Pedidos Recentes
        </h3>
        {recentOrders.length === 0 ? (
          <p className="text-ink-500 text-sm text-center py-8">Nenhum pedido</p>
        ) : (
          <DataTable
            rows={recentOrders}
            getRowKey={(order: any) => order.id}
            columns={[
              {
                key: 'order',
                header: 'Pedido',
                className: 'font-mono',
                render: (order: any) => (
                  <a href={`/pedidos?id=${order.id}`} className="text-green-700 hover:underline">
                    {order.order_number}
                  </a>
                ),
              },
              { key: 'customer', header: 'Cliente', render: (order: any) => order.customer_name },
              {
                key: 'status',
                header: 'Status',
                render: (order: any) => (
                  <span className={`rounded-full px-2 py-0.5 text-xs ${
                    order.status === 'delivered' ? 'bg-green-50 text-green-700' :
                    order.status === 'canceled' ? 'bg-[var(--danger-tint)] text-[var(--danger)]' :
                    'bg-ink-100 text-ink-600'
                  }`}>{order.status}</span>
                ),
              },
              { key: 'total', header: 'Total', align: 'right', className: 'font-mono font-semibold', render: (order: any) => formatCurrency(order.total) },
            ] satisfies DataTableColumn<any>[]}
          />
        )}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  return (
    <Suspense
      fallback={
        <div>
          <div className="skeleton h-8 w-48 mb-2" />
          <div className="skeleton h-4 w-64 mb-8" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="card-admin p-5">
                <div className="skeleton h-4 w-24 mb-3" />
                <div className="skeleton h-8 w-32" />
              </div>
            ))}
          </div>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
