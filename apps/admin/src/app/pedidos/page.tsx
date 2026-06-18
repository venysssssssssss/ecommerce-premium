'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search, ShoppingBag, ArrowRight, X, ChevronLeft, ChevronRight, Download, Mail, RotateCcw, Truck, FileText, Printer, Save, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { OrderKanban } from '@/components/orders/OrderKanban';
import { OrderList, OrderBulkToolbar } from '@/components/orders/OrderList';
import { OrderDetailModal } from '@/components/orders/OrderDetailModal';


const statusLabels: Record<string, string> = {
  pending_payment: 'Ag. Pagamento',
  payment_under_review: 'Pag. em Revisao',
  paid: 'Pago',
  confirmed: 'Confirmado',
  picking: 'Separando',
  ready_for_pickup: 'Pronto p/ Retirada',
  shipped: 'Enviado',
  out_for_delivery: 'Em Rota',
  delivered: 'Entregue',
  canceled: 'Cancelado',
  refunded: 'Reembolsado',
  return_requested: 'Devolucao Solicitada',
  returned: 'Devolvido',
  failed: 'Falhou',
};

const kanbanColumns = [
  { key: 'pending_payment', label: 'Ag. Pagamento', icon: '\u23F3' },
  { key: 'paid', label: 'Pago', icon: '\uD83D\uDCB0' },
  { key: 'confirmed', label: 'Confirmado', icon: '\u2705' },
  { key: 'picking', label: 'Separando', icon: '\uD83D\uDCE6' },
  { key: 'shipped', label: 'Enviado', icon: '\uD83D\uDE9A' },
  { key: 'out_for_delivery', label: 'Em Rota', icon: '\uD83D\uDEE5' },
  { key: 'delivered', label: 'Entregue', icon: '\uD83C\uDFE0' },
  { key: 'canceled', label: 'Cancelado', icon: '\u274C' },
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

// Preset date filters
const datePresets = [
  { key: '', label: 'Todas as datas' },
  { key: 'today', label: 'Hoje' },
  { key: '7d', label: 'Ultimos 7 dias' },
  { key: '30d', label: 'Ultimos 30 dias' },
  { key: 'custom', label: 'Personalizado' },
];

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

function getDateRange(preset: string): { from: string; to: string } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString().slice(0, 10);
  if (preset === 'today') return { from: today, to: today };
  if (preset === '7d') {
    const d = new Date(now);
    d.setDate(d.getDate() - 7);
    return { from: d.toISOString().slice(0, 10), to: today };
  }
  if (preset === '30d') {
    const d = new Date(now);
    d.setDate(d.getDate() - 30);
    return { from: d.toISOString().slice(0, 10), to: today };
  }
  return { from: '', to: '' };
}

