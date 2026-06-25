'use client';

import { useState } from 'react';
import { TrendingUp, Download } from 'lucide-react';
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
} from 'recharts';
import { CHART_COLORS, chartAxisTick, chartTooltipStyle } from '@/lib/chartTheme';

// ── Helpers ──────────────────────────────────────────────────

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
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

// ── Tooltip ──────────────────────────────────────────────────

function RevenueTooltip({
  active,
  payload,
  label,
  compareData,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string; payload?: { fullDate?: string } }>;
  label?: string;
  compareData?: Array<{ date: string; revenue: number }>;
}) {
  if (!active || !payload || payload.length === 0 || !label) return null;

  const current = payload.find((p) => p.name === 'revenue')?.value ?? 0;
  const prev = payload.find((p) => p.name === 'prevRevenue')?.value;
  const pointDate = payload[0]?.payload?.fullDate ?? label;

  const compareEntry = compareData?.find((d) => d.date === pointDate);
  const prevRevenue = prev ?? compareEntry?.revenue;
  const changePct =
    prevRevenue != null && prevRevenue > 0
      ? ((current - prevRevenue) / prevRevenue) * 100
      : null;

  const parsedDate = pointDate ? new Date(`${pointDate}T00:00:00`) : null;
  const title =
    parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })
      : pointDate;

  return (
    <div
      style={{
        ...chartTooltipStyle,
        padding: '10px 14px',
        fontSize: '12px',
      }}
    >
      <p style={{ fontWeight: 600, margin: '0 0 4px', color: 'var(--ink-950)' }}>
        {title}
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

// ── Types ────────────────────────────────────────────────────

export interface ChartDataPoint {
  date: string;
  fullDate: string;
  revenue: number;
  prevRevenue?: number;
}

export interface RevenueChartProps {
  chartData: ChartDataPoint[];
  prevRevenueByDay: Array<{ date: string; revenue: number }>;
  period: string;
  hasData: boolean;
}

// ── Component ────────────────────────────────────────────────

export function RevenueChart({ chartData, prevRevenueByDay, period, hasData }: RevenueChartProps) {
  const [compareMode, setCompareMode] = useState(false);

  return (
    <div className="card-admin p-4 sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="flex min-w-0 items-center gap-2 font-display text-base font-bold text-ink-950">
          <TrendingUp className="h-4 w-4 text-green-700" /> Receita ({period === '1' ? 'hoje' : `${period} dias`})
        </h3>
        <div className="flex shrink-0 items-center gap-2">
          {/* Compare toggle */}
          <label className="flex min-h-11 shrink-0 cursor-pointer select-none items-center gap-2 rounded-full border border-ink-200 bg-white px-3 text-xs font-semibold text-ink-500 shadow-sm">
            <span className="whitespace-nowrap">Comparar</span>
            <button
              type="button"
              onClick={() => setCompareMode((v) => !v)}
              className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                compareMode ? 'bg-accent' : 'bg-ink-300'
              }`}
              aria-label="Comparar com periodo anterior"
              aria-pressed={compareMode}
            >
              <span
                className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform"
                style={{
                  transform: compareMode ? 'translateX(16px)' : 'translateX(0)',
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
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-ink-500 transition-colors hover:bg-ink-50 hover:text-green-700"
            title="Exportar CSV"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>
      {!hasData ? (
        <p className="py-8 text-center text-sm text-ink-500">Sem dados</p>
      ) : (
        <ResponsiveContainer width="100%" height={300}>
          {compareMode ? (
            <ComposedChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
              <XAxis dataKey="date" tick={chartAxisTick} />
              <YAxis tick={chartAxisTick} />
              <Tooltip content={<RevenueTooltip compareData={prevRevenueByDay} />} />
              <Bar dataKey="revenue" fill={CHART_COLORS.primary} radius={[4, 4, 0, 0]} name="Receita" />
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
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
              <XAxis dataKey="date" tick={chartAxisTick} />
              <YAxis tick={chartAxisTick} />
              <Tooltip content={<RevenueTooltip compareData={prevRevenueByDay} />} />
              <ReferenceLine
                y={chartData.reduce((s, d) => s + d.revenue, 0) / Math.max(chartData.length, 1)}
                stroke={CHART_COLORS.danger}
                strokeDasharray="4 4"
                strokeWidth={1}
              />
              <Bar dataKey="revenue" fill={CHART_COLORS.primary} radius={[4, 4, 0, 0]} name="Receita" />
            </BarChart>
          )}
        </ResponsiveContainer>
      )}
    </div>
  );
}
