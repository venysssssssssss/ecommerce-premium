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

export function FunnelChart({ data }: FunnelChartProps) {
  const total = data.length > 0 ? data[0]?.count ?? 1 : 1;

  const stages = useMemo(() => {
    return data.map((f, i) => ({
      ...f,
      pct: (f.count / total) * 100,
      conversionPct:
        i === 0 ? 100 : data[i - 1] ? ((f.count / (data[i - 1].count || 1)) * 100) : 0,
    }));
  }, [data]);

  const height = stages.length * 56;
  const maxWidth = 280;

  return (
    <div className="card-admin p-6">
      <h3 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ink-950">
        <ShoppingBag className="h-4 w-4 text-green-700" strokeWidth={1.6} />
        Funil de Pedidos
      </h3>

      {stages.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-500">Sem dados</p>
      ) : (
        <div className="flex flex-col items-center">
          <svg
            width="100%"
            viewBox={`0 0 ${maxWidth} ${height}`}
            className="max-w-[320px]"
          >
            <defs>
              <linearGradient id="funnelGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.9" />
                <stop offset="100%" stopColor="var(--green-700)" stopOpacity="0.6" />
              </linearGradient>
            </defs>

            {stages.map((f, i) => {
              const y = i * 56;
              const w = maxWidth * (f.pct / 100);
              const x = (maxWidth - w) / 2;

              return (
                <g key={f.stage}>
                  <path
                    d={(() => {
                      const nextPct = i < stages.length - 1 ? stages[i + 1].pct / 100 : f.pct / 100;
                      const nw = maxWidth * nextPct;
                      const nx = (maxWidth - nw) / 2;
                      const gap = 2;
                      return [
                        `M${x},${y}`,
                        `L${x + w},${y}`,
                        `L${nx + nw},${y + 52 - gap}`,
                        `L${nx},${y + 52 - gap}`,
                        'Z',
                      ].join(' ');
                    })()}
                    fill={i === 0 ? 'var(--accent)' : 'color-mix(in srgb, var(--accent) 60%, var(--surface))'}
                    opacity={1 - i * 0.08}
                    className="transition-all duration-500"
                  />

                  <text
                    x={maxWidth / 2}
                    y={y + 24}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="var(--ink-950)"
                    className="text-xs font-bold"
                  >
                    {f.label}
                  </text>

                  <text
                    x={maxWidth / 2}
                    y={y + 40}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="var(--ink-600)"
                    className="text-[10px]"
                  >
                    {f.count.toLocaleString()} ({f.conversionPct.toFixed(1)}%)
                  </text>
                </g>
              );
            })}
          </svg>

          {stages.length >= 2 && (
            <div className="mt-3 pt-3 border-t border-ink-200 w-full flex items-center justify-between text-xs text-ink-500">
              <span>Conversao total</span>
              <span className="font-semibold text-ink-950 tabular-nums">
                {((data[data.length - 1].count / total) * 100).toFixed(1)}%
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
