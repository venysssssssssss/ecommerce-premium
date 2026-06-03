'use client';

import { BarChart3, Clock } from 'lucide-react';
import { CHART_COLORS } from '@/lib/chartTheme';

interface OrderDistributionProps {
  data: Array<{ hour: number; count: number }>;
}

const HEAT_CLASSES = [
  'bg-ink-100',
  'bg-green-50',
  'bg-green-100',
  'bg-green-200',
  'bg-green-300',
  'bg-accent',
];

export function OrderTimeDistribution({ data }: OrderDistributionProps) {
  if (!data || data.length === 0) {
    return (
      <div className="card-admin p-6">
        <h3 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ink-950">
          <Clock className="h-4 w-4 text-green-700" strokeWidth={1.6} /> Distribuição de Pedidos por Hora
        </h3>
        <p className="py-8 text-center text-sm text-ink-500">Sem dados suficientes</p>
      </div>
    );
  }

  const maxCount = Math.max(...data.map((d) => d.count), 1);

  const hours = Array.from({ length: 24 }, (_, i) => {
    const found = data.find((d) => d.hour === i);
    return { hour: i, count: found?.count || 0 };
  });

  function getIntensity(count: number): string {
    if (count === 0) return HEAT_CLASSES[0];
    const ratio = count / maxCount;
    if (ratio < 0.2) return HEAT_CLASSES[1];
    if (ratio < 0.4) return HEAT_CLASSES[2];
    if (ratio < 0.6) return HEAT_CLASSES[3];
    if (ratio < 0.8) return HEAT_CLASSES[4];
    return HEAT_CLASSES[5];
  }

  return (
    <div className="card-admin p-6">
      <h3 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ink-950">
        <Clock className="h-4 w-4 text-green-700" strokeWidth={1.6} /> Distribuição de Pedidos por Hora
      </h3>
      <div className="flex items-end gap-1" style={{ height: 120 }}>
        {hours.map((h) => {
          const height = maxCount > 0 ? (h.count / maxCount) * 100 : 0;
          return (
            <div
              key={h.hour}
              className="flex flex-1 flex-col items-center gap-1"
              title={`${h.hour}:00 — ${h.count} pedidos`}
            >
              <div
                className={`w-full rounded-sm transition-all duration-300 ${getIntensity(h.count)}`}
                style={{ height: `${Math.max(height, 4)}%`, minHeight: '3px' }}
              />
              {h.hour % 3 === 0 && (
                <span className="text-[9px] text-ink-400">{h.hour}h</span>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between text-[10px] text-ink-400">
        <span>Madrugada</span>
        <span>Manhã</span>
        <span>Tarde</span>
        <span>Noite</span>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1">
        <span className="text-[9px] text-ink-400">Menos</span>
        {HEAT_CLASSES.map((c) => (
          <div key={c} className={`h-3 w-3 rounded-sm border border-ink-200 ${c}`} />
        ))}
        <span className="text-[9px] text-ink-400">Mais</span>
      </div>
    </div>
  );
}

interface ConversionRateProps {
  visitCount: number;
  orderCount: number;
  paidCount: number;
}

export function ConversionRateWidget({ visitCount, orderCount, paidCount }: ConversionRateProps) {
  const orderRate = visitCount > 0 ? (orderCount / visitCount) * 100 : 0;
  const paymentRate = orderCount > 0 ? (paidCount / orderCount) * 100 : 0;

  const stages = [
    { label: 'Visitantes', value: visitCount, color: CHART_COLORS.secondary },
    { label: 'Pedidos', value: orderCount, rate: orderRate, color: CHART_COLORS.primary },
    { label: 'Pagos', value: paidCount, rate: paymentRate, color: CHART_COLORS.primaryText },
  ];

  return (
    <div className="card-admin p-6">
      <h3 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ink-950">
        <BarChart3 className="h-4 w-4 text-green-700" strokeWidth={1.6} /> Taxa de Conversão
      </h3>
      <div className="flex items-end justify-between gap-2" style={{ height: 140 }}>
        {stages.map((stage) => {
          const maxVal = Math.max(visitCount, 1);
          const height = (stage.value / maxVal) * 100;
          return (
            <div key={stage.label} className="flex flex-1 flex-col items-center gap-2">
              <span className="font-display text-lg font-bold" style={{ color: stage.color }}>
                {stage.value.toLocaleString('pt-BR')}
              </span>
              <div className="w-full overflow-hidden rounded-lg bg-ink-100" style={{ height: 80 }}>
                <div
                  className="w-full rounded-lg transition-all duration-500"
                  style={{
                    height: `${Math.max(height, 5)}%`,
                    background: stage.color,
                    opacity: 0.72,
                    marginTop: `${100 - Math.max(height, 5)}%`,
                  }}
                />
              </div>
              <span className="text-xs text-ink-500">{stage.label}</span>
              {stage.rate !== undefined && (
                <span className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                  stage.rate >= 3 ? 'bg-green-50 text-green-700' : 'bg-[#FFF4E5] text-[#A66A00]'
                }`}>
                  {stage.rate.toFixed(1)}%
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-center gap-8 text-xs text-ink-400">
        <span>→ {orderRate.toFixed(1)}% converte</span>
        <span>→ {paymentRate.toFixed(1)}% paga</span>
      </div>
    </div>
  );
}
