'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Warehouse, AlertTriangle, Plus, Minus, ChevronLeft, ChevronRight, Clock, X, Download, Pencil, Save, Loader2, Info, User, Package } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { SkeletonTable } from '@/components/ui/Skeletons';
import { AdminEmptyState } from '@/components/ui/AdminEmptyState';
import { StockChart } from '@/components/inventory/StockChart';

interface InventoryLevel {
  id: string;
  variant_id: string;
  sku: string;
  name: string;
  product_name?: string;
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
  user_email?: string;
  created_at: string;
}

interface StockHistoryPoint {
  date: string;
  quantity: number;
}

const REASON_LABELS: Record<string, string> = {
  receipt: 'Recebimento',
  sale: 'Venda',
  loss: 'Perda',
  correction: 'Correcao',
  return: 'Devolucao',
  damage: 'Avariado',
  manual_entry: 'Entrada manual',
  manual_exit: 'Saida manual',
};

export default function EstoquePage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [adjusting, setAdjusting] = useState<InventoryLevel | null>(null);
  const [qtyChange, setQtyChange] = useState(0);
  const [reason, setReason] = useState('receipt');
  const [notes, setNotes] = useState('');
  const [historyItem, setHistoryItem] = useState<InventoryLevel | null>(null);
  const [editingThreshold, setEditingThreshold] = useState<string | null>(null);
  const [thresholdInput, setThresholdInput] = useState(0);
  const thresholdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      setNotes('');
      toast.success('Estoque ajustado com sucesso');
    },
    onError: (err: Error) => toast.error('Erro: ' + err.message),
  });

  const { mutate: debouncedThresholdSave } = useMutation({
    mutationFn: ({ variant_id, threshold }: { variant_id: string; threshold: number }) =>
      api.patch(`/admin/inventory/${variant_id}`, { low_stock_threshold: threshold }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-inventory'] });
      setEditingThreshold(null);
      toast.success('Limite atualizado');
    },
    onError: (err: Error) => toast.error('Erro: ' + err.message),
  });

  function handleThresholdSave(variantId: string, value: number) {
    if (thresholdTimerRef.current) clearTimeout(thresholdTimerRef.current);
    thresholdTimerRef.current = setTimeout(() => {
      debouncedThresholdSave({ variant_id: variantId, threshold: value });
    }, 600);
  }

  const { data: historyData, isLoading: historyLoading } = useQuery({
    queryKey: ['admin-inventory-history', historyItem?.variant_id],
    queryFn: () => api.get<{ data: AdjustmentRecord[] }>(`/admin/inventory/${historyItem?.variant_id}/history`),
    enabled: !!historyItem,
  });

  // Stock sparkline data (mock / would be API in reality)
  const { data: sparklineData } = useQuery({
    queryKey: ['admin-inventory-sparkline', historyItem?.variant_id],
    queryFn: () => api.get<{ data: StockHistoryPoint[] }>(`/admin/inventory/${historyItem?.variant_id}/history/chart`),
    enabled: !!historyItem,
  });

  const history = historyData?.data || [];

  function handleAdjust() {
    if (!adjusting || qtyChange === 0) return;
    if (!notes.trim()) {
      toast.error('Adicione uma nota de justificativa');
      return;
    }
    adjustMutation.mutate({
      variant_id: adjusting.variant_id,
      quantity_change: qtyChange,
      reason,
      notes,
    });
  }

  const REASON_ICONS: Record<string, React.ReactNode> = {
    receipt: <Plus className="h-3 w-3 text-green-700" />,
    sale: <Minus className="h-3 w-3 text-[var(--danger)]" />,
    loss: <X className="h-3 w-3 text-[var(--danger)]" />,
    correction: <Pencil className="h-3 w-3 text-ink-500" />,
    return: <Clock className="h-3 w-3 text-ink-500" />,
    damage: <AlertTriangle className="h-3 w-3 text-[var(--warning)]" />,
    manual_entry: <Plus className="h-3 w-3 text-green-700" />,
    manual_exit: <Minus className="h-3 w-3 text-[var(--danger)]" />,
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Estoque</h1>
          <p className="text-ink-500 text-sm">{meta?.total ?? items.length} itens</p>
        </div>
        <button
          onClick={() => {
            if (items.length === 0) return;
            const headers = ['SKU', 'Nome', 'Disponivel', 'Reservado', 'Total', 'Threshold', 'Status'];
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
          className="inline-flex items-center gap-2 px-3 py-2 border border-ink-200 rounded-xl text-sm text-ink-500 hover:text-green-700 hover:border-green-300 transition-all"
        >
          <Download className="h-4 w-4" /> Exportar CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6 items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-500" />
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
              ? 'bg-[var(--warning-tint)] text-[var(--warning)] border border-[var(--warning)]/20'
              : 'bg-white text-ink-500 border border-ink-200 hover:text-ink-950'
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          Estoque Baixo
        </button>
      </div>

      {/* Adjust Modal */}
      {adjusting && (
        <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50" onClick={() => { if (!adjustMutation.isPending) setAdjusting(null); }}>
          <div className="card-admin p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">Ajustar Estoque</h2>
            <div className="space-y-4">
              <div className="flex items-center gap-2 p-3 bg-ink-50 rounded-xl">
                <Package className="h-4 w-4 text-ink-500" />
                <div>
                  <p className="text-sm font-medium text-ink-950">{adjusting.name}</p>
                  <p className="text-xs text-ink-500 font-mono">SKU: {adjusting.sku}</p>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-sm text-ink-500">
                  Disponivel: <span className="text-ink-950 font-bold">{adjusting.available_quantity}</span>
                </p>
                <p className="text-sm text-ink-500">
                  Apos ajuste: <span className={`font-bold ${adjusting.available_quantity + qtyChange <= adjusting.low_stock_threshold && adjusting.low_stock_threshold > 0 ? 'text-[var(--warning)]' : 'text-green-700'}`}>
                    {adjusting.available_quantity + qtyChange}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setQtyChange(q => q - 1)}
                  className="p-3 bg-ink-100 hover:bg-ink-200 rounded-xl transition-colors text-ink-950"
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
                  className="p-3 bg-ink-100 hover:bg-ink-200 rounded-xl transition-colors text-ink-950"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Motivo</label>
                <select
                  className="input-admin w-full"
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                >
                  <optgroup label="Entradas">
                    <option value="receipt">Recebimento</option>
                    <option value="manual_entry">Entrada manual</option>
                    <option value="return">Devolucao</option>
                  </optgroup>
                  <optgroup label="Saidas">
                    <option value="sale">Venda</option>
                    <option value="manual_exit">Saida manual</option>
                    <option value="loss">Perda</option>
                    <option value="damage">Avariado</option>
                  </optgroup>
                  <optgroup label="Ajustes">
                    <option value="correction">Correcao</option>
                  </optgroup>
                </select>
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Nota de justificativa *</label>
                <textarea
                  className="input-admin w-full h-16 text-sm"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Descreva o motivo do ajuste..."
                />
              </div>
              <div className="flex gap-3 justify-end">
                <button onClick={() => setAdjusting(null)} className="btn-outline px-4 py-2 rounded-lg text-sm" disabled={adjustMutation.isPending}>Cancelar</button>
                <button onClick={handleAdjust} disabled={qtyChange === 0 || adjustMutation.isPending} className="btn-primary px-4 py-2 rounded-lg text-sm">
                  {adjustMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : `Ajustar (${qtyChange > 0 ? '+' : ''}${qtyChange})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* History Panel */}
      {historyItem && (
        <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50" onClick={() => setHistoryItem(null)}>
          <div className="card-admin p-6 w-full max-w-lg max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Historico de Ajustes</h2>
              <button onClick={() => setHistoryItem(null)} className="p-1 text-ink-500 hover:text-ink-950"><X className="h-5 w-5" /></button>
            </div>
            <div className="mb-4">
              <p className="text-sm text-ink-500">
                SKU: <span className="font-mono text-ink-950">{historyItem.sku}</span> — {historyItem.name}
              </p>
              {sparklineData?.data && sparklineData.data.length > 0 && (
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-[10px] text-ink-500">Estoque (7d):</span>
                  <StockChart
                    data={sparklineData.data}
                    threshold={historyItem.low_stock_threshold}
                    width={150}
                    height={32}
                  />
                </div>
              )}
            </div>
            {historyLoading ? (
              <div className="space-y-3 animate-pulse">
                {[1,2,3].map(i => <div key={i} className="h-12 bg-ink-50 rounded" />)}
              </div>
            ) : history.length === 0 ? (
              <div className="text-center py-8 text-ink-500">
                <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                Nenhum ajuste registrado
              </div>
            ) : (
              <div className="relative">
                {/* Timeline line */}
                <div className="absolute left-[15px] top-2 bottom-2 w-px bg-ink-200" />
                <div className="space-y-3 relative">
                  {history.map((adj) => (
                    <div key={adj.id} className="flex gap-3 pl-10 relative">
                      {/* Timeline dot */}
                      <div className={`absolute left-[11px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                        adj.quantity_change >= 0 ? 'bg-green-500' : 'bg-[var(--danger)]'
                      }`} />
                      <div className="flex-1 bg-ink-50 p-3 rounded-lg">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            {REASON_ICONS[adj.reason] || <Info className="h-3 w-3" />}
                            <span className="text-xs px-1.5 py-0.5 rounded bg-white text-ink-500 font-medium">
                              {REASON_LABELS[adj.reason] || adj.reason}
                            </span>
                          </div>
                          <span className={`text-sm font-semibold ${adj.quantity_change >= 0 ? 'text-green-700' : 'text-[var(--danger)]'}`}>
                            {adj.quantity_change >= 0 ? '+' : ''}{adj.quantity_change}
                          </span>
                        </div>
                        <div className="flex items-center justify-between mt-1.5">
                          <span className="text-[10px] text-ink-400 flex items-center gap-1">
                            <User className="h-2.5 w-2.5" />
                            {adj.user_email || 'Sistema'}
                          </span>
                          <span className="text-[10px] text-ink-400">
                            {new Date(adj.created_at).toLocaleString('pt-BR')}
                          </span>
                        </div>
                        {adj.notes && (
                          <p className="text-xs text-ink-600 mt-1.5 italic">"{adj.notes}"</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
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
              <tr className="border-b border-ink-200 text-left">
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">SKU</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Nome</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Disponivel</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Reservado</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Total</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Status</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Alerta</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Acoes</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={8}><SkeletonTable rows={5} columns={8} /></td></tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <AdminEmptyState
                      icon={<Warehouse className="h-12 w-12" />}
                      title="Nenhum item encontrado"
                      description="O estoque sera preenchido automaticamente com as variantes dos produtos."
                    />
                  </td>
                </tr>
              ) : (
                items.map(item => {
                  const isLow = item.available_quantity <= item.low_stock_threshold && item.low_stock_threshold > 0;
                  return (
                    <tr
                      key={item.id}
                      className={`border-b border-ink-200 hover:bg-ink-50 transition-colors ${
                        isLow ? 'bg-[var(--danger-tint)]' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <span className="font-mono text-sm text-green-700">{item.sku}</span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <div className="flex items-center gap-2">
                          {item.name}
                          {isLow && (
                            <span title="Estoque baixo">
                              <AlertTriangle className="h-3.5 w-3.5 text-[var(--danger)]" />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`font-semibold ${
                          item.available_quantity <= 0 ? 'text-[var(--danger)]' :
                          isLow ? 'text-[var(--warning)]' : 'text-green-700'
                        }`}>
                          {item.available_quantity}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-ink-500">{item.reserved_quantity}</td>
                      <td className="px-4 py-3 text-sm">{item.quantity}</td>
                      <td className="px-4 py-3">
                        {item.is_low_stock ? (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--warning-tint)] text-[var(--warning)] border border-[var(--warning)]/20 flex items-center gap-1 w-fit">
                            <AlertTriangle className="h-3 w-3" /> Baixo
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-green-50 text-green-700">OK</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {editingThreshold === item.variant_id ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              className="input-admin w-16 text-sm py-1 px-2 text-center"
                              value={thresholdInput}
                              onChange={e => {
                                const val = parseInt(e.target.value) || 0;
                                setThresholdInput(val);
                                handleThresholdSave(item.variant_id, val);
                              }}
                              min={0}
                              autoFocus
                            />
                            <button
                              onClick={() => { setEditingThreshold(null); debouncedThresholdSave({ variant_id: item.variant_id, threshold: thresholdInput }); }}
                              className="p-1 text-green-700 hover:bg-green-50 rounded"
                            >
                              <Save className="h-3 w-3" />
                            </button>
                            <button onClick={() => setEditingThreshold(null)} className="p-1 text-ink-500 hover:text-ink-950">
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => { setEditingThreshold(item.variant_id); setThresholdInput(item.low_stock_threshold); }}
                            className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-green-700 transition-colors group"
                            title="Editar alerta de estoque baixo"
                          >
                            {item.low_stock_threshold}
                            <Pencil className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => { setAdjusting(item); setQtyChange(0); setReason('receipt'); setNotes(''); }}
                            className="text-sm text-green-700 hover:underline"
                          >
                            Ajustar
                          </button>
                          <button
                            onClick={() => setHistoryItem(item)}
                            className="text-sm text-ink-500 hover:text-green-700"
                            title="Historico"
                          >
                            <Clock className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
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
            className="p-2 rounded-lg bg-white text-ink-500 hover:text-green-700 disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm text-ink-500">
            Pagina {page} de {totalPages}
          </span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="p-2 rounded-lg bg-white text-ink-500 hover:text-green-700 disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
