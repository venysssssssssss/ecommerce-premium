'use client';

import { Suspense, useState, useCallback, useMemo } from 'react';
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
  Sparkles,
  RefreshCw,
  Calendar,
  ChevronLeft,
  ChevronRight,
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
import { MetricCard } from '@/components/data/MetricCard';
import { DataTable, type DataTableColumn } from '@/components/data/DataTable';
import { Sparkline } from '@/components/data/Sparkline';
import { StatusBadge } from '@/components/ui/StatusBadge';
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
  Line,
  ComposedChart,
  ReferenceLine,
  Legend,
} from 'recharts';

// ── Types ────────────────────────────────────────────────────

interface GrowthAction {
  id: string;
  title: string;
  impact: string;
  reason: string;
  severity: 'urgent' | 'opportunity' | 'info';
  count: number;
  cta: { label: string; href: string };
}

// ── Constants ────────────────────────────────────────────────

const PERIOD_OPTIONS = [
  { label: 'Hoje', value: '1' },
  { label: '7 dias', value: '7' },
  { label: '30 dias', value: '30' },
  { label: '90 dias', value: '90' },
  { label: 'Personalizado', value: 'custom' },
] as const;

const ACTION_SEVERITY_STYLES: Record<GrowthAction['severity'], { border: string; bg: string; text: string; icon: string }> = {
  urgent: {
    border: 'border-l-[var(--danger)]',
    bg: 'bg-[var(--danger-tint)]/50',
    text: 'text-[var(--danger)]',
    icon: 'text-[var(--danger)]',
  },
  opportunity: {
    border: 'border-l-green-700',
    bg: 'bg-green-50/50',
    text: 'text-green-700',
    icon: 'text-green-700',
  },
  info: {
    border: 'border-l-blue-600',
    bg: 'bg-blue-50/50',
    text: 'text-blue-700',
    icon: 'text-blue-700',
  },
};

const ACTION_SEVERITY_LABELS: Record<GrowthAction['severity'], string> = {
  urgent: 'Urgente',
  opportunity: 'Oportunidade',
  info: 'Info',
};

// ── Helpers ──────────────────────────────────────────────────

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

function formatFullDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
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

// ── Custom Tooltip ───────────────────────────────────────────

function RevenueTooltip({
  active,
  payload,
  label,
  compareData,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
  compareData?: Array<{ date: string; revenue: number }>;
}) {
  if (!active || !payload || payload.length === 0 || !label) return null;

  const current = payload.find((p) => p.name === 'revenue')?.value ?? 0;
  const prev = payload.find((p) => p.name === 'prevRevenue')?.value;

  const compareEntry = compareData?.find((d) => d.date === label);
  const prevRevenue = prev ?? compareEntry?.revenue;
  const changePct =
    prevRevenue != null && prevRevenue > 0
      ? ((current - prevRevenue) / prevRevenue) * 100
      : null;

  return (
    <div
      style={{
        ...chartTooltipStyle,
        padding: '10px 14px',
        fontSize: '12px',
      }}
    >
      <p style={{ fontWeight: 600, margin: '0 0 4px', color: 'var(--ink-950)' }}>
        {new Date(label + 'T00:00:00').toLocaleDateString('pt-BR', {
          day: '2-digit',
          month: 'long',
        })}
      </p>
      <p style={{ margin: '0 0 2px', color: 'var(--green-700)' }}>
        Receita: {formatCurrency(current)}
      </p>
      {prevRevenue != null && (
        <p style={{ margin: '0 0 2px', color: 'var(--ink-400)', fontSize: '11px' }}>
          Periodo anterior: {formatCurrency(prevRevenue)}
        </p>
      )}
      {changePct != null && (
        <p
          style={{
            margin: 0,
            fontWeight: 600,
            fontSize: '11px',
            color: changePct >= 0 ? 'var(--green-700)' : 'var(--danger)',
          }}
        >
          {changePct >= 0 ? '+' : ''}
          {changePct.toFixed(1)}% vs anterior
        </p>
      )}
    </div>
  );
}

// ── Mini Calendar ────────────────────────────────────────────

