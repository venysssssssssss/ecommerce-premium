'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag, Pencil, Trash2, Search, ChevronLeft, ChevronRight, Copy, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { StatusBadge } from '@fastshopping/ui';
import Link from 'next/link';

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
  free_shipping: 'Frete Gratis',
};

function UsageProgressBar({ used, total }: { used: number; total: number }) {
  if (!total || total <= 0) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs font-mono text-ink-500">{used}</span>
        <div className="w-16 h-1.5 rounded-full bg-ink-100 overflow-hidden">
          <div className="h-full bg-green-500 rounded-full" style={{ width: '100%' }} />
        </div>
      </div>
    );
  }
  const pct = Math.min(100, (used / total) * 100);
  const color = pct >= 90 ? 'bg-[var(--danger)]' : pct >= 70 ? 'bg-[var(--warning)]' : 'bg-green-500';
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-mono text-ink-500">{used}/{total}</span>
      <div className="w-16 h-1.5 rounded-full bg-ink-100 overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[10px] text-ink-400">{Math.round(pct)}%</span>
    </div>
  );
}

function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  async function handleCopy(e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* noop */ }
  }
  return (
    <button
      onClick={handleCopy}
      className="p-1 text-ink-400 hover:text-green-700 transition-colors inline-flex"
      title={copied ? 'Copiado!' : 'Copiar codigo'}
      aria-label={`Copiar codigo ${code}`}
    >
      {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-green-700" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

export default function CuponsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Coupon | null>(null);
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
          <p className="text-ink-500 text-sm">{total} cupons</p>
        </div>
        <Link
          href="/cupons/novo"
          className="inline-flex items-center gap-2 bg-accent text-ink-950 px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-md transition-all"
        >
          <Plus className="h-4 w-4" /> Novo Cupom
        </Link>
      </div>

      <div className="relative max-w-xs mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-500" />
        <input
          placeholder="Buscar por codigo..."
          className="input-admin pl-10 w-full"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
        />
      </div>

      <div className="card-admin overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-ink-200 text-left">
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Codigo</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Tipo</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Valor</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Uso</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Promocao</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Vigencia</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Status</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Acoes</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-ink-200 animate-pulse">
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="px-4 py-4"><div className="h-4 bg-white rounded w-16" /></td>
                    ))}
                  </tr>
                ))
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-ink-500">
                    <Tag className="h-8 w-8 mx-auto mb-2 opacity-50" /> Nenhum cupom encontrado
                  </td>
                </tr>
              ) : (
                coupons.map(c => (
                  <tr key={c.id} className="border-b border-ink-200 hover:bg-ink-50 transition-colors text-sm">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <code className="font-mono text-green-700 font-medium">{c.coupon_code}</code>
                        <CopyCodeButton code={c.coupon_code} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200">
                        {typeLabels[c.type] || c.type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {c.type === 'percentage_discount' ? `${c.discount_value}%` : `R$ ${Number(c.discount_value).toFixed(2)}`}
                    </td>
                    <td className="px-4 py-3">
                      <UsageProgressBar used={c.usage_count} total={c.usage_limit_total} />
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-500 max-w-[150px] truncate">
                      {c.promotion_name || '-'}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-500">
                      {c.starts_at ? new Date(c.starts_at).toLocaleDateString('pt-BR') : '—'} — {c.ends_at ? new Date(c.ends_at).toLocaleDateString('pt-BR') : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge variant={c.is_active ? 'success' : 'danger'} showDot>
                        {c.is_active ? 'Ativo' : 'Inativo'}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <Link href={`/cupons/novo?edit=${c.id}`} className="p-1.5 text-ink-500 hover:text-green-700" title="Editar">
                          <Pencil className="h-4 w-4" />
                        </Link>
                        <button onClick={() => setDeleteTarget(c.id)} className="p-1.5 text-ink-500 hover:text-[var(--danger)]" title="Excluir" aria-label="Excluir cupom">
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
          <div className="flex items-center justify-between px-4 py-3 border-t border-ink-200">
            <span className="text-xs text-ink-500">Pagina {page} de {pages}</span>
            <div className="flex gap-1">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-1.5 rounded text-ink-500 hover:text-ink-950 disabled:opacity-30">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages} className="p-1.5 rounded text-ink-500 hover:text-ink-950 disabled:opacity-30">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Excluir cupom"
        description="Tem certeza que deseja excluir este cupom? Esta acao e irreversivel."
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
