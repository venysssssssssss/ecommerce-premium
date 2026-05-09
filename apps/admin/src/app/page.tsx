'use client';

import { useQuery } from '@tanstack/react-query';
import {
  DollarSign,
  ShoppingBag,
  TrendingUp,
  Package,
} from 'lucide-react';
import { api } from '@/lib/api';

export default function AdminDashboard() {
  const { data: statsData } = useQuery<{ data: any }>({
    queryKey: ['admin-dashboard'],
    queryFn: () => api.get('/admin/dashboard'),
    refetchInterval: 30000,
  });

  const stats = statsData?.data?.kpis;

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  const kpis = [
    {
      label: 'Faturamento Bruto',
      value: stats?.gross_revenue != null ? formatCurrency(stats.gross_revenue) : '-',
      sub: `${stats?.paid_orders ?? 0} pedidos pagos`,
      icon: DollarSign,
      color: 'text-success',
      bg: 'bg-success/10',
    },
    {
      label: 'Pedidos Totais',
      value: stats?.total_orders ?? '-',
      sub: `${stats?.pending_orders ?? 0} pendentes`,
      icon: ShoppingBag,
      color: 'text-gold',
      bg: 'bg-gold/10',
    },
    {
      label: 'Ticket Médio',
      value: stats?.average_ticket ? formatCurrency(stats.average_ticket) : '-',
      sub: `${stats?.canceled_orders ?? 0} cancelados`,
      icon: TrendingUp,
      color: 'text-purple-400',
      bg: 'bg-purple-400/10',
    },
    {
      label: 'Produtos',
      value: stats?.total_products ?? '-',
      sub: `${stats?.low_stock_products ?? 0} com estoque baixo`,
      icon: Package,
      color: 'text-blue-400',
      bg: 'bg-blue-400/10',
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-premium-muted text-sm mt-1">
            Visão geral da sua loja
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {kpis.map(({ label, value, sub, icon: Icon, color, bg }) => (
          <div key={label} className="card-admin p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-premium-muted">{label}</span>
              <div className={`p-2 rounded-lg ${bg}`}>
                <Icon className={`h-5 w-5 ${color}`} />
              </div>
            </div>
            <p className="text-2xl font-bold">{value}</p>
            <p className="text-xs text-premium-muted mt-1">{sub}</p>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Novo Produto', href: '/produtos', color: 'hover:border-gold/50' },
          { label: 'Ver Pedidos Pendentes', href: '/pedidos', color: 'hover:border-gold/50' },
          { label: 'Ajustar Estoque', href: '/estoque', color: 'hover:border-gold/50' },
        ].map(({ label, href, color }) => (
          <a
            key={label}
            href={href}
            className={`card-admin p-4 text-sm font-medium text-center text-premium-muted hover:text-gold transition-all ${color}`}
          >
            {label} &rarr;
          </a>
        ))}
      </div>
    </div>
  );
}
