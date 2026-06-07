'use client';

import { useMemo } from 'react';
import { ShoppingBag } from 'lucide-react';

interface FunnelStage {
  stage: string;
  label: string;
  count: number;
}

interface FunnelChartProps {
  data: FunnelStage[];
}

const STATUS_COLORS: Record<string, string> = {
  pending_payment: '#E08A1E',
  paid: 'var(--ink-300)',
  confirmed: 'var(--accent)',
  picking: 'var(--ink-500)',
  shipped: 'var(--ink-700)',
  delivered: 'var(--green-700)',
  canceled: 'var(--danger)',
};

const STATUS_GRADIENTS: Record<string, [string, string]> = {
  pending_payment: ['#E08A1E', '#F6C45D'],
  paid: ['var(--ink-300)', 'var(--ink-200)'],
  confirmed: ['var(--green-700)', 'var(--accent)'],
  picking: ['var(--ink-600)', 'var(--ink-400)'],
  shipped: ['var(--ink-700)', 'var(--ink-500)'],
  delivered: ['var(--green-700)', 'var(--green-300)'],
  canceled: ['#C0392B', '#E56B61'],
};

/**
 * SVG funnel visualization with fill animation and conversion percentages.
 */
export function FunnelChart({ data }: FunnelChartProps) {
  const total = data.length > 0 ? data[0]?.count ?? 1 : 1;

  const stages = useMemo(() => {
    return data.map((f, i) => ({
      ...f,
      conversionPct:
        i === 0 ? 100 : data[i - 1] ? ((f.count / (data[i - 1].count || 1)) * 100) : 0,
    }));
  }, [data]);

  const barHeight = 40;
  const gap = 8;
  const totalHeight = stages.length * (barHeight + gap);
  const maxWidth = 100;

  return (
    <div className="card-admin p-6">
      <h3 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ink-950">
        <ShoppingBag className="h-4 w-4 text-green-700" strokeWidth={1.6} />{' '}
        Funil de Pedidos
      </h3>

      {stages.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-500">Sem dados</p>
      ) : (
        <div className="space-y-1">
          {stages.map((f, i) => {
            const widthPct = Math.max((f.count / total) * maxWidth, 5);
            const [left, right] = STATUS_GRADIENTS[f.stage] ?? ['var(--ink-300)', 'var(--ink-200)'];

            return (
              <div key={f.stage} className="relative">
                <div className="flex items-center justify-between mb-1 px-1">
                  <div className="flex items-center gap-2">
                    <div
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: STATUS_COLORS[f.stage] ?? 'var(--ink-300)' }}
                    />
                    <span className="text-sm text-ink-500">{f.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-ink-400">
                      {f.conversionPct.toFixed(1)}%
                    </span>
                    <span className="text-sm font-semibold text-ink-950 tabular-nums w-8 text-right">
                      {f.count}
                    </span>
                  </div>
                </div>

                {/* Funnel bar */}
                <div className="h-9 rounded-lg overflow-hidden bg-ink-100 relative">
                  {/* Animated fill bar */}
                  <div
                    className="h-full rounded-lg transition-all duration-700 ease-out animate-[slideIn_0.6s_ease-out]"
                    style={{
                      width: `${widthPct}%`,
                      background: `linear-gradient(90deg, ${left}, ${right})`,
                      opacity: 0.85,
                      animationDelay: `${i * 100}ms`,
                      animationFillMode: 'backwards',
                    }}
                  />
                </div>
              </div>
            );
          })}

          {/* Conversion total */}
          {stages.length >= 2 && (
            <div className="mt-3 pt-3 border-t border-ink-200 flex items-center justify-between text-xs text-ink-400">
              <span>Visitantes &#8594; Pagos</span>
              <span className="font-semibold text-ink-950">
                {data.length > 0 && data[data.length - 1]
                  ? ((data[data.length - 1].count / total) * 100).toFixed(1)
                  : '0.0'}
                %
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