export default function AdminOrdersPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('kanban');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
  const [datePreset, setDatePreset] = useState(searchParams.get('datePreset') || '');
  const [dateFrom, setDateFrom] = useState(searchParams.get('dateFrom') || '');
  const [dateTo, setDateTo] = useState(searchParams.get('dateTo') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [refunding, setRefunding] = useState<{ order: OrderItem; amount: number; reason: string } | null>(null);
  const [trackingInput, setTrackingInput] = useState('');
  const [editingTracking, setEditingTracking] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState('');

  const perPage = 50;

  // URL sync
  function updateUrl(updates: Record<string, string>) {
    const params = new URLSearchParams(window.location.search);
    Object.entries(updates).forEach(([k, v]) => {
      if (v) params.set(k, v);
      else params.delete(k);
    });
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    router.replace(newUrl, { scroll: false });
  }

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

  const noteMutation = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      api.patch(`/admin/orders/${id}`, { notes: note }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-orders'] }); toast.success('Nota salva.'); },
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
      toast.success('Codigo de rastreio atualizado');
      setEditingTracking(false);
    },
    onError: (err: Error) => toast.error('Erro: ' + err.message),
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

  function applyDatePreset(preset: string) {
    setDatePreset(preset);
    setPage(1);
    if (preset === 'custom') return;
    const { from, to } = getDateRange(preset);
    setDateFrom(from);
    setDateTo(to);
    updateUrl({ datePreset: preset, dateFrom: from, dateTo: to, page: '1' });
  }

  function toggleStatusFilter(status: string) {
    const newVal = statusFilter === status ? '' : status;
    setStatusFilter(newVal);
    setPage(1);
    updateUrl({ status: newVal, page: '1' });
  }

  function exportCSV() {
    const headers = ['N Pedido', 'Cliente', 'Email', 'Telefone', 'Status', 'Subtotal', 'Desconto', 'Frete', 'Total', 'Itens', 'Cupom', 'Envio', 'Rastreio', 'Data', 'NF-e'];
    const rows = orders.map(o => [
      o.order_number,
      o.customer_name,
      o.customer_email,
      o.customer_phone,
      statusLabels[o.status] || o.status,
      o.subtotal.toString(),
      o.discount.toString(),
      o.shipping_cost.toString(),
      o.total.toString(),
      String(o.items_count),
      o.coupon_code || '',
      o.shipping_method || '',
      o.tracking_code || '',
      new Date(o.created_at).toLocaleDateString('pt-BR'),
      o.nfe_number || '',
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `pedidos-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  // Compute status counts for filter chips
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    Object.keys(statusLabels).forEach(k => counts[k] = 0);
    orders.forEach(o => counts[o.status] = (counts[o.status] || 0) + 1);
    return counts;
  }, [orders]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Pedidos</h1>
          <p className="text-ink-500 text-sm">{meta?.total ?? orders.length} pedidos</p>
        </div>
        <div className="flex gap-2">
          <Link href="/pedidos/novo" className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-accent text-ink-950 hover:bg-accent/90 transition-colors">
            <ShoppingBag className="h-4 w-4" /> Venda assistida
          </Link>
          <button onClick={exportCSV} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium bg-white text-ink-500 border border-ink-200 hover:text-ink-950 transition-colors">
            <Download className="h-4 w-4" /> Exportar CSV
          </button>
          <button
            onClick={() => setViewMode('kanban')}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'kanban' ? 'bg-green-50 text-green-700 border border-green-300' : 'bg-white text-ink-500 border border-ink-200'}`}
          >
            Kanban
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'list' ? 'bg-green-50 text-green-700 border border-green-300' : 'bg-white text-ink-500 border border-ink-200'}`}
          >
            Lista
          </button>
        </div>
      </div>

      {/* Toolbar: Search + Date Presets + Status Chips */}
      <div className="space-y-3 mb-6">
        {/* Search + Date */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-500" />
            <input placeholder="Buscar cliente, email, pedido..." className="input-admin pl-10 w-full"
              value={search} onChange={e => { setSearch(e.target.value); setPage(1); updateUrl({ search: e.target.value, page: '1' }); }} />
          </div>

          {/* Date presets */}
          <div className="flex gap-1 flex-wrap">
            {datePresets.map(p => (
              <button
                key={p.key}
                onClick={() => applyDatePreset(p.key)}
                className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${
                  datePreset === p.key
                    ? 'bg-green-50 text-green-700 border border-green-200'
                    : 'bg-white text-ink-500 border border-ink-200 hover:text-ink-950'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {datePreset === 'custom' && (
            <>
              <input
                type="date"
                className="input-admin text-sm"
                value={dateFrom}
                onChange={e => { setDateFrom(e.target.value); setPage(1); updateUrl({ dateFrom: e.target.value, page: '1' }); }}
                title="Data inicio"
              />
              <span className="text-ink-500 text-sm">ate</span>
              <input
                type="date"
                className="input-admin text-sm"
                value={dateTo}
                onChange={e => { setDateTo(e.target.value); setPage(1); updateUrl({ dateTo: e.target.value, page: '1' }); }}
                title="Data fim"
              />
            </>
          )}
        </div>

        {/* Status filter chips with counts */}
        <div className="flex gap-1.5 flex-wrap">
          <button
            onClick={() => toggleStatusFilter('')}
            className={`text-xs px-3 py-1.5 rounded-full transition-colors ${
              !statusFilter ? 'bg-green-50 text-green-700 border border-green-200 font-medium' : 'bg-white text-ink-500 border border-ink-200 hover:text-ink-950'
            }`}
          >
            Todos ({orders.length})
          </button>
          {Object.entries(statusLabels).slice(0, 10).map(([k, v]) => (
            <button
              key={k}
              onClick={() => toggleStatusFilter(k)}
              className={`text-xs px-3 py-1.5 rounded-full transition-colors ${
                statusFilter === k ? 'bg-green-50 text-green-700 border border-green-200 font-medium' : 'bg-white text-ink-500 border border-ink-200 hover:text-ink-950'
              }`}
            >
              {v} ({statusCounts[k] || 0})
            </button>
          ))}
        </div>
      </div>

      {/* Views Container */}
      <div data-tour="orders-list">
        {/* Kanban View */}
        {viewMode === 'kanban' && (
          <OrderKanban
            columns={kanbanColumns}
            ordersByStatus={ordersByStatus}
            statusLabels={statusLabels}
            onSelectOrder={(order: any) => setSelectedOrder(order as OrderItem)}
            onStatusChange={(id, status) => statusMutation.mutate({ id, status, note: 'Kanban update' })}
            getNextStatuses={getNextStatuses}
            formatCurrency={formatCurrency}
          />
        )}

        {/* Bulk Toolbar */}
        {viewMode === 'list' && (
          <OrderBulkToolbar
            selectedCount={selectedIds.size}
            onClear={() => setSelectedIds(new Set())}
            statusLabels={statusLabels}
            bulkStatus={bulkStatus}
            onBulkStatusChange={setBulkStatus}
            onApplyBulkStatus={() => bulkStatus && bulkStatusMutation.mutate({ ids: Array.from(selectedIds), status: bulkStatus })}
            onBulkPrint={bulkPrintLabels}
            isBulkPending={bulkStatusMutation.isPending}
          />
        )}

        {/* List View */}
        {viewMode === 'list' && (
          <OrderList
            orders={orders}
            isLoading={isLoading}
            statusLabels={statusLabels}
            selectedIds={selectedIds}
            onToggleSelect={toggleOrderSelect}
            onToggleAll={toggleAllOrders}
            onSelectOrder={(order: any) => setSelectedOrder(order as OrderItem)}
            formatCurrency={formatCurrency}
            searchHighlight={search}
          />
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            onClick={() => { setPage(p => Math.max(1, p - 1)); updateUrl({ page: String(Math.max(1, page - 1)) }); }}
            disabled={page <= 1}
            className="p-2 rounded-lg bg-white text-ink-500 hover:text-green-700 disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm text-ink-500">Pagina {page} de {totalPages}</span>
          <button
            onClick={() => { setPage(p => Math.min(totalPages, p + 1)); updateUrl({ page: String(Math.min(totalPages, page + 1)) }); }}
            disabled={page >= totalPages}
            className="p-2 rounded-lg bg-white text-ink-500 hover:text-green-700 disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Order Detail Drawer */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          statusLabels={statusLabels}
          getNextStatuses={getNextStatuses}
          onStatusChange={(id, status, note) => statusMutation.mutate({ id, status, note })}
          onRefund={(order) => setRefunding({ order, amount: order.total, reason: '' })}
          onResendEmail={(id) => resendEmailMutation.mutate(id)}
          onTrackingUpdate={(id, code) => trackingMutation.mutate({ id, tracking_code: code })}
          onNoteAdd={(id, note) => noteMutation.mutate({ id, note })}
          isTrackingPending={trackingMutation.isPending}
          isResendPending={resendEmailMutation.isPending}
          formatCurrency={formatCurrency}
        />
      )}

      {/* Refund Modal */}
      {refunding && (
        <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-[60]" onClick={() => setRefunding(null)}>
          <div className="card-admin p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">Confirmar Reembolso</h2>
            <p className="text-sm text-ink-500 mb-4">
              Pedido: <span className="font-mono text-ink-950">{refunding.order.order_number}</span>
            </p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm text-ink-500 mb-1">Valor do reembolso</label>
                <input
                  type="number"
                  className="input-admin w-full"
                  value={refunding.amount}
                  onChange={e => setRefunding({ ...refunding, amount: parseFloat(e.target.value) || 0 })}
                  min={0}
                  max={refunding.order.total}
                  step="0.01"
                />
                <p className="text-xs text-ink-500 mt-1">Valor total do pedido: {formatCurrency(refunding.order.total)}</p>
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Motivo *</label>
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
                  className="bg-[var(--danger-tint)] text-[var(--danger)] border border-[var(--danger)]/20 px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-500/20 transition-colors"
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
