'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Warehouse, AlertTriangle, Plus, Minus } from 'lucide-react';
import { api } from '@/lib/api';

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

export default function EstoquePage() {
  const qc = useQueryClient();
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [adjusting, setAdjusting] = useState<InventoryLevel | null>(null);
  const [qtyChange, setQtyChange] = useState(0);
  const [reason, setReason] = useState('Manual adjustment');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-inventory', lowStockOnly],
    queryFn: () => api.get<{ data: InventoryLevel[] }>('/admin/inventory', {
      per_page: 100,
      low_stock_only: lowStockOnly,
    }),
    refetchInterval: 30000,
  });

  const items = data?.data || [];

  const adjustMutation = useMutation({
    mutationFn: (body: any) => api.post('/admin/inventory/adjustments', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-inventory'] }); setAdjusting(null); },
  });

  function handleAdjust() {
    if (!adjusting || qtyChange === 0) return;
    adjustMutation.mutate({
      variant_id: adjusting.variant_id,
      quantity_change: qtyChange,
      reason,
    });
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Estoque</h1>
          <p className="text-premium-muted text-sm">{items.length} itens</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-6">
        <button
          onClick={() => setLowStockOnly(!lowStockOnly)}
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
                <input className="input-admin w-full" value={reason}
                  onChange={e => setReason(e.target.value)} />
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
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Ações</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-border animate-pulse">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="px-4 py-4"><div className="h-4 bg-surface rounded w-16" /></td>
                    ))}
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-premium-muted">
                    <Warehouse className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    Nenhum item encontrado
                  </td>
                </tr>
              ) : (
                items.map(item => (
                  <tr key={item.id} className="border-b border-border hover:bg-surface/50 transition-colors">
                    <td className="px-4 py-3">
                      <span className="font-mono text-sm text-gold">{item.sku}</span>
                    </td>
                    <td className="px-4 py-3 text-sm">{item.name}</td>
                    <td className="px-4 py-3">
                      <span className={`font-semibold ${item.available_quantity <= 0 ? 'text-red-400' : 'text-green-400'}`}>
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
                      <button
                        onClick={() => { setAdjusting(item); setQtyChange(0); }}
                        className="text-sm text-gold hover:underline"
                      >
                        Ajustar
                      </button>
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
