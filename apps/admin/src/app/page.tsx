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
import { Sparkline } from '@/components/data/Sparkline';
import { Badge } from '@/components/ui/Badge';
import { CHART_COLORS, chartAxisTick, chartTooltipStyle } from '@/lib/chartTheme';
import { useAutoRefresh, formatAutoRefresh } from '@/hooks/useAutoRefresh';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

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
      <div className="card-admin p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink-950">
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
            className="p-1.5 text-ink-500 hover:text-green-700 transition-colors"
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
          <ResponsiveContainer width="100%" height={320}>
            <BarChart
              data={topProducts}
              layout="vertical"
              margin={{ left: 100, right: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
              <XAxis type="number" tick={chartAxisTick} />
              <YAxis
                dataKey="name"
                type="category"
                tick={(props: { x: number; y: number; payload: { value: string }; index: number }) => {
                  const product = topProducts[props.index];
                  return (
                    <g transform={`translate(${props.x - 90},${props.y - 8})`}>
                      {/* Thumbnail placeholder or image */}
                      {product?.image_url ? (
                        <image
                          href={product.image_url}
                          width={16}
                          height={16}
                          rx={4}
                          style={{ clipPath: 'inset(0 round 4px)' }}
                        />
                      ) : (
                        <rect
                          width={16}
                          height={16}
                          rx={4}
                          fill="var(--ink-200)"
                        />
                      )}
                      <text
                        x={22}
                        y={12}
                        fontSize={11}
                        fill="var(--ink-600)"
                        fontFamily="var(--font-sans)"
                      >
                        {props.payload.value}
                      </text>
                      {/* Sparkline */}
                      {product?.sparkline && product.sparkline.length > 0 && (
                        <g transform={`translate(${props.x + 80}, 0)`}>
                          <foreignObject width={70} height={16}>
                            <Sparkline
                              data={product.sparkline}
                              width={70}
                              height={16}
                              color="var(--green-600)"
                              strokeWidth={1.2}
                            />
                          </foreignObject>
                        </g>
                      )}
                    </g>
                  );
                }}
                width={100}
              />
              <Tooltip
                contentStyle={chartTooltipStyle}
                formatter={(value: number, key: string) =>
                  key === 'revenue'
                    ? [formatCurrency(value), 'Receita']
                    : [value, 'Unidades']
                }
              />
              <Bar
                dataKey="revenue"
                fill={CHART_COLORS.primary}
                radius={[0, 4, 4, 0]}
              />
              <Bar
                dataKey="quantity"
                fill={CHART_COLORS.secondary}
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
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
