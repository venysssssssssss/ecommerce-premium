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
} from 'lucide-react';
import { api } from '@/lib/api';
import { Skeleton, ErrorState } from '@fastshopping/ui';
import { OrderTimeDistribution, ConversionRateWidget } from '@/components/dashboard/AdvancedWidgets';
import { ReportModal } from '@/components/dashboard/ReportModal';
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
  urgent: 'border-red-500/40 bg-red-500/5 text-red-300',
  opportunity: 'border-gold/40 bg-gold/5 text-gold',
  info: 'border-blue-500/40 bg-blue-500/5 text-blue-300',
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

  const kpis = [
    { label: 'Faturamento Bruto', value: stats?.gross_revenue != null ? formatCurrency(stats.gross_revenue) : '\u2014', sub: `${stats?.paid_orders ?? 0} pedidos pagos`, icon: DollarSign, color: 'text-green-400', bg: 'bg-green-500/10', dot: 'status-active', trendPct: stats?.gross_revenue_trend_pct ?? null },
    { label: 'Pedidos Totais', value: stats?.total_orders ?? '\u2014', sub: `${stats?.pending_orders ?? 0} pendentes`, icon: ShoppingBag, color: 'text-gold', bg: 'bg-gold/10', dot: 'status-active', trendPct: stats?.total_orders_trend_pct ?? null },
    { label: 'Ticket Medio', value: stats?.average_ticket ? formatCurrency(stats.average_ticket) : '\u2014', sub: `${stats?.canceled_orders ?? 0} cancelados`, icon: TrendingUp, color: 'text-purple-400', bg: 'bg-purple-500/10', dot: stats?.average_ticket > 0 ? 'status-active' : 'status-warning', trendPct: stats?.average_ticket_trend_pct ?? null },
    { label: 'Produtos', value: stats?.total_products ?? '\u2014', sub: `${stats?.low_stock_products ?? 0} com estoque baixo`, icon: Package, color: 'text-blue-400', bg: 'bg-blue-500/10', dot: 'status-active', trendPct: null },
    { label: 'Promocoes Ativas', value: stats?.active_promotions ?? '\u2014', sub: 'ativas no momento', icon: Tag, color: 'text-orange-400', bg: 'bg-orange-500/10', dot: (stats?.active_promotions ?? 0) > 0 ? 'status-active' : 'status-warning', trendPct: null },
    { label: 'Estoque Baixo', value: stats?.low_stock_products ?? '\u2014', sub: 'precisam reposicao', icon: AlertTriangle, color: 'text-red-400', bg: 'bg-red-500/10', dot: (stats?.low_stock_products ?? 0) > 0 ? 'status-error' : 'status-active', trendPct: null },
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
    pending_payment: 'bg-yellow-500',
    paid: 'bg-blue-500',
    confirmed: 'bg-green-500',
    picking: 'bg-purple-500',
    shipped: 'bg-indigo-500',
    delivered: 'bg-emerald-500',
    canceled: 'bg-red-500',
  };

  const funnelGradients: Record<string, string> = {
    pending_payment: 'linear-gradient(90deg, #ca8a04, #eab308)',
    paid: 'linear-gradient(90deg, #3b82f6, #60a5fa)',
    confirmed: 'linear-gradient(90deg, #16a34a, #22c55e)',
    picking: 'linear-gradient(90deg, #7c3aed, #a855f7)',
    shipped: 'linear-gradient(90deg, #6366f1, #818cf8)',
    delivered: 'linear-gradient(90deg, #059669, #10b981)',
    canceled: 'linear-gradient(90deg, #dc2626, #ef4444)',
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-[#A0A0A0] text-sm mt-1">Visao geral do negocio</p>
        </div>

        {/* Date Range Picker */}
        <div className="flex items-center gap-1 bg-surface rounded-xl p-1 border border-[#2E2E2E]">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setPeriod(opt.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                period === opt.value
                  ? 'bg-gold text-[#0A0A0A]'
                  : 'text-[#A0A0A0] hover:text-[#F5F5F5]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Date Range */}
      {period === 'custom' && (
        <div className="flex items-center gap-3 mb-4 px-4 py-3 bg-surface rounded-xl border border-[#2E2E2E]">
          <label className="text-xs text-[#A0A0A0]">De:</label>
          <input type="date" className="input-admin text-sm" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
          <label className="text-xs text-[#A0A0A0]">Ate:</label>
          <input type="date" className="input-admin text-sm" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
        </div>
      )}

      {/* Command Center */}
      {(growthActionsLoading || growthActions.length > 0) && (
        <div className="card-admin p-5 mb-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-gold" /> O que fazer hoje
              </h2>
              <p className="text-xs text-premium-muted mt-1">
                Ações práticas calculadas pelos dados da loja.
              </p>
            </div>
            {growthActions.length > 0 && (
              <span className="text-xs text-premium-muted font-mono">{growthActions.length}/7 ações</span>
            )}
          </div>

          {growthActionsLoading ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="border border-border rounded-xl p-4 animate-pulse">
                  <div className="h-4 bg-surface rounded w-24 mb-3" />
                  <div className="h-5 bg-surface rounded w-4/5 mb-2" />
                  <div className="h-3 bg-surface rounded w-full" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {growthActions.map((action) => (
                <div
                  key={action.id}
                  className={`rounded-xl border p-4 ${ACTION_SEVERITY_STYLES[action.severity]}`}
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <span className="text-[10px] uppercase tracking-wider font-semibold">
                      {ACTION_SEVERITY_LABELS[action.severity]}
                    </span>
                    <span className="text-xs font-mono opacity-80">{action.count}</span>
                  </div>
                  <h3 className="font-semibold text-sm text-white mb-2">{action.title}</h3>
                  <p className="text-xs text-premium-muted mb-2">{action.impact}</p>
                  <p className="text-[11px] text-premium-muted/80 mb-4">Por que apareceu: {action.reason}</p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={action.cta.href}
                      className="inline-flex items-center rounded-lg bg-gold px-3 py-1.5 text-xs font-semibold text-surface-black hover:shadow-gold transition-all"
                    >
                      {action.cta.label}
                    </a>
                    <button
                      type="button"
                      onClick={() => dismissGrowthAction.mutate({ id: action.id, status: 'completed' })}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs text-premium-muted hover:text-white"
                      disabled={dismissGrowthAction.isPending}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Concluir
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissGrowthAction.mutate({ id: action.id, status: 'dismissed' })}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs text-premium-muted hover:text-white"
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

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {kpis.map(({ label, value, sub, icon: Icon, color, bg, dot, trendPct }) => (
          <div key={label} className="card-admin p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-[#A0A0A0]">{label}</span>
              <div className={`p-2 rounded-xl ${bg}`}>
                <Icon className={`h-5 w-5 ${color}`} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-bold">{value}</p>
              {dot && <span className={`status-dot ${dot}`} />}
              {trendPct != null && trendPct !== 0 && (
                <span className={`inline-flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-full ${
                  trendPct > 0
                    ? 'bg-green-500/10 text-green-400'
                    : 'bg-red-500/10 text-red-400'
                }`}
                  title={`${trendPct > 0 ? '+' : ''}${trendPct.toFixed(1)}% vs per\u00edodo anterior`}
                >
                  {trendPct > 0 ? '\u25B2' : '\u25BC'}
                  {Math.abs(trendPct).toFixed(1)}%
                </span>
              )}
            </div>
            <p className="text-xs text-[#A0A0A0] mt-1">{sub}</p>
          </div>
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
              count > 0 ? 'border-l-red-500' : 'border-l-green-500'
            }`}
          >
            <div className={`p-2 rounded-xl ${count > 0 ? 'bg-red-500/10' : 'bg-green-500/10'}`}>
              <Icon className={`h-5 w-5 ${count > 0 ? 'text-red-400' : 'text-green-400'}`} />
            </div>
            <div>
              <p className="text-xs text-[#A0A0A0]">{label}</p>
              <p className={`text-lg font-bold ${count > 0 ? 'text-red-400' : 'text-green-400'}`}>{count}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Revenue Chart with Recharts */}
        <div className="card-admin p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-gold" /> Receita ({period} dias)
            </h3>
            <button
              onClick={() => exportCSV(chartData, `receita-${period}d.csv`)}
              className="p-1.5 text-[#A0A0A0] hover:text-gold transition-colors"
              title="Exportar CSV"
            >
              <Download className="h-4 w-4" />
            </button>
          </div>
          {revenueByDay.length === 0 ? (
            <p className="text-[#A0A0A0] text-sm text-center py-8">Sem dados</p>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2E2E2E" />
                <XAxis dataKey="date" tick={{ fill: '#A0A0A0', fontSize: 11 }} />
                <YAxis tick={{ fill: '#A0A0A0', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    background: '#1A1A1A',
                    border: '1px solid #2E2E2E',
                    borderRadius: '8px',
                    color: '#F5F5F5',
                  }}
                  formatter={(value: number) => [formatCurrency(value), 'Receita']}
                />
                <Bar dataKey="revenue" fill="#C9A84C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Order Funnel */}
        <div className="card-admin p-6">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-gold" /> Funil de Pedidos
          </h3>
          {funnel.length === 0 ? (
            <p className="text-[#A0A0A0] text-sm text-center py-8">Sem dados</p>
          ) : (
            <div className="space-y-3">
              {funnel.map((f: any) => {
                const maxCount = Math.max(...funnel.map((x: any) => x.count), 1);
                return (
                  <div key={f.stage} className="flex items-center gap-3">
                    <div className={`w-2.5 h-2.5 rounded-full ${statusColors[f.stage] || 'bg-gray-500'}`} />
                    <span className="text-sm text-[#A0A0A0] w-28">{f.label}</span>
                    <div className="flex-1 h-6 bg-surface rounded-full overflow-hidden">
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
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Package className="h-4 w-4 text-gold" /> Top Produtos ({period} dias)
          </h3>
          <button
            onClick={() => exportCSV(topProducts, `top-produtos-${period}d.csv`)}
            className="p-1.5 text-[#A0A0A0] hover:text-gold transition-colors"
            title="Exportar CSV"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
        {topProducts.length === 0 ? (
          <p className="text-[#A0A0A0] text-sm text-center py-8">Sem vendas no período</p>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={topProducts} layout="vertical" margin={{ left: 80 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2E2E2E" />
              <XAxis type="number" tick={{ fill: '#A0A0A0', fontSize: 11 }} />
              <YAxis dataKey="name" type="category" tick={{ fill: '#A0A0A0', fontSize: 11 }} width={140} />
              <Tooltip
                contentStyle={{ background: '#1A1A1A', border: '1px solid #2E2E2E', borderRadius: '8px', color: '#F5F5F5' }}
                formatter={(value: number, key: string) => key === 'revenue' ? [formatCurrency(value), 'Receita'] : [value, 'Unidades']}
              />
              <Bar dataKey="revenue" fill="#C9A84C" radius={[0, 4, 4, 0]} />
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
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-gold text-[#0A0A0A] rounded-xl text-sm font-semibold hover:shadow-gold transition-all"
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
        <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
          <ArrowUpRight className="h-4 w-4 text-gold" /> Pedidos Recentes
        </h3>
        {recentOrders.length === 0 ? (
          <p className="text-[#A0A0A0] text-sm text-center py-8">Nenhum pedido</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="px-4 py-2 text-xs text-[#A0A0A0]">Pedido</th>
                  <th className="px-4 py-2 text-xs text-[#A0A0A0]">Cliente</th>
                  <th className="px-4 py-2 text-xs text-[#A0A0A0]">Status</th>
                  <th className="px-4 py-2 text-xs text-[#A0A0A0]">Total</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o: any) => (
                  <tr key={o.id} className="border-b border-border/50 hover:bg-surface/50 text-sm">
                    <td className="px-4 py-3 font-mono">
                      <a href={`/pedidos?id=${o.id}`} className="text-gold hover:underline">
                        {o.order_number}
                      </a>
                    </td>
                    <td className="px-4 py-3">{o.customer_name}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                        o.status === 'delivered' ? 'bg-green-500/10 text-green-400' :
                        o.status === 'canceled' ? 'bg-red-500/10 text-red-400' :
                        'bg-blue-500/10 text-blue-400'
                      }`}>{o.status}</span>
                    </td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(o.total)}</td>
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
