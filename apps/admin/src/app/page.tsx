'use client';

import { Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  DollarSign,
  ShoppingBag,
  TrendingUp,
  Package,
  AlertTriangle,
  Tag,
  ArrowUpRight,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Skeleton, ErrorState } from '@thuram/ui';

function DashboardContent() {
  const { data, isLoading, error, refetch } = useQuery<{ data: any }>({
    queryKey: ['admin-dashboard'],
    queryFn: () => api.get('/admin/dashboard'),
    refetchInterval: 30_000,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  if (error) {
    return (
      <ErrorState
        title="Erro ao carregar dashboard"
        message={(error as Error).message || 'Falha na conexao com o servidor'}
        onRetry={() => refetch()}
      />
    );
  }

  const stats = data?.data?.kpis;
  const revenueByDay = data?.data?.revenue_by_day || [];
  const funnel = data?.data?.funnel || [];
  const recentOrders = data?.data?.recent_orders || [];

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  const kpis = [
    { label: 'Faturamento Bruto', value: stats?.gross_revenue != null ? formatCurrency(stats.gross_revenue) : '\u2014', sub: `${stats?.paid_orders ?? 0} pedidos pagos`, icon: DollarSign, color: 'text-green-400', bg: 'bg-green-500/10', dot: 'status-active', trend: stats?.gross_revenue > 0 ? 'up' : null },
    { label: 'Pedidos Totais', value: stats?.total_orders ?? '\u2014', sub: `${stats?.pending_orders ?? 0} pendentes`, icon: ShoppingBag, color: 'text-gold', bg: 'bg-gold/10', dot: 'status-active', trend: null },
    { label: 'Ticket Medio', value: stats?.average_ticket ? formatCurrency(stats.average_ticket) : '\u2014', sub: `${stats?.canceled_orders ?? 0} cancelados`, icon: TrendingUp, color: 'text-purple-400', bg: 'bg-purple-500/10', dot: stats?.average_ticket > 0 ? 'status-active' : 'status-warning', trend: null },
    { label: 'Produtos', value: stats?.total_products ?? '\u2014', sub: `${stats?.low_stock_products ?? 0} com estoque baixo`, icon: Package, color: 'text-blue-400', bg: 'bg-blue-500/10', dot: 'status-active', trend: null },
    { label: 'Promocoes Ativas', value: stats?.active_promotions ?? '\u2014', sub: 'ativas no momento', icon: Tag, color: 'text-orange-400', bg: 'bg-orange-500/10', dot: (stats?.active_promotions ?? 0) > 0 ? 'status-active' : 'status-warning', trend: null },
    { label: 'Estoque Baixo', value: stats?.low_stock_products ?? '\u2014', sub: 'precisam reposicao', icon: AlertTriangle, color: 'text-red-400', bg: 'bg-red-500/10', dot: (stats?.low_stock_products ?? 0) > 0 ? 'status-error' : 'status-active', trend: (stats?.low_stock_products ?? 0) > 0 ? 'down' : 'up' },
  ];

  if (isLoading) {
    return (
      <div>
        <div className="skeleton h-8 w-48 mb-2" />
        <div className="skeleton h-4 w-64 mb-8" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card-admin p-5">
              <div className="skeleton h-4 w-24 mb-3" />
              <div className="skeleton h-8 w-32 mb-1" />
              <div className="skeleton h-3 w-20" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const maxRevenue = Math.max(...revenueByDay.map((d: any) => d.revenue), 1);

  const statusColors: Record<string, string> = {
    pending_payment: 'bg-yellow-500',
    paid: 'bg-blue-500',
    confirmed: 'bg-green-500',
    picking: 'bg-purple-500',
    shipped: 'bg-indigo-500',
    delivered: 'bg-emerald-500',
    canceled: 'bg-red-500',
  };

  const funnelGradients: Record<string, string> = {
    pending_payment: 'linear-gradient(90deg, #ca8a04, #eab308)',
    paid: 'linear-gradient(90deg, #3b82f6, #60a5fa)',
    confirmed: 'linear-gradient(90deg, #16a34a, #22c55e)',
    picking: 'linear-gradient(90deg, #7c3aed, #a855f7)',
    shipped: 'linear-gradient(90deg, #6366f1, #818cf8)',
    delivered: 'linear-gradient(90deg, #059669, #10b981)',
    canceled: 'linear-gradient(90deg, #dc2626, #ef4444)',
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-[#A0A0A0] text-sm mt-1">Visao geral do negocio</p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {kpis.map(({ label, value, sub, icon: Icon, color, bg, dot, trend }) => (
          <div key={label} className="card-admin p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-[#A0A0A0]">{label}</span>
              <div className={`p-2 rounded-xl ${bg}`}>
                <Icon className={`h-5 w-5 ${color}`} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-bold">{value}</p>
              {dot && <span className={`status-dot ${dot}`} />}
              {trend === 'up' && <span className="text-green-400 text-xs">{'\u25B2'}</span>}
              {trend === 'down' && <span className="text-red-400 text-xs">{'\u25BC'}</span>}
            </div>
            <p className="text-xs text-[#A0A0A0] mt-1">{sub}</p>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Revenue Chart */}
        <div className="card-admin p-6">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-gold" /> Receita (30 dias)
          </h3>
          {revenueByDay.length === 0 ? (
            <p className="text-[#A0A0A0] text-sm text-center py-8">Sem dados</p>
          ) : (
            <div className="flex items-end gap-1 h-32">
              {revenueByDay.map((d: any) => (
                <div key={d.date} className="flex-1 group relative" title={`${d.date.slice(0, 10)}: ${formatCurrency(d.revenue)}`}>
                  <div
                    className="w-full rounded-t transition-all duration-200"
                    style={{
                      height: `${(d.revenue / maxRevenue) * 100}%`,
                      minHeight: d.revenue > 0 ? '4px' : '0',
                      background: d.revenue > 0
                        ? 'linear-gradient(to top, #A8892E, #C9A84C, #D4B96A)'
                        : 'transparent',
                      opacity: 0.85,
                    }}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Order Funnel */}
        <div className="card-admin p-6">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-gold" /> Funil de Pedidos (30 dias)
          </h3>
          {funnel.length === 0 ? (
            <p className="text-[#A0A0A0] text-sm text-center py-8">Sem dados</p>
          ) : (
            <div className="space-y-3">
              {funnel.map((f: any) => {
                const maxCount = Math.max(...funnel.map((x: any) => x.count), 1);
                return (
                  <div key={f.stage} className="flex items-center gap-3">
                    <div className={`w-2.5 h-2.5 rounded-full ${statusColors[f.stage] || 'bg-gray-500'}`} />
                    <span className="text-sm text-[#A0A0A0] w-28">{f.label}</span>
                    <div className="flex-1 h-6 bg-surface rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${(f.count / maxCount) * 100}%`,
                          background: funnelGradients[f.stage] || '#6b7280',
                          opacity: 0.8,
                        }}
                      />
                    </div>
                    <span className="text-sm font-semibold w-8 text-right">{f.count}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders */}
      <div className="card-admin p-6">
        <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
          <ArrowUpRight className="h-4 w-4 text-gold" /> Pedidos Recentes
        </h3>
        {recentOrders.length === 0 ? (
          <p className="text-[#A0A0A0] text-sm text-center py-8">Nenhum pedido</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="px-4 py-2 text-xs text-[#A0A0A0]">Pedido</th>
                  <th className="px-4 py-2 text-xs text-[#A0A0A0]">Cliente</th>
                  <th className="px-4 py-2 text-xs text-[#A0A0A0]">Status</th>
                  <th className="px-4 py-2 text-xs text-[#A0A0A0]">Total</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o: any) => (
                  <tr key={o.id} className="border-b border-border/50 hover:bg-surface/50 text-sm">
                    <td className="px-4 py-3 font-mono text-gold">{o.order_number}</td>
                    <td className="px-4 py-3">{o.customer_name}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                        o.status === 'delivered' ? 'bg-green-500/10 text-green-400' :
                        o.status === 'canceled' ? 'bg-red-500/10 text-red-400' :
                        'bg-blue-500/10 text-blue-400'
                      }`}>{o.status}</span>
                    </td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(o.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  return (
    <Suspense
      fallback={
        <div>
          <div className="skeleton h-8 w-48 mb-2" />
          <div className="skeleton h-4 w-64 mb-8" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="card-admin p-5">
                <div className="skeleton h-4 w-24 mb-3" />
                <div className="skeleton h-8 w-32" />
              </div>
            ))}
          </div>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
