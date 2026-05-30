'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, ShoppingBag, ArrowRight, X, ChevronLeft, ChevronRight, Download, Mail, RotateCcw, Truck, FileText, Printer, Save, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';

const statusLabels: Record<string, string> = {
  pending_payment: 'Ag. Pagamento',
  payment_under_review: 'Pag. em Revisão',
  paid: 'Pago',
  confirmed: 'Confirmado',
  picking: 'Separando',
  ready_for_pickup: 'Pronto p/ Retirada',
  shipped: 'Enviado',
  out_for_delivery: 'Em Rota',
  delivered: 'Entregue',
  canceled: 'Cancelado',
  refunded: 'Reembolsado',
  return_requested: 'Devolução Solicitada',
  returned: 'Devolvido',
  failed: 'Falhou',
};

const statusColors: Record<string, string> = {
  pending_payment: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  payment_under_review: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  paid: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  confirmed: 'bg-green-500/10 text-green-400 border-green-500/20',
  picking: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  ready_for_pickup: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
  shipped: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
  out_for_delivery: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  delivered: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  canceled: 'bg-red-500/10 text-red-400 border-red-500/20',
  refunded: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
  return_requested: 'bg-pink-500/10 text-pink-400 border-pink-500/20',
  returned: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
  failed: 'bg-red-700/10 text-red-500 border-red-700/20',
};

const kanbanColumns = [
  { key: 'pending_payment', label: 'Ag. Pagamento', icon: '⏳' },
  { key: 'paid', label: 'Pago', icon: '💰' },
  { key: 'confirmed', label: 'Confirmado', icon: '✅' },
  { key: 'picking', label: 'Separando', icon: '📦' },
  { key: 'shipped', label: 'Enviado', icon: '🚚' },
  { key: 'out_for_delivery', label: 'Em Rota', icon: '🛵' },
  { key: 'delivered', label: 'Entregue', icon: '🏠' },
  { key: 'canceled', label: 'Cancelado', icon: '❌' },
];

const nextStatus: Record<string, string[]> = {
  pending_payment: ['payment_under_review', 'paid', 'canceled', 'failed'],
  payment_under_review: ['paid', 'canceled', 'failed'],
  paid: ['confirmed', 'canceled'],
  confirmed: ['picking', 'canceled'],
  picking: ['ready_for_pickup', 'canceled'],
  ready_for_pickup: ['shipped', 'canceled'],
  shipped: ['out_for_delivery'],
  out_for_delivery: ['delivered'],
};

interface OrderItem {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  status: string;
  total: number;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  items_count: number;
  created_at: string;
  items: any[];
  addresses: any[];
  payments: any[];
  status_history: any[];
  shipping_method: string;
  tracking_code?: string;
  notes?: string;
  coupon_code?: string;
  nfe_number?: string;
  nfe_key?: string;
}