function MiniCalendar({
  value,
  onChange,
  onClose,
}: {
  value: string;
  onChange: (v: string) => void;
  onClose: () => void;
}) {
  const [viewDate, setViewDate] = useState(() => {
    if (value) return new Date(value + 'T12:00:00');
    return new Date();
  });

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const selected = value;

  function prevMonth() {
    setViewDate(new Date(year, month - 1, 1));
  }
  function nextMonth() {
    setViewDate(new Date(year, month + 1, 1));
  }

  const today = getTodayStr();

  return (
    <div className="absolute z-20 top-full mt-1 bg-white border border-ink-200 rounded-xl shadow-lg p-3 w-[260px] animate-[scaleIn_0.15s_ease-out]">
      <div className="flex items-center justify-between mb-2">
        <button
          onClick={prevMonth}
          className="p-1 rounded-lg hover:bg-ink-100 text-ink-500"
          aria-label="Mes anterior"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="text-xs font-semibold text-ink-700">
          {viewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
        </span>
        <button
          onClick={nextMonth}
          className="p-1 rounded-lg hover:bg-ink-100 text-ink-500"
          aria-label="Proximo mes"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-7 mb-1">
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d) => (
          <div key={d} className="text-center text-[9px] text-ink-400 font-medium py-1">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {Array.from({ length: firstDay }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const isSelected = dateStr === selected;
          const isToday = dateStr === today;

          return (
            <button
              key={day}
              onClick={() => {
                onChange(dateStr);
                onClose();
              }}
              className={`text-center text-xs py-1.5 rounded-lg transition-colors ${
                isSelected
                  ? 'bg-accent text-ink-950 font-bold'
                  : isToday
                    ? 'border border-accent text-ink-950 font-semibold'
                    : 'hover:bg-ink-100 text-ink-600'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Period Selector ──────────────────────────────────────────

function PeriodSelector({
  period,
  customStart,
  customEnd,
  onPeriodChange,
  onCustomStartChange,
  onCustomEndChange,
}: {
  period: string;
  customStart: string;
  customEnd: string;
  onPeriodChange: (v: string) => void;
  onCustomStartChange: (v: string) => void;
  onCustomEndChange: (v: string) => void;
}) {
  const [calendarOpen, setCalendarOpen] = useState<'start' | 'end' | null>(null);
  const hoistedRef = useState(false);

  return (
    <div className="flex items-center flex-wrap gap-1.5 bg-white rounded-xl p-1 border border-ink-200">
      {PERIOD_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => {
            onPeriodChange(opt.value);
            if (opt.value !== 'custom') {
              setCalendarOpen(null);
            }
          }}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            period === opt.value
              ? 'bg-accent text-ink-950'
              : 'text-ink-500 hover:text-ink-950'
          }`}
        >
          {opt.label}
        </button>
      ))}
      {period === 'custom' && (
        <>
          <div className="relative">
            <button
              onClick={() =>
                setCalendarOpen((v) => (v === 'start' ? null : 'start'))
              }
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-ink-600 border border-ink-200 hover:border-accent transition-colors"
            >
              <Calendar className="h-3.5 w-3.5" />
              {customStart
                ? new Date(customStart + 'T12:00:00').toLocaleDateString('pt-BR')
                : 'Inicio'}
            </button>
            {calendarOpen === 'start' && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setCalendarOpen(null)} />
                <MiniCalendar
                  value={customStart}
                  onChange={onCustomStartChange}
                  onClose={() => setCalendarOpen(null)}
                />
              </>
            )}
          </div>
          <span className="text-xs text-ink-400">ate</span>
          <div className="relative">
            <button
              onClick={() =>
                setCalendarOpen((v) => (v === 'end' ? null : 'end'))
              }
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-ink-600 border border-ink-200 hover:border-accent transition-colors"
            >
              <Calendar className="h-3.5 w-3.5" />
              {customEnd
                ? new Date(customEnd + 'T12:00:00').toLocaleDateString('pt-BR')
                : 'Fim'}
            </button>
            {calendarOpen === 'end' && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setCalendarOpen(null)} />
                <MiniCalendar
                  value={customEnd}
                  onChange={onCustomEndChange}
                  onClose={() => setCalendarOpen(null)}
                />
              </>
            )}
          </div>
        </>
      )}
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
  const [compareMode, setCompareMode] = useState(false);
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

  const stats = data?.data?.kpis as Record<string, number> | undefined;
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
  }) as { low_stock: number; pending_orders: number; pending_reviews: number };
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

  // ── KPI definitions ────────────────────────────────────

  const kpis = [
    {
      label: 'Faturamento Bruto',
      rawValue: stats?.gross_revenue ?? 0,
      value: formatCurrency(stats?.gross_revenue || 0),
      sub: `${stats?.paid_orders ?? 0} pedidos pagos`,
      icon: DollarSign,
      iconTone: 'accent' as const,
      status: 'active' as const,
      trendPct: stats?.gross_revenue_trend_pct ?? null,
    },
    {
      label: 'Pedidos Totais',
      rawValue: stats?.total_orders ?? 0,
      value: stats?.total_orders ?? 0,
      sub: `${stats?.pending_orders ?? 0} pendentes`,
      icon: ShoppingBag,
      iconTone: 'accent' as const,
      status: 'active' as const,
      trendPct: stats?.total_orders_trend_pct ?? null,
    },
    {
      label: 'Ticket Medio',
      rawValue: stats?.average_ticket ?? 0,
      value: formatCurrency(stats?.average_ticket || 0),
      sub: `${stats?.canceled_orders ?? 0} cancelados`,
      icon: TrendingUp,
      iconTone: 'ink' as const,
      status: (stats?.average_ticket ?? 0) > 0 ? ('active' as const) : ('warning' as const),
      trendPct: stats?.average_ticket_trend_pct ?? null,
    },
    {
      label: 'Produtos',
      rawValue: stats?.total_products ?? 0,
      value: stats?.total_products ?? 0,
      sub: `${stats?.low_stock_products ?? 0} com estoque baixo`,
      icon: Package,
      iconTone: 'ink' as const,
      status: 'active' as const,
      trendPct: null,
    },
    {
      label: 'Promocoes Ativas',
      rawValue: stats?.active_promotions ?? 0,
      value: stats?.active_promotions ?? 0,
      sub: 'ativas no momento',
      icon: Tag,
      iconTone: 'warning' as const,
      status:
        (stats?.active_promotions ?? 0) > 0 ? ('active' as const) : ('warning' as const),
      trendPct: null,
    },
    {
      label: 'Estoque Baixo',
      rawValue: stats?.low_stock_products ?? 0,
      value: stats?.low_stock_products ?? 0,
      sub: 'precisam reposicao',
      icon: AlertTriangle,
      iconTone: 'danger' as const,
      status:
        (stats?.low_stock_products ?? 0) > 0 ? ('error' as const) : ('active' as const),
      trendPct: null,
    },
  ];

  if (isLoading) return <DashboardSkeleton />;

  // ── Chart data ─────────────────────────────────────────

  const chartData = revenueByDay.map((d) => ({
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
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-[-0.04em] text-ink-950">
            Dashboard
          </h1>
          <p className="text-ink-500 text-sm mt-1">Visao geral do negocio</p>
        </div>

        <div className="flex items-center gap-3">
          {/* Auto-refresh indicator */}
          <div className="flex items-center gap-1.5 text-xs text-ink-400">
            <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-[countdownPulse_2s_ease-in-out_infinite]" />
            <span>Atualizado ha {formatAutoRefresh(seconds)}</span>
            <button
              onClick={handleRefresh}
              className="p-1 rounded-lg hover:bg-ink-100 text-ink-400 hover:text-ink-600 transition-colors"
              aria-label="Atualizar dados"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Period selector */}
          <PeriodSelector
            period={period}
            customStart={customStart}
            customEnd={customEnd}
            onPeriodChange={setPeriod}
            onCustomStartChange={setCustomStart}
            onCustomEndChange={setCustomEnd}
          />
        </div>
      </div>

      {/* ── Growth Actions ──────────────────────────────────── */}
      {(growthActionsLoading || growthActions.length > 0) && (
        <div className="card-admin p-5 mb-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-green-700" /> O que fazer hoje
              </h2>
              <p className="eyebrow mt-1">
                Acoes praticas calculadas pelos dados da loja.
              </p>
            </div>
            {growthActions.length > 0 && (
              <span className="eyebrow font-mono">
                {growthActions.length}/7 acoes
              </span>
            )}
          </div>

          {growthActionsLoading ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="border border-ink-200 rounded-xl p-4 animate-pulse"
                >
                  <div className="h-4 bg-ink-100 rounded w-24 mb-3" />
                  <div className="h-5 bg-ink-100 rounded w-4/5 mb-2" />
                  <div className="h-3 bg-ink-100 rounded w-full" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {growthActions.map((action) => {
                const styles = ACTION_SEVERITY_STYLES[action.severity];
                return (
                  <div
                    key={action.id}
                    className={`rounded-xl border border-ink-200 p-4 border-l-4 bg-white ${styles.border}`}
                    style={{
                      background: styles.bg
                        ? `linear-gradient(135deg, ${styles.bg === 'bg-[var(--danger-tint)]/50' ? 'var(--danger-tint)' : styles.bg === 'bg-green-50/50' ? 'var(--green-50)' : '#EFF6FF'}, white)`
                        : 'white',
                    }}
                  >
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <span
                        className={`text-[10px] uppercase tracking-wider font-semibold ${styles.text}`}
                      >
                        {ACTION_SEVERITY_LABELS[action.severity]}
                      </span>
                      <Badge variant="neutral" size="sm">
                        {action.count}
                      </Badge>
                    </div>
                    <h3 className="font-semibold text-sm text-ink-950 mb-2">
                      {action.title}
                    </h3>
                    <p className="eyebrow mb-2">{action.impact}</p>
                    <p className="text-[11px] text-ink-500 mb-4">
                      Por que apareceu: {action.reason}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={action.cta.href}
                        className="inline-flex items-center rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-ink-950 hover:shadow-md transition-all"
                      >
                        {action.cta.label}
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          dismissGrowthAction.mutate({
                            id: action.id,
                            status: 'completed',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-ink-200 px-2.5 py-1.5 eyebrow hover:text-ink-950 transition-colors"
                        disabled={dismissGrowthAction.isPending}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Concluir
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          dismissGrowthAction.mutate({
                            id: action.id,
                            status: 'dismissed',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-ink-200 px-2.5 py-1.5 eyebrow hover:text-ink-950 transition-colors"
                        disabled={dismissGrowthAction.isPending}
                      >
                        <EyeOff className="h-3.5 w-3.5" /> Ocultar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {kpis.map(
          ({ label, value, rawValue, sub, icon, iconTone, status, trendPct }) => (
            <MetricCard
              key={label}
              label={label}
              value={value}
              rawValue={rawValue}
              sub={sub}
              icon={icon}
              iconTone={iconTone}
              status={status}
              animate
              trend={
                trendPct == null
                  ? undefined
                  : {
                      value: trendPct,
                      label: `${trendPct > 0 ? '+' : ''}${trendPct.toFixed(1)}% vs periodo anterior`,
                    }
              }
            />
          ),
        )}
      </div>

      {/* ── Alerts ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        {[
          {
            label: 'Estoque Baixo',
            count: alerts.low_stock ?? stats?.low_stock_products ?? 0,
            icon: AlertTriangle,
          },
          {
            label: 'Pedidos Pendentes >24h',
            count: alerts.pending_orders ?? 0,
            icon: Bell,
          },
          {
            label: 'Reviews Pendentes',
            count: alerts.pending_reviews ?? 0,
            icon: Bell,
          },
        ].map(({ label, count, icon: IconComp }) => (
          <div
            key={label}
            className={`card-admin p-4 flex items-center gap-3 border-l-4 ${
              count > 0 ? 'border-l-[var(--danger)]' : 'border-l-accent'
            }`}
          >
            <div
              className={`p-2 rounded-xl ${
                count > 0 ? 'bg-[var(--danger-tint)]' : 'bg-green-50'
              }`}
            >
              <IconComp
                className={`h-5 w-5 ${
                  count > 0 ? 'text-[var(--danger)]' : 'text-green-700'
                }`}
              />
            </div>
            <div>
              <p className="eyebrow">{label}</p>
              <p
                className={`text-lg font-bold ${
                  count > 0 ? 'text-[var(--danger)]' : 'text-green-700'
                }`}
              >
                {count}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Charts Grid ──────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Revenue Chart */}
        <div className="card-admin p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink-950">
              <TrendingUp className="h-4 w-4 text-green-700" /> Receita ({period === '1' ? 'hoje' : `${period} dias`})
            </h3>
            <div className="flex items-center gap-2">
              {/* Compare toggle */}
              <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <span className="text-[10px] text-ink-400">Comparar</span>
                <button
                  onClick={() => setCompareMode((v) => !v)}
                  className={`relative w-8 h-4 rounded-full transition-colors ${
                    compareMode ? 'bg-accent' : 'bg-ink-300'
                  }`}
                  aria-label="Comparar com periodo anterior"
                >
                  <span
                    className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform ${
                      compareMode ? 'left-4.5' : 'left-0.5'
                    }`}
                    style={{
                      transform: compareMode
                        ? 'translateX(16px)'
                        : 'translateX(0)',
                    }}
                  />
                </button>
              </label>
              <button
                onClick={() =>
                  exportCSV(
                    chartData.map((d) => ({
                      Data: d.fullDate,
                      Receita: d.revenue,
                      ...(d.prevRevenue != null
                        ? { 'Periodo Anterior': d.prevRevenue }
                        : {}),
                    })),
                    `receita-${period}d.csv`,
                  )
                }
                className="p-1.5 text-ink-500 hover:text-green-700 transition-colors"
                title="Exportar CSV"
              >
                <Download className="h-4 w-4" />
              </button>
            </div>
          </div>
          {revenueByDay.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-500">Sem dados</p>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              {compareMode ? (
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                  <XAxis dataKey="date" tick={chartAxisTick} />
                  <YAxis tick={chartAxisTick} />
                  <Tooltip
                    content={
                      <RevenueTooltip compareData={prevRevenueByDay} />
                    }
                  />
                  <Bar
                    dataKey="revenue"
                    fill={CHART_COLORS.primary}
                    radius={[4, 4, 0, 0]}
                    name="Receita"
                  />
                  {prevRevenueByDay.length > 0 && (
                    <Line
                      type="monotone"
                      dataKey="prevRevenue"
                      stroke={CHART_COLORS.danger}
                      strokeDasharray="5 5"
                      strokeWidth={2}
                      dot={false}
                      name="Periodo anterior"
                    />
                  )}
                </ComposedChart>
              ) : (
                <BarChart data={chartData}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={CHART_COLORS.grid}
                  />
                  <XAxis dataKey="date" tick={chartAxisTick} />
                  <YAxis tick={chartAxisTick} />
                  <Tooltip
                    content={
                      <RevenueTooltip compareData={prevRevenueByDay} />
                    }
                  />
                  <ReferenceLine
                    y={
                      chartData.reduce((s, d) => s + d.revenue, 0) /
                      Math.max(chartData.length, 1)
                    }
                    stroke={CHART_COLORS.danger}
                    strokeDasharray="4 4"
                    strokeWidth={1}
                  />
                  <Bar
                    dataKey="revenue"
                    fill={CHART_COLORS.primary}
                    radius={[4, 4, 0, 0]}
                    name="Receita"
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          )}
        </div>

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
      <div className="card-admin p-6">
        <h3 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ink-950">
          <ArrowUpRight className="h-4 w-4 text-green-700" /> Pedidos Recentes
        </h3>
        {recentOrders.length === 0 ? (
          <p className="py-8 text-center text-sm text-ink-500">Nenhum pedido</p>
        ) : (
          <DataTable
            rows={recentOrders}
            getRowKey={(order) => order.id}
            columns={
              [
                {
                  key: 'order',
                  header: 'Pedido',
                  className: 'font-mono',
                  render: (order) => (
                    <Link
                      href={`/pedidos/${order.id}`}
                      className="text-green-700 hover:underline font-medium"
                    >
                      {order.order_number}
                    </Link>
                  ),
                },
                {
                  key: 'customer',
                  header: 'Cliente',
                  render: (order) => order.customer_name || '—',
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (order) => (
                    <StatusBadge
                      status={order.status}
                      variant={
                        order.status === 'delivered'
                          ? 'success'
                          : order.status === 'canceled'
                            ? 'danger'
                            : order.status === 'pending_payment'
                              ? 'warning'
                              : 'neutral'
                      }
                    />
                  ),
                },
                {
                  key: 'date',
                  header: 'Data',
                  render: (order) => formatFullDate(order.created_at),
                  align: 'right',
                  className: 'text-ink-500',
                },
                {
                  key: 'total',
                  header: 'Total',
                  align: 'right',
                  className: 'font-mono font-semibold',
                  render: (order) => formatCurrency(order.total),
                },
              ] satisfies DataTableColumn<typeof recentOrders[number]>[]
            }
          />
        )}
      </div>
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
