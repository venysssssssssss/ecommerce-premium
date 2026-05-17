'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Warehouse, AlertTriangle, Plus, Minus, ChevronLeft, ChevronRight, Clock, X, Download, Pencil, Save, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';

interface InventoryLevel {
  id: string;
  variant_id: string;
  sku: string;
  name: string;
  quantity: number;
  reserved_quantity: number;
  available_quantity: number;
  low_stock_threshold: number;
  is_low_stock: boolean;
}

interface AdjustmentRecord {
  id: string;
  variant_id: string;
  quantity_change: number;
  reason: string;
  notes: string;
  created_at: string;
}

export default function EstoquePage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [adjusting, setAdjusting] = useState<InventoryLevel | null>(null);
  const [qtyChange, setQtyChange] = useState(0);
  const [reason, setReason] = useState('manual_entry');
  const [historyItem, setHistoryItem] = useState<InventoryLevel | null>(null);
  const [editingThreshold, setEditingThreshold] = useState<string | null>(null);
  const [thresholdInput, setThresholdInput] = useState(0);

  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['admin-inventory', search, page, lowStockOnly],
    queryFn: () => api.get<{ data: InventoryLevel[]; meta: any }>('/admin/inventory', {
      search: search || undefined,
      page,
      per_page: perPage,
      low_stock_only: lowStockOnly,
    }),
    refetchInterval: 30000,
  });

  const items = data?.data || [];
  const meta = data?.meta;
  const totalPages = meta ? Math.ceil(meta.total / perPage) : 1;

  const adjustMutation = useMutation({
    mutationFn: (body: any) => api.post('/admin/inventory/adjustments', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-inventory'] });
      setAdjusting(null);
      setQtyChange(0);
      toast.success('Estoque ajustado com sucesso');
    },
    onError: (err: Error) => toast.error('Erro: ' + err.message),
  });

  const thresholdMutation = useMutation({
    mutationFn: ({ variant_id, threshold }: { variant_id: string; threshold: number }) =>
      api.patch(`/admin/inventory/${variant_id}`, { low_stock_threshold: threshold }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-inventory'] });
      setEditingThreshold(null);
      toast.success('Threshold atualizado');
    },
    onError: (err: Error) => toast.error('Erro: ' + err.message),
  });

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['admin-inventory-history', historyItem?.variant_id],
    queryFn: () => api.get<{ data: AdjustmentRecord[] }>(`/admin/inventory/${historyItem?.variant_id}/history`),
    enabled: !!historyItem,
  });

  const history = historyData?.data || [];

  function handleAdjust() {
    if (!adjusting || qtyChange === 0) return;
    adjustMutation.mutate({
      variant_id: adjusting.variant_id,
      quantity_change: qtyChange,
      reason,
    });
  }

  const reasonLabels: Record<string, string> = {
    manual_entry: 'Entrada manual',
    manual_exit: 'Saída manual',
    correction: 'Correção',
    return: 'Devolução',
    loss: 'Perda',
    damage: 'Avariado',
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Estoque</h1>
          <p className="text-premium-muted text-sm">{meta?.total ?? items.length} itens</p>
        </div>
        <button
          onClick={() => {
            if (items.length === 0) return;
            const headers = ['SKU', 'Nome', 'Disponível', 'Reservado', 'Total', 'Threshold', 'Status'];
            const rows = items.map(i => [
              i.sku, i.name, i.available_quantity.toString(), i.reserved_quantity.toString(),
              i.quantity.toString(), i.low_stock_threshold.toString(),
              i.is_low_stock ? 'Baixo' : 'OK',
            ]);
            const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
            const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = `estoque-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
            URL.revokeObjectURL(url);
            toast.success('CSV exportado');
          }}
          className="inline-flex items-center gap-2 px-3 py-2 border border-border rounded-xl text-sm text-premium-muted hover:text-gold hover:border-gold/30 transition-all"
        >
          <Download className="h-4 w-4" /> Exportar CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6 items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
          <input
            placeholder="Buscar por SKU ou nome..."
            className="input-admin pl-10 w-full"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <button
          onClick={() => { setLowStockOnly(!lowStockOnly); setPage(1); }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            lowStockOnly
              ? 'bg-orange-500/10 text-orange-400 border border-orange-500/20'
              : 'bg-surface text-premium-muted border border-border hover:text-premium-text'
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          Estoque Baixo
        </button>
      </div>

      {/* Adjust Modal */}
      {adjusting && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setAdjusting(null)}>
          <div className="card-admin p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">Ajustar Estoque</h2>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-premium-muted">SKU: <span className="text-premium-text font-mono">{adjusting.sku}</span></p>
                <p className="text-sm text-premium-muted">Disponível: <span className="text-premium-text font-bold">{adjusting.available_quantity}</span></p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setQtyChange(q => q - 1)}
                  className="p-3 bg-surface rounded-xl hover:bg-surface/80 transition-colors text-premium-text"
                >
                  <Minus className="h-5 w-5" />
                </button>
                <input
                  className="input-admin w-24 text-center text-lg font-bold"
                  type="number"
                  value={qtyChange}
                  onChange={e => setQtyChange(parseInt(e.target.value) || 0)}
                />
                <button
                  onClick={() => setQtyChange(q => q + 1)}
                  className="p-3 bg-surface rounded-xl hover:bg-surface/80 transition-colors text-premium-text"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>
              <div>
                <label className="block text-sm text-premium-muted mb-1">Motivo</label>
                <select
                  className="input-admin w-full"
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                >
                  {Object.entries(reasonLabels).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-3 justify-end">
                <button onClick={() => setAdjusting(null)} className="btn-outline px-4 py-2 rounded-lg text-sm">Cancelar</button>
                <button onClick={handleAdjust} disabled={qtyChange === 0 || adjustMutation.isPending} className="btn-gold px-4 py-2 rounded-lg text-sm">
                  Ajustar ({qtyChange > 0 ? '+' : ''}{qtyChange})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* History Panel */}
      {historyItem && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setHistoryItem(null)}>
          <div className="card-admin p-6 w-full max-w-lg max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Histórico de Ajustes</h2>
              <button onClick={() => setHistoryItem(null)} className="p-1 text-premium-muted hover:text-premium-text"><X className="h-5 w-5" /></button>
            </div>
            <p className="text-sm text-premium-muted mb-4">
              SKU: <span className="font-mono text-premium-text">{historyItem.sku}</span> — {historyItem.name}
            </p>
            {historyLoading ? (
              <div className="space-y-3 animate-pulse">
                {[1,2,3].map(i => <div key={i} className="h-12 bg-surface rounded" />)}
              </div>
            ) : history.length === 0 ? (
              <div className="text-center py-8 text-premium-muted">
                <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                Nenhum ajuste registrado
              </div>
            ) : (
              <div className="space-y-2">
                {history.map(adj => (
                  <div key={adj.id} className="bg-surface/50 p-3 rounded-lg">
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-sm font-semibold ${adj.quantity_change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {adj.quantity_change >= 0 ? '+' : ''}{adj.quantity_change}
                      </span>
                      <span className="text-xs text-premium-muted">
                        {new Date(adj.created_at).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-1.5 py-0.5 rounded bg-surface text-premium-muted">
                        {reasonLabels[adj.reason] || adj.reason}
                      </span>
                      {adj.notes && <span className="text-xs text-premium-muted">{adj.notes}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Table */}
      <div className="card-admin overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">SKU</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Nome</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Disponível</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Reservado</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Total</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Status</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Threshold</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Ações</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-border animate-pulse">
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-4"><div className="h-4 bg-surface rounded w-16" /></td>
                    ))}
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-premium-muted">
                    <Warehouse className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    Nenhum item encontrado
                  </td>
                </tr>
              ) : (
                items.map(item => (
                  <tr key={item.id} className={`border-b border-border hover:bg-surface/50 transition-colors ${item.available_quantity <= item.low_stock_threshold && item.low_stock_threshold > 0 ? 'bg-red-500/5' : ''}`}>
                    <td className="px-4 py-3">
                      <span className="font-mono text-sm text-gold">{item.sku}</span>
                    </td>
                    <td className="px-4 py-3 text-sm flex items-center gap-2">
                      {item.name}
                      {item.available_quantity <= item.low_stock_threshold && item.low_stock_threshold > 0 && (
                        <AlertTriangle className="h-3.5 w-3.5 text-red-400 animate-pulse" />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`font-semibold ${item.available_quantity <= 0 ? 'text-red-400' : item.available_quantity <= item.low_stock_threshold && item.low_stock_threshold > 0 ? 'text-orange-400' : 'text-green-400'}`}>
                        {item.available_quantity}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-premium-muted">{item.reserved_quantity}</td>
                    <td className="px-4 py-3 text-sm">{item.quantity}</td>
                    <td className="px-4 py-3">
                      {item.is_low_stock ? (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20 flex items-center gap-1 w-fit">
                          <AlertTriangle className="h-3 w-3" /> Baixo
                        </span>
                      ) : (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-green-500/10 text-green-400">OK</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {editingThreshold === item.variant_id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            className="input-admin w-16 text-sm py-1 px-2 text-center"
                            value={thresholdInput}
                            onChange={e => setThresholdInput(parseInt(e.target.value) || 0)}
                            min={0}
                            autoFocus
                          />
                          <button
                            onClick={() => thresholdMutation.mutate({ variant_id: item.variant_id, threshold: thresholdInput })}
                            disabled={thresholdMutation.isPending}
                            className="p-1 text-gold hover:bg-gold/10 rounded"
                          >
                            {thresholdMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                          </button>
                          <button onClick={() => setEditingThreshold(null)} className="p-1 text-premium-muted hover:text-white">
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setEditingThreshold(item.variant_id); setThresholdInput(item.low_stock_threshold); }}
                          className="inline-flex items-center gap-1 text-sm text-premium-muted hover:text-gold transition-colors group"
                          title="Editar threshold"
                        >
                          {item.low_stock_threshold}
                          <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => { setAdjusting(item); setQtyChange(0); }}
                          className="text-sm text-gold hover:underline"
                        >
                          Ajustar
                        </button>
                        <button
                          onClick={() => setHistoryItem(item)}
                          className="text-sm text-premium-muted hover:text-gold"
                          title="Histórico"
                        >
                          <Clock className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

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
          <span className="text-sm text-premium-muted">
            Página {page} de {totalPages}
          </span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="p-2 rounded-lg bg-surface text-premium-muted hover:text-gold disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
