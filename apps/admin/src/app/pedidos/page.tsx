'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  ShoppingBag,
  Eye,
  ArrowRight,
} from 'lucide-react';
import { api } from '@/lib/api';
import { OrderStatus } from '@thuram/types';
import type { ListResponse, AdminOrderListItem } from '@thuram/types';

const statusFilterLabels = [
  { value: '', label: 'Todos' },
  { value: OrderStatus.PENDING_PAYMENT, label: 'Aguardando Pagamento' },
  { value: OrderStatus.PAID, label: 'Pagos' },
  { value: OrderStatus.CONFIRMED, label: 'Confirmados' },
  { value: OrderStatus.PICKING, label: 'Separando' },
  { value: OrderStatus.SHIPPED, label: 'Enviados' },
  { value: OrderStatus.DELIVERED, label: 'Entregues' },
  { value: OrderStatus.CANCELED, label: 'Cancelados' },
];

const statusBadge: Record<string, string> = {
  [OrderStatus.PENDING_PAYMENT]: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  [OrderStatus.PAID]: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  [OrderStatus.CONFIRMED]: 'bg-green-500/10 text-green-400 border-green-500/20',
  [OrderStatus.PICKING]: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  [OrderStatus.SHIPPED]: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
  [OrderStatus.DELIVERED]: 'bg-green-500/10 text-green-400 border-green-500/20',
  [OrderStatus.CANCELED]: 'bg-red-500/10 text-red-400 border-red-500/20',
};

const statusLabel: Record<string, string> = {
  [OrderStatus.PENDING_PAYMENT]: 'Ag. Pagamento',
  [OrderStatus.PAID]: 'Pago',
  [OrderStatus.CONFIRMED]: 'Confirmado',
  [OrderStatus.PICKING]: 'Separando',
  [OrderStatus.SHIPPED]: 'Enviado',
  [OrderStatus.DELIVERED]: 'Entregue',
  [OrderStatus.CANCELED]: 'Cancelado',
};

export default function AdminOrdersPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading } = useQuery<ListResponse<AdminOrderListItem>>({
    queryKey: ['admin-orders', search, statusFilter],
    queryFn: () =>
      api.get('/admin/orders', {
        per_page: 50,
        search: search || undefined,
        status: statusFilter || undefined,
      } as any),
    refetchInterval: 15000,
  });

  const orders = data?.data || [];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Pedidos</h1>
          <p className="text-premium-muted text-sm">
            {data?.meta?.total ?? 0} pedidos
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
          <input
            placeholder="Buscar por nº, cliente, e-mail..."
            className="input-admin pl-10 w-full"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {statusFilterLabels.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setStatusFilter(value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                statusFilter === value
                  ? 'bg-gold text-surface-black'
                  : 'bg-surface text-premium-muted hover:text-premium-text border border-border'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table */}
      <div className="card-admin overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Pedido</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Cliente</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Status</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Total</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Data</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Ações</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-border animate-pulse">
                    {Array.from({ length: 6 }).map((_, j) => (
                      <td key={j} className="px-4 py-4">
                        <div className="h-4 bg-surface rounded w-16" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-premium-muted">
                    <ShoppingBag className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    Nenhum pedido encontrado
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b border-border hover:bg-surface/50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <span className="font-mono font-medium text-gold">
                        {order.order_number}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-premium-text">
                          {order.customer_name}
                        </p>
                        <p className="text-xs text-premium-muted">{order.customer_phone}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium border ${
                        statusBadge[order.status] || 'bg-gray-500/10 text-gray-400 border-gray-500/20'
                      }`}>
                        {statusLabel[order.status] || order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm font-medium">
                        R$ {order.total.toFixed(2)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-premium-muted">
                        {new Date(order.created_at).toLocaleDateString('pt-BR')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <a
                        href={`/pedidos/${order.id}`}
                        className="inline-flex items-center gap-1 text-sm text-gold hover:underline"
                      >
                        <Eye className="h-3 w-3" />
                        Ver
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
