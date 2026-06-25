'use client';

import { Suspense, useState, useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Package,
  Download,
  FileText,
  Brain,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { ErrorState } from '@fastshopping/ui';
import {
  OrderTimeDistribution,
  ConversionRateWidget,
  RevenueByCategory,
} from '@/components/dashboard/AdvancedWidgets';
import { ReportModal } from '@/components/dashboard/ReportModal';
import { FunnelChart } from '@/components/dashboard/FunnelChart';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { MetricCards, type KpiStats } from '@/components/dashboard/MetricCards';
import { GrowthActions, type GrowthAction } from '@/components/dashboard/GrowthActions';
import { RevenueChart, type ChartDataPoint } from '@/components/dashboard/RevenueChart';
import { QuickStats, type AlertsData } from '@/components/dashboard/QuickStats';
import { RecentOrders } from '@/components/dashboard/RecentOrders';
import { Badge } from '@/components/ui/Badge';
import { useAutoRefresh, formatAutoRefresh } from '@/hooks/useAutoRefresh';

// ── Helpers ──────────────────────────────────────────────────

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

function getTodayStr() {
  return new Date().toISOString().slice(0, 10);
}

function daysAgoStr(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function exportCSV(rows: Record<string, unknown>[], filename: string) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    '\uFEFF' + headers.join(','),
    ...rows.map((r) =>
      headers.map((h) => JSON.stringify(r[h] ?? '')).join(','),
    ),
  ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function TopProductRankingItem({
  product,
  rank,
  maxRevenue,
}: {
  product: { name: string; revenue: number; quantity: number; image_url?: string };
  rank: number;
  maxRevenue: number;
}) {
  const width = Math.max(5, (product.revenue / Math.max(maxRevenue, 1)) * 100);
  const isLeader = rank === 0;

  return (
    <div
      className={`group rounded-xl border p-3 transition-all hover:-translate-y-0.5 hover:shadow-md ${
        isLeader
          ? 'top-product-leader border-green-200 bg-gradient-to-r from-green-50 via-white to-white'
          : 'border-ink-200 bg-white'
      }`}
      title={`${product.name} - ${formatCurrency(product.revenue)} - ${product.quantity} unidades`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
            isLeader ? 'bg-green-600 text-white' : 'bg-ink-100 text-ink-500'
          }`}
        >
          #{rank + 1}
        </div>
        {product.image_url ? (
          <img
            src={product.image_url}
            alt=""
            className="h-10 w-10 shrink-0 rounded-lg border border-ink-100 object-cover"
          />
        ) : (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-ink-100 bg-ink-50">
            <Package className="h-4 w-4 text-ink-400" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-950">{product.name}</p>
              <p className="mt-0.5 text-xs text-ink-500">{product.quantity} unidades vendidas</p>
            </div>
            <span className="shrink-0 text-sm font-bold text-green-700">
              {formatCurrency(product.revenue)}
            </span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-ink-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-green-600 to-[var(--accent)] transition-all group-hover:brightness-105"
              style={{ width: `${width}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Dashboard Content ───────────────────────────────────

function DashboardContent() {
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState('30');
  const [customStart, setCustomStart] = useState(daysAgoStr(30));
  const [customEnd, setCustomEnd] = useState(getTodayStr());
  const [showReport, setShowReport] = useState(false);
  const { seconds, tick } = useAutoRefresh();

  const params: Record<string, string> = { period };
  if (period === 'custom' && customStart && customEnd) {
    params.start_date = customStart;
    params.end_date = customEnd;
  }
  if (period === '1') {
    params.start_date = getTodayStr();
    params.end_date = getTodayStr();
  }

  const { data, isLoading, error, refetch } = useQuery<{ data: Record<string, unknown> }>({
    queryKey: ['admin-dashboard', period, customStart, customEnd],
    queryFn: () => api.get('/admin/dashboard', params),
    refetchInterval: 30_000,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const { data: growthActionsData, isLoading: growthActionsLoading } = useQuery<{
    data: GrowthAction[];
  }>({
    queryKey: ['admin-growth-actions'],
    queryFn: () => api.get('/admin/growth/actions'),
    staleTime: 60_000,
  });

  const dismissGrowthAction = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: 'dismissed' | 'completed';
    }) => api.patch(`/admin/growth/actions/${id}/dismiss`, { status }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['admin-growth-actions'] }),
  });

  const handleRefresh = useCallback(() => {
    refetch();
    tick();
  }, [refetch, tick]);

  if (error) {
    return (
      <ErrorState
        title="Erro ao carregar dashboard"
        message={
          (error as Error).message || 'Falha na conexao com o servidor'
        }
        onRetry={() => refetch()}
      />
    );
  }

  // ── Data extraction ────────────────────────────────────

  const stats = data?.data?.kpis as KpiStats | undefined;
  const revenueByDay = (data?.data?.revenue_by_day || []) as Array<{
    date: string;
    revenue: number;
  }>;
  const prevRevenueByDay = (data?.data?.prev_revenue_by_day || []) as Array<{
    date: string;
    revenue: number;
  }>;
  const funnel = (data?.data?.funnel || []) as Array<{
    stage: string;
    label: string;
    count: number;
  }>;
  const topProducts = (data?.data?.top_products || []) as Array<{
    name: string;
    revenue: number;
    quantity: number;
    image_url?: string;
    sparkline?: number[];
  }>;
  const recentOrders = (data?.data?.recent_orders || []) as Array<{
    id: string;
    order_number: string;
    customer_name: string;
    status: string;
    total: number;
    created_at: string;
  }>;
  const alerts = (data?.data?.alerts || {
    low_stock: 0,
    pending_orders: 0,
    pending_reviews: 0,
  }) as AlertsData;
  const ordersByHour = (data?.data?.orders_by_hour || []) as Array<{
    hour: number;
    count: number;
  }>;
  const conversionData = (data?.data?.conversion || {
    visits: 0,
    orders: 0,
    paid: 0,
  }) as { visits: number; orders: number; paid: number };
  const growthActions = growthActionsData?.data || [];
  const insights = (data?.data?.insights || []) as Array<{
    id: string;
    title: string;
    body: string;
    tone: 'urgent' | 'opportunity' | 'info';
  }>;
  const categoryRevenue = (data?.data?.category_revenue || []) as Array<{
    name: string;
    revenue: number;
  }>;

  if (isLoading) return <DashboardSkeleton />;

  // ── Chart data ─────────────────────────────────────────

  const chartData: ChartDataPoint[] = revenueByDay.map((d) => ({
    date: formatDate(d.date),
    fullDate: d.date,
    revenue: d.revenue,
    prevRevenue: prevRevenueByDay.find(
      (p) => p.date === d.date,
    )?.revenue,
  }));

  return (
    <div>
      {/* ── Header ──────────────────────────────────────────── */}
      <DashboardHeader
        period={period}
        customStart={customStart}
        customEnd={customEnd}
        onPeriodChange={setPeriod}
        onCustomStartChange={setCustomStart}
        onCustomEndChange={setCustomEnd}
        seconds={seconds}
        onRefresh={handleRefresh}
      />

      {/* ── Growth Actions ──────────────────────────────────── */}
      <GrowthActions
        actions={growthActions}
        isLoading={growthActionsLoading}
        onDismiss={(params) => dismissGrowthAction.mutate(params)}
        isDismissing={dismissGrowthAction.isPending}
      />

      {/* ── AI Insights (Premium block) ──────────────────────── */}
      {insights.length > 0 && (
        <div className="card-admin p-5 mb-6 border-l-4 border-l-accent bg-gradient-to-r from-green-50/40 via-white to-white relative overflow-hidden">
          {/* Subtle sparkle accent */}
          <div className="absolute top-3 right-3 opacity-10">
            <Sparkles className="h-12 w-12 text-accent" />
          </div>
          <div className="mb-4 flex items-center justify-between gap-3 relative z-10">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Brain className="h-5 w-5 text-green-700" />
                <span className="bg-gradient-to-r from-green-700 to-accent bg-clip-text text-transparent">
                  Insights automaticos
                </span>
                <Sparkles className="h-4 w-4 text-accent animate-[countdownPulse_2s_ease-in-out_infinite]" />
              </h2>
              <p className="eyebrow mt-1">
                Sinais calculados do funil, ABC, estoque e pedidos.
              </p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 relative z-10">
            {insights.map((insight) => (
              <div
                key={insight.id}
                className={`rounded-xl border p-4 transition-colors ${
                  insight.tone === 'urgent'
                    ? 'border-[var(--danger)]/25 bg-[var(--danger-tint)]/60'
                    : insight.tone === 'opportunity'
                      ? 'border-green-200 bg-green-50/60'
                      : 'border-ink-200 bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-2">
                  <Badge
                    variant={
                      insight.tone === 'urgent'
                        ? 'danger'
                        : insight.tone === 'opportunity'
                          ? 'accent'
                          : 'info'
                    }
                    size="sm"
                  >
                    {insight.tone === 'urgent'
                      ? 'Urgente'
                      : insight.tone === 'opportunity'
                        ? 'Oportunidade'
                        : 'Info'}
                  </Badge>
                </div>
                <h3 className="text-sm font-semibold text-ink-950">
                  {insight.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-500">
                  {insight.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── KPIs ─────────────────────────────────────────────── */}
      <MetricCards stats={stats} />

      {/* ── Alerts ───────────────────────────────────────────── */}
      <QuickStats
        alerts={alerts}
        lowStockFallback={stats?.low_stock_products}
      />

      {/* ── Charts Grid ──────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Revenue Chart */}
        <RevenueChart
          chartData={chartData}
          prevRevenueByDay={prevRevenueByDay}
          period={period}
          hasData={revenueByDay.length > 0}
        />

        {/* Sales Funnel (SVG) */}
        <FunnelChart data={funnel} />
      </div>

      {/* ── Top Products ─────────────────────────────────────── */}
      <div className="card-admin p-4 sm:p-6 mb-6">
        <div className="mb-4 flex items-start justify-between gap-3 sm:items-center">
          <h3 className="flex min-w-0 items-center gap-2 font-display text-base font-bold text-ink-950">
            <Package className="h-4 w-4 text-green-700" /> Top Produtos ({period === '1' ? 'hoje' : `${period} dias`})
          </h3>
          <button
            onClick={() =>
              exportCSV(
                topProducts.map((p) => ({
                  Produto: p.name,
                  Receita: p.revenue,
                  Unidades: p.quantity,
                })),
                `top-produtos-${period}d.csv`,
              )
            }
            className="shrink-0 p-1.5 text-ink-500 hover:text-green-700 transition-colors"
            title="Exportar CSV"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
        {topProducts.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-500">
            Sem vendas no periodo
          </p>
        ) : (
          <div data-testid="top-products-ranking" className="grid gap-3">
            {topProducts.map((product, rank) => (
              <TopProductRankingItem
                key={`${product.name}-${rank}`}
                product={product}
                rank={rank}
                maxRevenue={Math.max(...topProducts.map((item) => item.revenue), 1)}
              />
            ))}
          </div>
        )}
      </div>

      {/* ── Advanced Widgets ─────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <OrderTimeDistribution data={ordersByHour} />
        <ConversionRateWidget
          visitCount={
            (conversionData as { visits: number }).visits ||
            (stats?.total_orders ?? 0) * 12 ||
            0
          }
          orderCount={
            (conversionData as { orders: number }).orders ||
            stats?.total_orders ||
            0
          }
          paidCount={
            (conversionData as { paid: number }).paid ||
            stats?.paid_orders ||
            0
          }
        />
      </div>

      {/* ── Revenue by Category ──────────────────────────────── */}
      <div className="mb-8">
        <RevenueByCategory data={categoryRevenue} />
      </div>

      {/* ── Report Button ────────────────────────────────────── */}
      <div className="flex justify-end mb-6">
        <button
          onClick={() => setShowReport(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-accent text-ink-950 rounded-xl text-sm font-semibold hover:shadow-md transition-all"
          aria-label="Gerar relatorio gerencial"
        >
          <FileText className="h-4 w-4" /> Gerar Relatorio
        </button>
      </div>

      {/* ── Report Modal ─────────────────────────────────────── */}
      {showReport && stats && (
        <ReportModal
          data={{
            period:
              period === 'custom'
                ? `${customStart} - ${customEnd}`
                : period === '1'
                  ? 'Hoje'
                  : `Ultimos ${period} dias`,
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

      {/* ── Recent Orders ────────────────────────────────────── */}
      <RecentOrders orders={recentOrders} />
    </div>
  );
}

// ── Page Export ───────────────────────────────────────────────

export default function AdminDashboard() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
