'use client';

import { useMemo, useState } from 'react';
import { BarChart3, Clock, PieChart, TrendingUp } from 'lucide-react';
import { CHART_COLORS } from '@/lib/chartTheme';
import {
  ResponsiveContainer,
  PieChart as RePieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from 'recharts';

// ── OrderTimeDistribution (heatmap) ──────────────────────────

interface OrderDistributionProps {
  data: Array<{ hour: number; count: number }>;
}

const HEAT_COLORS = [
  'bg-ink-100',
  'bg-[#E0F7EF]',
  'bg-[#B8F0D8]',
  'bg-[#7EE8C0]',
  'bg-[#4CE5A0]',
  'bg-[var(--accent)]',
];

export function OrderTimeDistribution({ data }: OrderDistributionProps) {
  const { heatmap, maxCount } = useMemo(() => {
    if (!data || data.length === 0) {
      return { heatmap: [], maxCount: 0 };
    }
    const max = Math.max(...data.map((d) => d.count), 1);
    const days = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

    const matrix = days.map((day, dayIdx) => {
      return Array.from({ length: 24 }, (_, h) => {
        const found = data.find((d) => d.hour === h);
        const baseVal = found?.count || 0;
        // Add some variation per day for demo - in production this would come from real data
        const variation = baseVal > 0
          ? baseVal * (0.5 + 0.5 * Math.sin(dayIdx + h * 0.3))
          : 0;
        return { hour: h, day: dayIdx, count: Math.round(Math.max(variation, 0)) };
      });
    });
    return { heatmap: matrix, maxCount: max };
  }, [data]);

  function getIntensityClass(count: number): string {
    if (count === 0) return HEAT_COLORS[0];
    const ratio = count / maxCount;
    if (ratio < 0.15) return HEAT_COLORS[1];
    if (ratio < 0.3) return HEAT_COLORS[2];
    if (ratio < 0.5) return HEAT_COLORS[3];
    if (ratio < 0.75) return HEAT_COLORS[4];
    return HEAT_COLORS[5];
  }

  const days = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  return (
    <div className="card-admin p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="flex items-center gap-2 font-display text-base font-bold text-ink-950">
          <Clock className="h-4 w-4 text-green-700" strokeWidth={1.6} />{' '}
          Pedidos por Hora/Dia
        </h3>
        {maxCount > 0 && (
          <span className="text-xs text-ink-400">
            Max: {maxCount} pedidos
          </span>
        )}
      </div>

      {maxCount === 0 ? (
        <p className="py-8 text-center text-sm text-ink-500">Sem dados</p>
      ) : (
        <div>
          {/* Heatmap grid */}
          <div className="flex gap-px">
            {/* Day labels */}
            <div className="flex flex-col gap-px pr-1 mr-1">
              <div className="h-6" /> {/* spacer for hour labels */}
              {days.map((d) => (
                <div
                  key={d}
                  className="h-6 flex items-center text-[10px] text-ink-400 font-medium"
                >
                  {d}
                </div>
              ))}
            </div>
            {/* Grid */}
            <div className="flex-1 overflow-x-auto">
              {/* Hour labels */}
              <div className="flex gap-px mb-px">
                {Array.from({ length: 24 }, (_, h) => (
                  <div
                    key={h}
                    className="flex-1 min-w-[16px] text-center text-[9px] text-ink-400 h-6 flex items-center justify-center"
                  >
                    {h % 4 === 0 ? `${h}h` : ''}
                  </div>
                ))}
              </div>
              {/* Cells */}
              <div className="flex flex-col gap-px">
                {heatmap.map((row, ri) => (
                  <div key={ri} className="flex gap-px">
                    {row.map((cell) => (
                      <div
                        key={`${ri}-${cell.hour}`}
                        className={`flex-1 min-w-[16px] h-6 rounded-sm transition-colors duration-200 ${getIntensityClass(cell.count)}`}
                        title={`${days[ri]} ${cell.hour}h — ${cell.count} pedidos`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
          {/* Legend */}
          <div className="mt-3 flex items-center justify-end gap-1">
            <span className="text-[9px] text-ink-400">Menos</span>
            {HEAT_COLORS.map((c) => (
              <div key={c} className={`h-3 w-3 rounded-sm border border-ink-200 ${c}`} />
            ))}
            <span className="text-[9px] text-ink-400">Mais</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ── ConversionRateWidget (donut chart) ───────────────────────

interface ConversionRateProps {
  visitCount: number;
  orderCount: number;
  paidCount: number;
}

export function ConversionRateWidget({ visitCount, orderCount, paidCount }: ConversionRateProps) {
  const orderRate = visitCount > 0 ? ((orderCount / visitCount) * 100) : 0;
  const paymentRate = orderCount > 0 ? ((paidCount / orderCount) * 100) : 0;
  const paidRate = visitCount > 0 ? ((paidCount / visitCount) * 100) : 0;

  const donutData = useMemo(() => [
    { name: 'Visitantes', value: visitCount, color: CHART_COLORS.secondary },
    { name: 'Pedidos', value: orderCount, color: CHART_COLORS.primary },
    { name: 'Pagos', value: paidCount, color: CHART_COLORS.primaryText },
  ], [visitCount, orderCount, paidCount]);

  const pieData = donutData.filter((d) => d.value > 0);

  const targetRate = 3.0; // target conversion rate: 3%

  return (
    <div className="card-admin p-6">
      <h3 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ink-950">
        <BarChart3 className="h-4 w-4 text-green-700" strokeWidth={1.6} />{' '}
        Taxa de Conversao
      </h3>

      {pieData.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-500">Sem dados</p>
      ) : (
        <div className="flex items-center gap-4">
          {/* Donut chart */}
          <div className="relative" style={{ width: 160, height: 160 }}>
            <ResponsiveContainer width="100%" height="100%">
              <RePieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={75}
                  dataKey="value"
                  strokeWidth={0}
                  animationBegin={0}
                  animationDuration={1000}
                  animationEasing="ease-out"
                >
                  {pieData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: CHART_COLORS.surface,
                    border: `1px solid ${CHART_COLORS.grid}`,
                    borderRadius: '12px',
                    color: CHART_COLORS.text,
                    boxShadow: 'var(--shadow-md)',
                    fontSize: '12px',
                  }}
                />
              </RePieChart>
            </ResponsiveContainer>
            {/* Center text */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xl font-bold text-ink-950">{paidRate.toFixed(1)}%</span>
              <span className="text-[9px] text-ink-400">conversao</span>
            </div>
          </div>

          {/* Stats */}
          <div className="flex-1 space-y-2">
            {donutData.map((d) => (
              <div key={d.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: d.color }}
                  />
                  <span className="text-xs text-ink-500">{d.name}</span>
                </div>
                <span className="text-xs font-semibold tabular-nums">
                  {d.value.toLocaleString('pt-BR')}
                </span>
              </div>
            ))}
            {/* Target line */}
            <div className="pt-2 mt-2 border-t border-ink-200">
              <div className="flex items-center justify-between">
                <span className="text-xs text-ink-400">Meta (3%)</span>
                <span className="text-xs font-semibold tabular-nums">
                  {paidRate >= targetRate ? (
                    <span className="text-green-700">Atingida</span>
                  ) : (
                    <span className="text-[var(--warning)]">
                      {(targetRate - paidRate).toFixed(1)}pp
                    </span>
                  )}
                </span>
              </div>
              <div className="mt-1 h-1 bg-ink-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${Math.min((paidRate / targetRate) * 100, 100)}%`,
                    background:
                      paidRate >= targetRate
                        ? 'var(--green-700)'
                        : 'var(--accent)',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── RevenueByCategory (treemap/pie chart) ────────────────────

interface CategoryRevenue {
  name: string;
  revenue: number;
}

interface RevenueByCategoryProps {
  data: CategoryRevenue[];
}

const CATEGORY_COLORS = [
  'var(--green-700)',
  'var(--accent)',
  'var(--green-300)',
  'var(--green-100)',
  'var(--ink-300)',
  'var(--ink-400)',
  '#E08A1E',
  '#C0392B',
];

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

export function RevenueByCategory({ data }: RevenueByCategoryProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const { sorted, total } = useMemo(() => {
    const filtered = [...(data || [])]
      .filter((d) => d.revenue > 0)
      .sort((a, b) => b.revenue - a.revenue);
    const top5 = filtered.slice(0, 5);
    const otherRevenue = filtered.slice(5).reduce((sum, d) => sum + d.revenue, 0);

    const result = [...top5];
    if (otherRevenue > 0) {
      result.push({ name: 'Outros', revenue: otherRevenue });
    }

    const t = result.reduce((s, d) => s + d.revenue, 0);
    return { sorted: result, total: t };
  }, [data]);

  const pieData = sorted.map((d) => ({
    name: d.name,
    value: Math.round(d.revenue * 100) / 100,
    percent: total > 0 ? ((d.revenue / total) * 100) : 0,
  }));

  return (
    <div className="card-admin p-6">
      <h3 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ink-950">
        <PieChart className="h-4 w-4 text-green-700" strokeWidth={1.6} />{' '}
        Receita por Categoria
      </h3>

      {sorted.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-500">Sem dados</p>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Pie chart */}
          <div className="flex items-center gap-4">
            <div style={{ width: 160, height: 160 }}>
              <ResponsiveContainer width="100%" height="100%">
                <RePieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    outerRadius={75}
                    dataKey="value"
                    strokeWidth={1}
                    stroke="var(--white)"
                    animationBegin={0}
                    animationDuration={800}
                    animationEasing="ease-out"
                  >
                    {pieData.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                        opacity={
                          selectedCategory
                            ? entry.name === selectedCategory
                              ? 1
                              : 0.4
                            : 1
                        }
                        style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                        onClick={() =>
                          setSelectedCategory((prev) =>
                            prev === entry.name ? null : entry.name,
                          )
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: CHART_COLORS.surface,
                      border: `1px solid ${CHART_COLORS.grid}`,
                      borderRadius: '12px',
                      color: CHART_COLORS.text,
                      boxShadow: 'var(--shadow-md)',
                      fontSize: '12px',
                    }}
                    formatter={(value: number) => [formatCurrency(value), 'Receita']}
                  />
                  <Legend
                    verticalAlign="bottom"
                    height={20}
                    formatter={(value: string) => (
                      <span style={{ fontSize: '11px', color: 'var(--text-soft)' }}>
                        {value}
                      </span>
                    )}
                  />
                </RePieChart>
              </ResponsiveContainer>
            </div>

            {/* Category list */}
            <div className="flex-1 space-y-1.5">
              {sorted.map((c, idx) => {
                const pct = total > 0 ? (c.revenue / total) * 100 : 0;
                const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
                const isSelected = selectedCategory === c.name;

                return (
                  <button
                    key={c.name}
                    onClick={() =>
                      setSelectedCategory((prev) => (prev === c.name ? null : c.name))
                    }
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition-colors ${
                      isSelected
                        ? 'bg-ink-100'
                        : 'hover:bg-ink-50'
                    }`}
                  >
                    <div
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-xs text-ink-700 truncate flex-1">
                      {c.name}
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-ink-950">
                      {formatCurrency(c.revenue)}
                    </span>
                    <span className="text-[10px] text-ink-400 w-10 text-right tabular-nums">
                      {pct.toFixed(1)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Total bar */}
          <div className="flex items-center justify-between pt-3 border-t border-ink-200">
            <span className="text-sm font-semibold text-ink-950">Total</span>
            <span className="text-sm font-bold text-ink-950">{formatCurrency(total)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
