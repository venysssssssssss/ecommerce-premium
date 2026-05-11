'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, ShoppingBag, ArrowRight, GripVertical } from 'lucide-react';
import { api } from '@/lib/api';

const statusLabels: Record<string, string> = {
  pending_payment: 'Ag. Pagamento',
  paid: 'Pago',
  confirmed: 'Confirmado',
  picking: 'Separando',
  shipped: 'Enviado',
  out_for_delivery: 'Em Rota',
  delivered: 'Entregue',
  canceled: 'Cancelado',
};

const statusColors: Record<string, string> = {
  pending_payment: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  paid: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  confirmed: 'bg-green-500/10 text-green-400 border-green-500/20',
  picking: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  shipped: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
  out_for_delivery: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  delivered: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  canceled: 'bg-red-500/10 text-red-400 border-red-500/20',
};

const kanbanColumns = [
  { key: 'pending_payment', label: 'Ag. Pagamento', icon: '⏳' },
  { key: 'paid', label: 'Pago', icon: '💰' },
  { key: 'confirmed', label: 'Confirmado', icon: '✅' },
  { key: 'picking', label: 'Separando', icon: '📦' },
  { key: 'shipped', label: 'Enviado', icon: '🚚' },
  { key: 'delivered', label: 'Entregue', icon: '🏠' },
  { key: 'canceled', label: 'Cancelado', icon: '❌' },
];

const nextStatus: Record<string, string[]> = {
  pending_payment: ['paid', 'canceled'],
  paid: ['confirmed', 'canceled'],
  confirmed: ['picking', 'canceled'],
  picking: ['shipped', 'canceled'],
  shipped: ['out_for_delivery', 'delivered'],
  out_for_delivery: ['delivered'],
};

const statusFilterLabels = Object.entries(statusLabels).map(([value, label]) => ({ value, label }));

interface OrderItem {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  status: string;
  total: number;
  items_count: number;
  created_at: string;
  items: any[];
}

