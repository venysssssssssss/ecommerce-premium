'use client';

import { ShoppingBag, X, Printer } from 'lucide-react';
import { AdminEmptyState } from '@/components/ui/AdminEmptyState';
import { SkeletonTable } from '@/components/ui/Skeletons';

interface OrderItem {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  status: string;
  total: number;
  created_at: string;
  [key: string]: any;
}

interface OrderListProps {
  orders: OrderItem[];
  isLoading: boolean;
  statusLabels: Record<string, string>;
  statusColors: Record<string, string>;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleAll: () => void;
  onSelectOrder: (order: OrderItem) => void;
  formatCurrency: (v: number) => string;
}

export function OrderList({
  orders,
  isLoading,
  statusLabels,
  statusColors,
  selectedIds,
  onToggleSelect,
  onToggleAll,
  onSelectOrder,
  formatCurrency,
}: OrderListProps) {
  if (isLoading) {
    return <SkeletonTable rows={5} columns={7} />;
  }

  if (orders.length === 0) {
    return (
      <AdminEmptyState
        icon={<ShoppingBag className="h-12 w-12" />}
        title="Nenhum pedido encontrado"
        description="Ajuste os filtros ou aguarde novos pedidos da loja."
      />
    );
  }

  return (
    <div className="card-admin overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-ink-200 text-left">
              <th className="px-3 py-3 w-10">
                <input
                  type="checkbox"
                  checked={selectedIds.size > 0 && selectedIds.size === orders.length}
                  onChange={onToggleAll}
                  className="rounded"
                  aria-label="Selecionar todos os pedidos"
                />
              </th>
              <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Pedido</th>
              <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Cliente</th>
              <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Status</th>
              <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Total</th>
              <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Data</th>
              <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Ações</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id} className="border-b border-ink-200 hover:bg-ink-50 text-sm">
                <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(order.id)}
                    onChange={() => onToggleSelect(order.id)}
                    className="rounded"
                    aria-label={`Selecionar pedido ${order.order_number}`}
                  />
                </td>
                <td
                  className="px-4 py-3 font-mono text-green-700 cursor-pointer"
                  onClick={() => onSelectOrder(order)}
                >
                  {order.order_number}
                </td>
                <td className="px-4 py-3">
                  <div>{order.customer_name}</div>
                  <div className="text-xs text-ink-500">{order.customer_email}</div>
                </td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${statusColors[order.status] || ''}`}>
                    {statusLabels[order.status] || order.status}
                  </span>
                </td>
                <td className="px-4 py-3 font-semibold">{formatCurrency(order.total)}</td>
                <td className="px-4 py-3 text-xs text-ink-500">
                  {new Date(order.created_at).toLocaleDateString('pt-BR')}
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={(e) => { e.stopPropagation(); onSelectOrder(order); }}
                    className="text-xs text-green-700 hover:underline"
                    aria-label={`Ver detalhes do pedido ${order.order_number}`}
                  >
                    Detalhes
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Bulk Toolbar ─────────────────────────────────────────────
interface BulkToolbarProps {
  selectedCount: number;
  onClear: () => void;
  statusLabels: Record<string, string>;
  bulkStatus: string;
  onBulkStatusChange: (status: string) => void;
  onApplyBulkStatus: () => void;
  onBulkPrint: () => void;
  isBulkPending: boolean;
}

export function OrderBulkToolbar({
  selectedCount,
  onClear,
  statusLabels,
  bulkStatus,
  onBulkStatusChange,
  onApplyBulkStatus,
  onBulkPrint,
  isBulkPending,
}: BulkToolbarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 mb-4 px-4 py-2 bg-[#00E599]/5 border border-[#00E599]/20 rounded-xl">
      <span className="text-sm text-green-700 font-medium">{selectedCount} selecionado(s)</span>
      <button
        onClick={onClear}
        className="text-xs text-ink-500 hover:text-ink-950 flex items-center gap-1"
        aria-label="Limpar seleção"
      >
        <X className="h-3 w-3" /> Limpar
      </button>
      <div className="flex-1" />
      <select
        value={bulkStatus}
        onChange={(e) => onBulkStatusChange(e.target.value)}
        className="bg-white border border-ink-200 rounded-lg px-2 py-1.5 text-xs"
        aria-label="Status para aplicar em massa"
      >
        <option value="">Mudar status para…</option>
        {Object.entries(statusLabels).map(([k, v]) => (
          <option key={k} value={k}>{v}</option>
        ))}
      </select>
      <button
        onClick={onApplyBulkStatus}
        disabled={!bulkStatus || isBulkPending}
        className="inline-flex items-center gap-1 px-3 py-1.5 bg-ink-100 text-ink-700 border border-ink-200 rounded-lg text-xs font-semibold hover:bg-blue-500/20 transition-all disabled:opacity-50"
      >
        Aplicar
      </button>
      <button
        onClick={onBulkPrint}
        className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-50 text-green-700 border border-green-200 rounded-lg text-xs font-semibold hover:bg-emerald-500/20 transition-all"
        aria-label="Imprimir etiquetas"
      >
        <Printer className="h-3 w-3" /> Imprimir etiquetas
      </button>
    </div>
  );
}
