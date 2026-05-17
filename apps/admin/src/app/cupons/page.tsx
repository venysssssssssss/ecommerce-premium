'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag, Pencil, Trash2, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

interface Coupon {
  id: string;
  promotion_name: string;
  coupon_code: string;
  type: string;
  discount_value: string;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  usage_limit_total: number;
  usage_count: number;
}

const typeLabels: Record<string, string> = {
  percentage_discount: 'Desconto %',
  fixed_discount: 'Valor Fixo',
  free_shipping: 'Frete Grátis',
};

export default function CuponsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [preview, setPreview] = useState<{ subtotal: number; discount: number; final: number } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-coupons', search, page],
    queryFn: () => api.get<{ data: Coupon[]; meta: { total: number; page: number } }>('/admin/coupons', { search, page, per_page: 20 }),
  });

  const coupons = data?.data || [];
  const total = data?.meta?.total || 0;
  const pages = Math.ceil(total / 20);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/promotions/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-coupons'] }),
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Cupons</h1>
          <p className="text-premium-muted text-sm">{total} cupons</p>
        </div>
        <a
          href="/cupons/novo"
          className="inline-flex items-center gap-2 bg-gold text-surface-black px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all"
        >
          <Plus className="h-4 w-4" /> Novo Cupom
        </a>
      </div>

      <div className="relative max-w-xs mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
        <input
          placeholder="Buscar por código..."
          className="input-admin pl-10 w-full"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
        />
      </div>

      <div className="card-admin overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Código</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Tipo</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Valor</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Uso</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Promoção</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Vigência</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Status</th>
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
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-premium-muted">
                    <Tag className="h-8 w-8 mx-auto mb-2 opacity-50" /> Nenhum cupom encontrado
                  </td>
                </tr>
              ) : (
                coupons.map(c => (
                  <tr key={c.id} className="border-b border-border hover:bg-surface/50 transition-colors text-sm">
                    <td className="px-4 py-3">
                      <code className="font-mono text-gold font-medium">{c.coupon_code}</code>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/20">
                        {typeLabels[c.type] || c.type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {c.type === 'percentage_discount' ? `${c.discount_value}%` : `R$ ${Number(c.discount_value).toFixed(2)}`}
                    </td>
                    <td className="px-4 py-3">
                      {c.usage_count}{c.usage_limit_total ? ` / ${c.usage_limit_total}` : ''}
                    </td>
                    <td className="px-4 py-3 text-xs text-premium-muted max-w-[150px] truncate">
                      {c.promotion_name || '-'}
                    </td>
                    <td className="px-4 py-3 text-xs text-premium-muted">
                      {c.starts_at ? new Date(c.starts_at).toLocaleDateString('pt-BR') : '—'} — {c.ends_at ? new Date(c.ends_at).toLocaleDateString('pt-BR') : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${c.is_active ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                        {c.is_active ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => setEditing(c)} className="p-1.5 text-premium-muted hover:text-gold" title="Editar">
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button onClick={() => setDeleteTarget(c.id)} className="p-1.5 text-premium-muted hover:text-red-400" title="Excluir" aria-label="Excluir cupom">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {pages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <span className="text-xs text-premium-muted">Página {page} de {pages}</span>
            <div className="flex gap-1">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-1.5 rounded text-premium-muted hover:text-white disabled:opacity-30">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages} className="p-1.5 rounded text-premium-muted hover:text-white disabled:opacity-30">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Excluir cupom"
        description="Tem certeza que deseja excluir este cupom? Esta ação é irreversível."
        variant="danger"
        confirmLabel="Sim, excluir"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