export default function AdminOrdersPage() {
  const qc = useQueryClient();
  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('kanban');
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-orders', search],
    queryFn: () => api.get<{ data: OrderItem[]; meta: any }>('/admin/orders', {
      per_page: 100,
      search: search || undefined,
    }),
  });

  const orders = data?.data || [];

  const statusMutation = useMutation({
    mutationFn: ({ id, status, note }: { id: string; status: string; note: string }) =>
      api.patch(`/admin/orders/${id}/status`, { status, note }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-orders'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      setSelectedOrder(null);
    },
  });

  const formatCurrency = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  // Group orders by status for kanban
  const ordersByStatus: Record<string, OrderItem[]> = {};
  kanbanColumns.forEach(col => ordersByStatus[col.key] = []);
  orders.forEach(o => {
    if (ordersByStatus[o.status]) ordersByStatus[o.status].push(o);
  });

  function getNextStatuses(status: string): string[] {
    return nextStatus[status] || [];
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Pedidos</h1>
          <p className="text-premium-muted text-sm">{orders.length} pedidos</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setViewMode('kanban')}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'kanban' ? 'bg-gold/10 text-gold border border-gold/30' : 'bg-surface text-premium-muted border border-border'}`}
          >
            Kanban
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'list' ? 'bg-gold/10 text-gold border border-gold/30' : 'bg-surface text-premium-muted border border-border'}`}
          >
            Lista
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-xs mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
        <input placeholder="Buscar por cliente, email, pedido..." className="input-admin pl-10 w-full"
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {/* Kanban View */}
      {viewMode === 'kanban' && (
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-4" style={{ minWidth: 'max-content' }}>
            {kanbanColumns.map(col => (
              <div key={col.key} className="w-72 flex-shrink-0">
                <div className="flex items-center justify-between mb-3 px-1">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    {col.icon} {col.label}
                  </h3>
                  <span className="text-xs bg-surface px-2 py-0.5 rounded-full text-premium-muted">
                    {ordersByStatus[col.key]?.length || 0}
                  </span>
                </div>
                <div className="space-y-3">
                  {ordersByStatus[col.key]?.map(order => (
                    <div
                      key={order.id}
                      className="card-admin p-4 cursor-pointer hover:border-gold/30 transition-all"
                      onClick={() => setSelectedOrder(order)}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono text-xs text-gold">{order.order_number}</span>
                        <span className="text-xs text-premium-muted">{new Date(order.created_at).toLocaleDateString('pt-BR')}</span>
                      </div>
                      <p className="text-sm font-medium truncate">{order.customer_name}</p>
                      <p className="text-xs text-premium-muted mb-2">{order.customer_email}</p>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-gold">{formatCurrency(order.total)}</span>
                        <span className="text-xs text-premium-muted">{order.items_count} itens</span>
                      </div>
                      {/* Move actions */}
                      {getNextStatuses(order.status).length > 0 && (
                        <div className="flex gap-1 mt-3 pt-3 border-t border-border">
                          {getNextStatuses(order.status).map(next => (
                            <button
                              key={next}
                              onClick={e => {
                                e.stopPropagation();
                                statusMutation.mutate({ id: order.id, status: next, note: 'Kanban update' });
                              }}
                              className="text-xs px-2 py-1 rounded bg-surface hover:bg-gold/10 hover:text-gold transition-colors flex items-center gap-1"
                            >
                              <ArrowRight className="h-3 w-3" /> {statusLabels[next] || next}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <div className="card-admin overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Pedido</th>
                  <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Cliente</th>
                  <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Status</th>
                  <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Total</th>
                  <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Ações</th>
                </tr>
              </thead>
              <tbody>
                {orders.map(order => (
                  <tr key={order.id} className="border-b border-border hover:bg-surface/50 text-sm">
                    <td className="px-4 py-3 font-mono text-gold">{order.order_number}</td>
                    <td className="px-4 py-3">{order.customer_name}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full border ${statusColors[order.status] || ''}`}>
                        {statusLabels[order.status] || order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold">{formatCurrency(order.total)}</td>
                    <td className="px-4 py-3">
                      <select
                        className="input-admin text-xs py-1 px-2"
                        value={order.status}
                        onChange={e => {
                          if (e.target.value !== order.status) {
                            statusMutation.mutate({ id: order.id, status: e.target.value, note: 'Status update' });
                          }
                        }}
                      >
                        {Object.entries(statusLabels).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setSelectedOrder(null)}>
          <div className="card-admin p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">{selectedOrder.order_number}</h2>
              <span className={`text-xs px-2 py-0.5 rounded-full border ${statusColors[selectedOrder.status] || ''}`}>
                {statusLabels[selectedOrder.status] || selectedOrder.status}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <p className="text-xs text-premium-muted">Cliente</p>
                <p className="text-sm">{selectedOrder.customer_name}</p>
                <p className="text-sm text-premium-muted">{selectedOrder.customer_email}</p>
              </div>
              <div>
                <p className="text-xs text-premium-muted">Total</p>
                <p className="text-lg font-bold text-gold">{formatCurrency(selectedOrder.total)}</p>
              </div>
            </div>
            <div className="mb-4">
              <p className="text-xs text-premium-muted mb-2">Itens ({selectedOrder.items_count})</p>
              <div className="space-y-2">
                {selectedOrder.items?.map((item: any) => (
                  <div key={item.id} className="flex items-center justify-between bg-surface/50 p-2 rounded-lg">
                    <span className="text-sm">{item.product_name} {item.variant_name && `- ${item.variant_name}`}</span>
                    <span className="text-sm font-mono text-premium-muted">{item.quantity}x {formatCurrency(item.unit_price)}</span>
                  </div>
                ))}
              </div>
            </div>
            {/* Transition buttons */}
            {getNextStatuses(selectedOrder.status).length > 0 && (
              <div className="flex gap-2">
                {getNextStatuses(selectedOrder.status).map(next => (
                  <button
                    key={next}
                    onClick={() => statusMutation.mutate({ id: selectedOrder.id, status: next, note: 'Transition' })}
                    className="btn-gold px-4 py-2 rounded-lg text-sm flex items-center gap-2"
                  >
                    <ArrowRight className="h-4 w-4" /> Mover para {statusLabels[next]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
