'use client';

import type { ComponentType, ReactNode } from 'react';
import {
  DollarSign,
  ShoppingBag,
  TrendingUp,
  Package,
  AlertTriangle,
  Tag,
} from 'lucide-react';
import { MetricCard } from '@/components/data/MetricCard';

// ── Helpers ──────────────────────────────────────────────────

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

// ── Types ────────────────────────────────────────────────────

export interface KpiStats {
  gross_revenue?: number;
  paid_orders?: number;
  total_orders?: number;
  pending_orders?: number;
  average_ticket?: number;
  canceled_orders?: number;
  total_products?: number;
  low_stock_products?: number;
  active_promotions?: number;
  gross_revenue_trend_pct?: number;
  total_orders_trend_pct?: number;
  average_ticket_trend_pct?: number;
  [key: string]: number | undefined;
}

export interface MetricCardsProps {
  stats: KpiStats | undefined;
}

// ── Component ────────────────────────────────────────────────

export function MetricCards({ stats }: MetricCardsProps) {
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
      status: (stats?.active_promotions ?? 0) > 0 ? ('active' as const) : ('warning' as const),
      trendPct: null,
    },
    {
      label: 'Estoque Baixo',
      rawValue: stats?.low_stock_products ?? 0,
      value: stats?.low_stock_products ?? 0,
      sub: 'precisam reposicao',
      icon: AlertTriangle,
      iconTone: 'danger' as const,
      status: (stats?.low_stock_products ?? 0) > 0 ? ('error' as const) : ('active' as const),
      trendPct: null,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6" data-tour="dashboard-metrics">
      {kpis.map(({ label, value, rawValue, sub, icon, iconTone, status, trendPct }) => (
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
      ))}
    </div>
  );
}