export default function AdminOrdersPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('kanban');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [refunding, setRefunding] = useState<{ order: OrderItem; amount: number; reason: string } | null>(null);
  const [trackingInput, setTrackingInput] = useState('');
  const [editingTracking, setEditingTracking] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState('');

  const perPage = 50;

  const { data, isLoading } = useQuery({
    queryKey: ['admin-orders', search, page, dateFrom, dateTo, statusFilter],
    queryFn: () => api.get<{ data: OrderItem[]; meta: any }>('/admin/orders', {
      search: search || undefined,
      page,
      per_page: perPage,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      status: statusFilter || undefined,
    }),
  });

  const orders = data?.data || [];
  const meta = data?.meta;
  const totalPages = meta ? Math.ceil(meta.total / perPage) : 1;

  const statusMutation = useMutation({
    mutationFn: ({ id, status, note }: { id: string; status: string; note: string }) =>
      api.patch(`/admin/orders/${id}/status`, { status, note }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-orders'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      if (selectedOrder) setSelectedOrder(null);
    },
  });

  const refundMutation = useMutation({
    mutationFn: ({ id, amount, reason }: { id: string; amount: number; reason: string }) =>
      api.post(`/admin/orders/${id}/refund`, { amount, reason }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-orders'] });
      setRefunding(null);
      if (selectedOrder) setSelectedOrder(null);
    },
  });

  const resendEmailMutation = useMutation({
    mutationFn: (id: string) => api.post(`/admin/orders/${id}/resend-email`, {}),
    onSuccess: () => toast.success('E-mail reenviado com sucesso.'),
    onError: (err: Error) => toast.error('Erro: ' + err.message),
  });

  const bulkStatusMutation = useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: string }) => {
      for (const id of ids) {
        await api.patch(`/admin/orders/${id}/status`, { status, note: 'Bulk transition' });
      }
    },
    onSuccess: (_d, vars) => {
      toast.success(`${vars.ids.length} pedido(s) atualizado(s)`);
      qc.invalidateQueries({ queryKey: ['admin-orders'] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      setSelectedIds(new Set());
      setBulkStatus('');
    },
    onError: (err: Error) => toast.error('Erro em massa: ' + err.message),
  });

  function bulkPrintLabels() {
    if (selectedIds.size === 0) return;
    const html = Array.from(selectedIds).map((id) => {
      const o = orders.find((x) => x.id === id);
      if (!o) return '';
      return `<div style="page-break-after:always;padding:24px;font-family:sans-serif;border:1px solid #ccc;margin-bottom:8px;">
        <h2 style="margin:0 0 8px">Pedido ${o.order_number}</h2>
        <p><strong>Cliente:</strong> ${o.customer_name}<br/>${o.customer_email}</p>
        <p><strong>Status:</strong> ${statusLabels[o.status] || o.status}</p>
        <p><strong>Total:</strong> ${formatCurrency(o.total)}</p>
        <p><strong>Rastreio:</strong> ${o.tracking_code || '—'}</p>
      </div>`;
    }).join('');
    const w = window.open('', '_blank');
    if (!w) { toast.error('Bloqueador de pop-up ativo'); return; }
    w.document.write(`<!doctype html><html><head><title>Etiquetas</title></head><body>${html}<script>window.print();</script></body></html>`);
    w.document.close();
  }

  function toggleOrderSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleAllOrders() {
    if (selectedIds.size === orders.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(orders.map((o) => o.id)));
  }

  const trackingMutation = useMutation({
    mutationFn: ({ id, tracking_code }: { id: string; tracking_code: string }) =>
      api.patch(`/admin/orders/${id}`, { tracking_code }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-orders'] });
      toast.success('Código de rastreio atualizado');
      setEditingTracking(false);
      if (selectedOrder) {
        setSelectedOrder({ ...selectedOrder, tracking_code: trackingInput });
      }
    },
    onError: (err: Error) => toast.error('Erro: ' + err.message),
  });

  const formatCurrency = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  // Group orders by status for kanban (kanban shows all from current fetch)
  const ordersByStatus: Record<string, OrderItem[]> = {};
  kanbanColumns.forEach(col => ordersByStatus[col.key] = []);
  orders.forEach(o => {
    if (ordersByStatus[o.status]) ordersByStatus[o.status].push(o);
  });

  function getNextStatuses(status: string): string[] {
    return nextStatus[status] || [];
  }

  function toggleStatusFilter(status: string) {
    setStatusFilter(prev => prev === status ? '' : status);
    setPage(1);
  }

  function exportCSV() {
    const headers = ['Pedido', 'Cliente', 'Email', 'Status', 'Total', 'Data'];
    const rows = orders.map(o => [
      o.order_number,
      o.customer_name,
      o.customer_email,
      statusLabels[o.status] || o.status,
      o.total.toString(),
      new Date(o.created_at).toLocaleDateString('pt-BR'),
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `pedidos-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Pedidos</h1>
          <p className="text-premium-muted text-sm">{meta?.total ?? orders.length} pedidos</p>
        </div>
        <div className="flex gap-2">
          <Link href="/pedidos/novo" className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-gold text-black hover:bg-gold/90 transition-colors">
            <ShoppingBag className="h-4 w-4" /> Venda assistida
          </Link>
          <button onClick={exportCSV} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-surface text-premium-muted border border-border hover:text-premium-text transition-colors">
            <Download className="h-4 w-4" /> Exportar CSV
          </button>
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

      {/* Toolbar: Search + Date Filters + Status Filter */}
      <div className="flex flex-wrap gap-3 mb-6 items-center">
        <div className="relative max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
          <input placeholder="Buscar cliente, email, pedido..." className="input-admin pl-10 w-full"
            value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <input
          type="date"
          className="input-admin text-sm"
          value={dateFrom}
          onChange={e => { setDateFrom(e.target.value); setPage(1); }}
          title="Data início"
        />
        <span className="text-premium-muted text-sm">até</span>
        <input
          type="date"
          className="input-admin text-sm"
          value={dateTo}
          onChange={e => { setDateTo(e.target.value); setPage(1); }}
          title="Data fim"
        />
        <select
          className="input-admin text-sm"
          value={statusFilter}
          onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
        >
          <option value="">Todos os status</option>
          {Object.entries(statusLabels).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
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

      {/* Bulk Toolbar */}
      {viewMode === 'list' && selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-4 px-4 py-2 bg-[#C9A84C]/5 border border-[#C9A84C]/20 rounded-xl">
          <span className="text-sm text-gold font-medium">{selectedIds.size} selecionado(s)</span>
          <button onClick={() => setSelectedIds(new Set())} className="text-xs text-[#A0A0A0] hover:text-[#F5F5F5] flex items-center gap-1">
            <X className="h-3 w-3" /> Limpar
          </button>
          <div className="flex-1" />
          <select
            value={bulkStatus}
            onChange={(e) => setBulkStatus(e.target.value)}
            className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-2 py-1.5 text-xs"
          >
            <option value="">Mudar status para…</option>
            {Object.entries(statusLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button
            onClick={() => bulkStatus && bulkStatusMutation.mutate({ ids: Array.from(selectedIds), status: bulkStatus })}
            disabled={!bulkStatus || bulkStatusMutation.isPending}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-lg text-xs font-semibold hover:bg-blue-500/20 transition-all disabled:opacity-50"
          >
            Aplicar
          </button>
          <button
            onClick={bulkPrintLabels}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg text-xs font-semibold hover:bg-emerald-500/20 transition-all"
          >
            <Printer className="h-3 w-3" /> Imprimir etiquetas
          </button>
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <div className="card-admin overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="px-3 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={selectedIds.size > 0 && selectedIds.size === orders.length}
                      onChange={toggleAllOrders}
                      className="rounded"
                    />
                  </th>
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
                        <td key={j} className="px-4 py-4"><div className="h-4 bg-surface rounded w-16" /></td>
                      ))}
                    </tr>
                  ))
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-premium-muted">
                      <ShoppingBag className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      Nenhum pedido encontrado
                    </td>
                  </tr>
                ) : (
                  orders.map(order => (
                    <tr key={order.id} className="border-b border-border hover:bg-surface/50 text-sm">
                      <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(order.id)}
                          onChange={() => toggleOrderSelect(order.id)}
                          className="rounded"
                        />
                      </td>
                      <td className="px-4 py-3 font-mono text-gold cursor-pointer" onClick={() => setSelectedOrder(order)}>{order.order_number}</td>
                      <td className="px-4 py-3">
                        <div>{order.customer_name}</div>
                        <div className="text-xs text-premium-muted">{order.customer_email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full border ${statusColors[order.status] || ''}`}>
                          {statusLabels[order.status] || order.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold">{formatCurrency(order.total)}</td>
                      <td className="px-4 py-3 text-xs text-premium-muted">{new Date(order.created_at).toLocaleDateString('pt-BR')}</td>
                      <td className="px-4 py-3">
                        <button
                          onClick={e => { e.stopPropagation(); setSelectedOrder(order); }}
                          className="text-xs text-gold hover:underline"
                        >
                          Detalhes
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="p-2 rounded-lg bg-surface text-premium-muted hover:text-gold disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm text-premium-muted">Página {page} de {totalPages}</span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="p-2 rounded-lg bg-surface text-premium-muted hover:text-gold disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setSelectedOrder(null)}>
          <div className="card-admin p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold">{selectedOrder.order_number}</h2>
                <p className="text-xs text-premium-muted">{new Date(selectedOrder.created_at).toLocaleString('pt-BR')}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-xs px-2 py-0.5 rounded-full border ${statusColors[selectedOrder.status] || ''}`}>
                  {statusLabels[selectedOrder.status] || selectedOrder.status}
                </span>
                <button onClick={() => setSelectedOrder(null)} className="p-1 text-premium-muted hover:text-premium-text">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              {/* Customer Info */}
              <div>
                <p className="text-xs text-premium-muted mb-1 uppercase font-medium">Cliente</p>
                <p className="text-sm font-semibold">{selectedOrder.customer_name}</p>
                <p className="text-sm text-premium-muted">{selectedOrder.customer_email}</p>
                {selectedOrder.customer_phone && <p className="text-sm text-premium-muted">{selectedOrder.customer_phone}</p>}
              </div>
              {/* Financial */}
              <div>
                <p className="text-xs text-premium-muted mb-1 uppercase font-medium">Financeiro</p>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between"><span className="text-premium-muted">Subtotal</span><span>{formatCurrency(selectedOrder.subtotal)}</span></div>
                  {selectedOrder.discount > 0 && (
                    <div className="flex justify-between"><span className="text-premium-muted">Desconto</span><span className="text-red-400">-{formatCurrency(selectedOrder.discount)}</span></div>
                  )}
                  <div className="flex justify-between"><span className="text-premium-muted">Frete</span><span>{formatCurrency(selectedOrder.shipping_cost)}</span></div>
                  <div className="flex justify-between font-bold text-gold pt-1 border-t border-border"><span>Total</span><span>{formatCurrency(selectedOrder.total)}</span></div>
                </div>
              </div>
            </div>

            {/* Items */}
            <div className="mb-6">
              <p className="text-xs text-premium-muted mb-2 uppercase font-medium">Itens ({selectedOrder.items_count})</p>
              <div className="space-y-2">
                {selectedOrder.items?.map((item: any) => (
                  <div key={item.id} className="flex items-center justify-between bg-surface/50 p-3 rounded-lg">
                    <div className="flex items-center gap-3">
                      {item.image_url && <img src={item.image_url} alt="" className="w-10 h-10 rounded object-cover bg-surface" />}
                      <div>
                        <p className="text-sm">{item.product_name}</p>
                        {item.variant_name && <p className="text-xs text-premium-muted">{item.variant_name} — SKU: {item.sku}</p>}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-mono text-premium-muted">{item.quantity}x {formatCurrency(item.unit_price)}</span>
                      <p className="text-sm font-semibold">{formatCurrency(item.total_price)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Status Timeline */}
            {selectedOrder.status_history && selectedOrder.status_history.length > 0 && (
              <div className="mb-6">
                <p className="text-xs text-premium-muted mb-3 uppercase font-medium">Linha do Tempo</p>
                <div className="relative pl-6">
                  <div className="absolute left-[7px] top-2 bottom-2 w-0.5 bg-border" />
                  <div className="space-y-4">
                    {[...selectedOrder.status_history].reverse().map((h: any, i: number) => (
                      <div key={h.id || i} className="relative">
                        <div className={`absolute left-[-18px] top-1.5 w-3 h-3 rounded-full border-2 ${
                          i === 0 ? 'bg-blue-400 border-blue-400' : 'bg-surface border-premium-muted'
                        }`} />
                        <div>
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className={`text-xs px-1.5 py-0.5 rounded-full border ${statusColors[h.new_status] || ''}`}>
                              {statusLabels[h.new_status] || h.new_status}
                            </span>
                            <span className="text-xs text-premium-muted">
                              {new Date(h.created_at).toLocaleString('pt-BR')}
                            </span>
                          </div>
                          {h.note && <p className="text-xs text-premium-muted mt-1">{h.note}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Payments */}
            {selectedOrder.payments && selectedOrder.payments.length > 0 && (
              <div className="mb-6">
                <p className="text-xs text-premium-muted mb-2 uppercase font-medium">Pagamentos</p>
                {selectedOrder.payments.map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between bg-surface/50 p-2 rounded-lg mb-1 text-sm">
                    <span className="capitalize">{p.method}</span>
                    <div className="flex items-center gap-3">
                      <span>{formatCurrency(p.amount)}</span>
                      <span className="text-xs px-1.5 py-0.5 rounded bg-surface text-premium-muted">{p.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Address */}
            {selectedOrder.addresses && selectedOrder.addresses.length > 0 && (
              <div className="mb-6">
                <p className="text-xs text-premium-muted mb-2 uppercase font-medium">Endereço de Entrega</p>
                {selectedOrder.addresses.map((a: any) => (
                  <div key={a.id} className="text-sm bg-surface/50 p-3 rounded-lg">
                    <p className="font-medium">{a.recipient_name}</p>
                    <p className="text-premium-muted">{a.street}, {a.number} — {a.neighborhood}</p>
                    <p className="text-premium-muted">{a.city}/{a.state} — {a.zip_code}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Tracking Code */}
            <div className="mb-6">
              <p className="text-xs text-premium-muted mb-2 uppercase font-medium flex items-center gap-2">
                <Truck className="h-3.5 w-3.5" /> Rastreio e Envio
              </p>
              <div className="bg-surface/50 p-4 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-premium-muted">Método de Envio:</span>
                  <span className="text-sm font-medium">{selectedOrder.shipping_method || 'Não informado'}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-premium-muted whitespace-nowrap">Código de Rastreio:</span>
                  {editingTracking ? (
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        className="input-admin flex-1 text-sm py-1.5"
                        placeholder="BR123456789XX"
                        value={trackingInput}
                        onChange={e => setTrackingInput(e.target.value.toUpperCase())}
                        autoFocus
                      />
                      <button
                        onClick={() => trackingMutation.mutate({ id: selectedOrder.id, tracking_code: trackingInput })}
                        disabled={trackingMutation.isPending}
                        className="p-1.5 text-gold hover:bg-gold/10 rounded transition-colors"
                      >
                        {trackingMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      </button>
                      <button onClick={() => setEditingTracking(false)} className="p-1.5 text-premium-muted hover:text-white">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 flex-1">
                      <span className={`text-sm font-mono ${selectedOrder.tracking_code ? 'text-gold' : 'text-premium-muted'}`}>
                        {selectedOrder.tracking_code || '—'}
                      </span>
                      <button
                        onClick={() => { setTrackingInput(selectedOrder.tracking_code || ''); setEditingTracking(true); }}
                        className="text-xs text-gold hover:underline"
                      >
                        {selectedOrder.tracking_code ? 'Editar' : 'Adicionar'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Documentos Fiscais (NF-e Stub) */}
            <div className="mb-6">
              <p className="text-xs text-premium-muted mb-2 uppercase font-medium flex items-center gap-2">
                <FileText className="h-3.5 w-3.5" /> Documentos Fiscais
              </p>
              <div className="bg-surface/50 p-4 rounded-lg">
                {selectedOrder.nfe_number ? (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-premium-muted">NF-e:</span>
                      <span className="font-mono text-gold">{selectedOrder.nfe_number}</span>
                    </div>
                    {selectedOrder.nfe_key && (
                      <div className="flex justify-between text-sm">
                        <span className="text-premium-muted">Chave:</span>
                        <span className="font-mono text-xs text-premium-muted">{selectedOrder.nfe_key}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-3">
                    <FileText className="h-6 w-6 mx-auto mb-1 text-premium-muted/30" />
                    <p className="text-xs text-premium-muted">NF-e ainda não emitida para este pedido</p>
                    <p className="text-[10px] text-premium-muted/50 mt-1">A emissão de NF-e será integrada em breve</p>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2 pt-4 border-t border-border">
              {getNextStatuses(selectedOrder.status).map(next => (
                <button
                  key={next}
                  onClick={() => statusMutation.mutate({ id: selectedOrder.id, status: next, note: 'Manual transition' })}
                  className="btn-gold px-4 py-2 rounded-lg text-sm flex items-center gap-2"
                >
                  <ArrowRight className="h-4 w-4" /> {statusLabels[next]}
                </button>
              ))}
              {['paid', 'confirmed'].includes(selectedOrder.status) && (
                <button
                  onClick={() => setRefunding({ order: selectedOrder, amount: selectedOrder.total, reason: '' })}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors"
                >
                  <RotateCcw className="h-4 w-4" /> Reembolso
                </button>
              )}
              <button
                onClick={() => resendEmailMutation.mutate(selectedOrder.id)}
                disabled={resendEmailMutation.isPending}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-surface text-premium-muted border border-border hover:text-premium-text transition-colors"
              >
                <Mail className="h-4 w-4" /> Reenviar E-mail
              </button>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-surface text-premium-muted border border-border hover:text-premium-text transition-colors"
              >
              <Printer className="h-4 w-4" /> Imprimir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Refund Modal */}
      {refunding && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[60]" onClick={() => setRefunding(null)}>
          <div className="card-admin p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">Confirmar Reembolso</h2>
            <p className="text-sm text-premium-muted mb-4">
              Pedido: <span className="font-mono text-premium-text">{refunding.order.order_number}</span>
            </p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-premium-muted mb-1">Valor do reembolso</label>
                <input
                  type="number"
                  className="input-admin w-full"
                  value={refunding.amount}
                  onChange={e => setRefunding({ ...refunding, amount: parseFloat(e.target.value) || 0 })}
                  min={0}
                  max={refunding.order.total}
                  step="0.01"
                />
                <p className="text-xs text-premium-muted mt-1">Valor total do pedido: {formatCurrency(refunding.order.total)}</p>
              </div>
              <div>
                <label className="block text-sm text-premium-muted mb-1">Motivo *</label>
                <textarea
                  className="input-admin w-full h-20"
                  value={refunding.reason}
                  onChange={e => setRefunding({ ...refunding, reason: e.target.value })}
                  placeholder="Descreva o motivo do reembolso..."
                />
              </div>
              <div className="flex gap-3 justify-end">
                <button onClick={() => setRefunding(null)} className="btn-outline px-4 py-2 rounded-lg text-sm">Cancelar</button>
                <button
                  onClick={() => refundMutation.mutate({ id: refunding.order.id, amount: refunding.amount, reason: refunding.reason })}
                  disabled={!refunding.reason.trim() || refunding.amount <= 0 || refundMutation.isPending}
                  className="bg-red-500/10 text-red-400 border border-red-500/20 px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-500/20 transition-colors"
                >
                  Confirmar Reembolso
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
