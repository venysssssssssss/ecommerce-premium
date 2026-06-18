'use client';

import { AlertTriangle, Bell } from 'lucide-react';

// ── Types ────────────────────────────────────────────────────

export interface AlertsData {
  low_stock: number;
  pending_orders: number;
  pending_reviews: number;
}

export interface QuickStatsProps {
  alerts: AlertsData;
  lowStockFallback?: number;
}

// ── Component ────────────────────────────────────────────────

export function QuickStats({ alerts, lowStockFallback = 0 }: QuickStatsProps) {
  const items = [
    {
      label: 'Estoque Baixo',
      count: alerts.low_stock ?? lowStockFallback,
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
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      {items.map(({ label, count, icon: IconComp }) => (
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
  );
}
