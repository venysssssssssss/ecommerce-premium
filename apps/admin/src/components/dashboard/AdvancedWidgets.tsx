'use client';

import { BarChart3, Clock } from 'lucide-react';

interface OrderDistributionProps {
  data: Array<{ hour: number; count: number }>;
}

export function OrderTimeDistribution({ data }: OrderDistributionProps) {
  if (!data || data.length === 0) {
    return (
      <div className="card-admin p-6">
        <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
          <Clock className="h-4 w-4 text-gold" /> Distribuição de Pedidos por Hora
        </h3>
        <p className="text-[#A0A0A0] text-sm text-center py-8">Sem dados suficientes</p>
      </div>
    );
  }

  const maxCount = Math.max(...data.map((d) => d.count), 1);

  // Generate full 24-hour array, filling missing hours with 0
  const hours = Array.from({ length: 24 }, (_, i) => {
    const found = data.find((d) => d.hour === i);
    return { hour: i, count: found?.count || 0 };
  });

  function getIntensity(count: number): string {
    if (count === 0) return 'bg-[#1A1A1A]';
    const ratio = count / maxCount;
    if (ratio < 0.2) return 'bg-[#2E2E1A]';
    if (ratio < 0.4) return 'bg-[#4A3E1A]';
    if (ratio < 0.6) return 'bg-[#6B5A1A]';
    if (ratio < 0.8) return 'bg-[#8C731A]';
    return 'bg-[#C9A84C]';
  }

  return (
    <div className="card-admin p-6">
      <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
        <Clock className="h-4 w-4 text-gold" /> Distribuição de Pedidos por Hora
      </h3>
      <div className="flex gap-1 items-end" style={{ height: 120 }}>
        {hours.map((h) => {
          const height = maxCount > 0 ? (h.count / maxCount) * 100 : 0;
          return (
            <div
              key={h.hour}
              className="flex-1 flex flex-col items-center gap-1"
              title={`${h.hour}:00 — ${h.count} pedidos`}
            >
              <div
                className={`w-full rounded-sm transition-all duration-300 ${getIntensity(h.count)}`}
                style={{ height: `${Math.max(height, 4)}%`, minHeight: '3px' }}
              />
              {h.hour % 3 === 0 && (
                <span className="text-[9px] text-[#707070]">{h.hour}h</span>
              )}
            </div>
          );
        })}
      </div>
      {/* Legend */}
      <div className="flex items-center justify-between mt-3 text-[10px] text-[#707070]">
        <span>Madrugada</span>
        <span>Manhã</span>
        <span>Tarde</span>
        <span>Noite</span>
      </div>
      {/* Intensity scale */}
      <div className="flex items-center gap-1 mt-2 justify-end">
        <span className="text-[9px] text-[#707070]">Menos</span>
        {['bg-[#1A1A1A]', 'bg-[#2E2E1A]', 'bg-[#4A3E1A]', 'bg-[#6B5A1A]', 'bg-[#8C731A]', 'bg-[#C9A84C]'].map((c) => (
          <div key={c} className={`w-3 h-3 rounded-sm ${c} border border-[#2E2E2E]`} />
        ))}
        <span className="text-[9px] text-[#707070]">Mais</span>
      </div>
    </div>
  );
}

// ── Conversion Rate Widget ─────────────────────────────────
interface ConversionRateProps {
  visitCount: number;
  orderCount: number;
  paidCount: number;
}

export function ConversionRateWidget({ visitCount, orderCount, paidCount }: ConversionRateProps) {
  const orderRate = visitCount > 0 ? (orderCount / visitCount) * 100 : 0;
  const paymentRate = orderCount > 0 ? (paidCount / orderCount) * 100 : 0;

  const stages = [
    { label: 'Visitantes', value: visitCount, color: '#6366f1' },
    { label: 'Pedidos', value: orderCount, rate: orderRate, color: '#C9A84C' },
    { label: 'Pagos', value: paidCount, rate: paymentRate, color: '#22c55e' },
  ];

  return (
    <div className="card-admin p-6">
      <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
        <BarChart3 className="h-4 w-4 text-gold" /> Taxa de Conversão
      </h3>
      <div className="flex items-end justify-between gap-2" style={{ height: 140 }}>
        {stages.map((stage, i) => {
          const maxVal = Math.max(visitCount, 1);
          const height = (stage.value / maxVal) * 100;
          return (
            <div key={stage.label} className="flex-1 flex flex-col items-center gap-2">
              <span className="text-lg font-bold" style={{ color: stage.color }}>
                {stage.value.toLocaleString('pt-BR')}
              </span>
              <div className="w-full bg-[#1A1A1A] rounded-lg overflow-hidden" style={{ height: 80 }}>
                <div
                  className="w-full rounded-lg transition-all duration-500"
                  style={{
                    height: `${Math.max(height, 5)}%`,
                    background: stage.color,
                    opacity: 0.7,
                    marginTop: `${100 - Math.max(height, 5)}%`,
                  }}
                />
              </div>
              <span className="text-xs text-[#A0A0A0]">{stage.label}</span>
              {stage.rate !== undefined && (
                <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-full ${
                  stage.rate >= 3 ? 'bg-green-500/10 text-green-400' : 'bg-yellow-500/10 text-yellow-400'
                }`}>
                  {stage.rate.toFixed(1)}%
                </span>
              )}
            </div>
          );
        })}
      </div>
      {/* Arrows between stages */}
      <div className="flex items-center justify-center gap-8 mt-3 text-xs text-[#707070]">
        <span>→ {orderRate.toFixed(1)}% converte</span>
        <span>→ {paymentRate.toFixed(1)}% paga</span>
      </div>
    </div>
  );
}
