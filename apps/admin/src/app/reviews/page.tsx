'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Star, Check, X, MessageSquare, Trash2, ChevronLeft, ChevronRight, Reply, Send, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/hooks/usePermission';
import { SkeletonTable } from '@/components/ui/Skeletons';
import { AdminEmptyState } from '@/components/ui/AdminEmptyState';
import { StatusBadge } from '@fastshopping/ui';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

interface Review {
  id: string;
  product_id: string;
  user_id: string;
  user_name: string;
  rating: number;
  title: string;
  comment: string;
  is_approved: boolean;
  created_at: string;
  product_name?: string;
  product_image_url?: string;
  admin_reply?: string;
  admin_reply_at?: string;
  admin_reply_by?: string;
}

// SVG gold star (#F5C518) with half-star support
function StarRating({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <div className="flex gap-0.5" aria-label={`${rating} de 5 estrelas`}>
      {Array.from({ length: 5 }).map((_, i) => {
        const filled = rating >= i + 1;
        const half = !filled && rating >= i + 0.5;
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
            <defs>
              <linearGradient id={`half-${i}`}>
                <stop offset="50%" stopColor="#F5C518" />
                <stop offset="50%" stopColor="#E5E5EA" />
              </linearGradient>
            </defs>
            <path
              d="M10 1l2.39 4.84L18 6.92l-4 4.12.95 5.96L10 14.28l-4.95 2.72.95-5.96L2 6.92l5.61-.08L10 1z"
              fill={
                filled ? '#F5C518' : half ? `url(#half-${i})` : '#E5E5EA'
              }
              stroke={filled || half ? '#E6B800' : '#C9C9D1'}
              strokeWidth="0.5"
            />
          </svg>
        );
      })}
    </div>
  );
}

// Star filter buttons
const RATING_FILTERS = [
  { value: '', label: 'Todas' },
  { value: '5', label: '5 estrelas', stars: 5 },
  { value: '4', label: '4 estrelas', stars: 4 },
  { value: '3', label: '3 estrelas', stars: 3 },
  { value: '2', label: '2 estrelas', stars: 2 },
  { value: '1', label: '1 estrela', stars: 1 },
];

export default function ReviewsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [page, setPage] = useState(1);
  const [respondingTo, setRespondingTo] = useState<string | null>(null);
  const [responseText, setResponseText] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [ratingFilter, setRatingFilter] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [bulkConfirm, setBulkConfirm] = useState<'approve' | 'reject' | null>(null);

  const isApprovedParam = tab === 'all' ? undefined : tab === 'pending' ? false : tab === 'approved' ? true : false;

  const { data, isLoading } = useQuery({
    queryKey: ['admin-reviews', tab, search, page, ratingFilter, productFilter],
    queryFn: () => api.get<{ data: Review[]; meta: { total: number; page: number } }>('/admin/reviews', {
      page, per_page: 20,
      ...(isApprovedParam !== undefined ? { is_approved: isApprovedParam } : {}),
      ...(search ? { search } : {}),
      ...(ratingFilter ? { rating: ratingFilter } : {}),
      ...(productFilter ? { product_name: productFilter } : {}),
    }),
  });

  const reviews = data?.data || [];
  const total = data?.meta?.total || 0;
  const pages = Math.ceil(total / 20);

  const approveMutation = useMutation({
    mutationFn: ({ id, approved }: { id: string; approved: boolean }) =>
      api.patch(`/admin/reviews/${id}`, { is_approved: approved }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-reviews'] });
      toast.success('Status do review atualizado');
    },
  });

  const bulkApproveMutation = useMutation({
    mutationFn: async ({ ids, approved }: { ids: string[]; approved: boolean }) => {
      for (const id of ids) {
        await api.patch(`/admin/reviews/${id}`, { is_approved: approved });
      }
    },
    onSuccess: (_d, vars) => {
      toast.success(`${vars.ids.length} review(s) ${vars.approved ? 'aprovado(s)' : 'rejeitado(s)'}`);
      qc.invalidateQueries({ queryKey: ['admin-reviews'] });
      setSelectedIds(new Set());
      setBulkConfirm(null);
    },
    onError: (err: Error) => toast.error('Erro em massa: ' + err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/reviews/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-reviews'] });
      toast.success('Review excluido');
    },
  });

  const replyMutation = useMutation({
    mutationFn: ({ id, reply }: { id: string; reply: string }) =>
      api.post(`/admin/reviews/${id}/reply`, { reply }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-reviews'] });
      toast.success('Resposta enviada com sucesso');
      setRespondingTo(null);
      setResponseText('');
    },
    onError: (err: Error) => toast.error('Erro ao responder: ' + err.message),
  });

  const tabs = [
    { key: 'all' as const, label: 'Todos' },
    { key: 'pending' as const, label: 'Pendentes' },
    { key: 'approved' as const, label: 'Aprovados' },
    { key: 'rejected' as const, label: 'Rejeitados' },
  ];

  function handleReply(reviewId: string) {
    if (!responseText.trim()) return;
    replyMutation.mutate({ id: reviewId, reply: responseText.trim() });
  }

  function toggleSelect(id: string) {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selectedIds.size === reviews.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(reviews.map(r => r.id)));
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Reviews</h1>
          <p className="text-ink-500 text-sm">{total} reviews</p>
        </div>
      </div>

      {/* Tab filters */}
      <div className="flex flex-wrap gap-2 mb-4 items-center">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => { setTab(t.key); setPage(1); }}
            className={`text-sm px-4 py-2 rounded-lg transition-colors ${
              tab === t.key ? 'bg-green-50 text-green-700 border border-green-200' : 'text-ink-500 hover:text-ink-950 border border-transparent'
            }`}
          >
            {t.label}
          </button>
        ))}

        {/* Rating filters */}
        <div className="border-l border-ink-200 pl-2 flex gap-1">
          {RATING_FILTERS.map(rf => (
            <button
              key={rf.value}
              onClick={() => { setRatingFilter(rf.value); setPage(1); }}
              className={`text-xs px-2.5 py-1.5 rounded-lg transition-colors ${
                ratingFilter === rf.value ? 'bg-yellow-50 text-yellow-700 border border-yellow-200' : 'text-ink-500 hover:text-ink-950 border border-transparent'
              }`}
            >
              {rf.label}
            </button>
          ))}
        </div>

        <div className="relative ml-auto max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-500" />
          <input
            placeholder="Buscar por produto..."
            className="input-admin pl-10 w-full"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      {/* Bulk actions */}
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-4 px-4 py-2 bg-green-50/60 border border-green-200 rounded-xl">
          <span className="text-sm text-green-700 font-medium">{selectedIds.size} selecionado(s)</span>
          <button onClick={() => setSelectedIds(new Set())} className="text-xs text-ink-500 hover:text-ink-950">Limpar</button>
          <div className="flex-1" />
          <button
            onClick={() => setBulkConfirm('approve')}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-50 text-green-700 border border-green-200 rounded-lg text-xs font-semibold hover:bg-green-100 transition-all"
          >
            <Check className="h-3.5 w-3.5" /> Aprovar selecionados
          </button>
          <button
            onClick={() => setBulkConfirm('reject')}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg text-xs font-semibold hover:bg-amber-100 transition-all"
          >
            <X className="h-3.5 w-3.5" /> Rejeitar selecionados
          </button>
        </div>
      )}

      {isLoading ? (
        <SkeletonTable rows={5} columns={8} />
      ) : reviews.length === 0 ? (
        <div className="card-admin overflow-hidden">
          <AdminEmptyState
            icon={<MessageSquare className="h-12 w-12" />}
            title="Nenhuma review encontrada"
            description="As avaliacoes dos clientes aparecerao aqui."
          />
        </div>
      ) : (
        <div className="card-admin overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-ink-200 text-left">
                  <th className="px-3 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={selectedIds.size > 0 && selectedIds.size === reviews.length}
                      onChange={toggleAll}
                      className="rounded"
                    />
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Produto</th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Cliente</th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Nota</th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Comentario</th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Data</th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Status</th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Acoes</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map(r => (
                  <>
                    <tr key={r.id} className="border-b border-ink-200 hover:bg-ink-50 transition-colors text-sm">
                      <td className="px-3 py-3" onClick={e => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(r.id)}
                          onChange={() => toggleSelect(r.id)}
                          className="rounded"
                        />
                      </td>
                      <td className="px-4 py-3 font-medium max-w-[150px] truncate">
                        {r.product_image_url && (
                          <img src={r.product_image_url} alt="" className="w-6 h-6 rounded inline-block mr-1.5 object-cover align-middle" />
                        )}
                        {r.product_name || 'Produto'}
                      </td>
                      <td className="px-4 py-3 text-ink-500">{r.user_name || 'Anonimo'}</td>
                      <td className="px-4 py-3">
                        <StarRating rating={r.rating} size={14} />
                      </td>
                      <td className="px-4 py-3 max-w-[250px]">
                        <p className="font-medium text-xs">{r.title}</p>
                        <p className="text-ink-500 text-xs line-clamp-2 mt-0.5">{r.comment}</p>
                        {/* Admin reply display */}
                        {r.admin_reply && (
                          <div className="mt-2 pl-3 border-l-2 border-green-300 bg-green-50/60 rounded-r-lg p-2">
                            <p className="text-xs text-green-700 font-medium flex items-center gap-1">
                              <Reply className="h-3 w-3" /> Resposta da loja
                            </p>
                            <p className="text-xs text-ink-500 mt-0.5">{r.admin_reply}</p>
                            {r.admin_reply_at && (
                              <p className="text-[10px] text-ink-400 mt-1">
                                {new Date(r.admin_reply_at).toLocaleDateString('pt-BR')}
                                {r.admin_reply_by && ` por ${r.admin_reply_by}`}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-500">
                        {new Date(r.created_at).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge variant={r.is_approved ? 'success' : 'warning'} showDot>
                          {r.is_approved ? 'Aprovado' : 'Pendente'}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {!r.is_approved && (
                            <button
                              onClick={() => approveMutation.mutate({ id: r.id, approved: true })}
                              className="p-1.5 text-ink-500 hover:text-green-700 transition-colors"
                              title="Aprovar"
                              aria-label="Aprovar review"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          )}
                          {r.is_approved && (
                            <button
                              onClick={() => approveMutation.mutate({ id: r.id, approved: false })}
                              className="p-1.5 text-ink-500 hover:text-[#A66A00] transition-colors"
                              title="Rejeitar"
                              aria-label="Rejeitar review"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          )}
                          <PermissionGate permission="manage_reviews">
                            <button
                              onClick={() => {
                                setRespondingTo(respondingTo === r.id ? null : r.id);
                                setResponseText(r.admin_reply || '');
                              }}
                              className={`p-1.5 transition-colors ${respondingTo === r.id ? 'text-green-700' : 'text-ink-500 hover:text-green-700'}`}
                              title="Responder"
                              aria-label="Responder ao review"
                            >
                              <Reply className="h-4 w-4" />
                            </button>
                          </PermissionGate>
                          <button
                            onClick={() => { if (confirm('Excluir review?')) deleteMutation.mutate(r.id); }}
                            className="p-1.5 text-ink-500 hover:text-[var(--danger)] transition-colors"
                            title="Excluir"
                            aria-label="Excluir review"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {/* Inline reply form */}
                    {respondingTo === r.id && (
                      <tr key={`${r.id}-reply`} className="bg-ink-50">
                        <td colSpan={8} className="px-4 py-3">
                          <div className="flex items-start gap-3 max-w-2xl">
                            <Reply className="h-4 w-4 text-green-700 mt-2.5 flex-shrink-0" />
                            <div className="flex-1">
                              <textarea
                                value={responseText}
                                onChange={e => setResponseText(e.target.value)}
                                placeholder="Escreva sua resposta publica ao cliente..."
                                className="input-admin w-full h-20 resize-none text-sm"
                                autoFocus
                              />
                              <div className="flex justify-end gap-2 mt-2">
                                <button
                                  onClick={() => { setRespondingTo(null); setResponseText(''); }}
                                  className="text-xs text-ink-500 hover:text-ink-950 px-3 py-1.5 rounded-lg transition-colors"
                                >
                                  Cancelar
                                </button>
                                <button
                                  onClick={() => handleReply(r.id)}
                                  disabled={!responseText.trim() || replyMutation.isPending}
                                  className="inline-flex items-center gap-1.5 text-xs bg-accent text-ink-950 px-3 py-1.5 rounded-lg font-medium hover:shadow-md transition-all disabled:opacity-50"
                                >
                                  {replyMutation.isPending ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Send className="h-3 w-3" />
                                  )}
                                  Enviar Resposta
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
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
      )}

      {/* Bulk approve/reject confirm */}
      <ConfirmModal
        open={bulkConfirm !== null}
        title={bulkConfirm === 'approve' ? 'Aprovar reviews selecionadas' : 'Rejeitar reviews selecionadas'}
        description={`Tem certeza que deseja ${bulkConfirm === 'approve' ? 'aprovar' : 'rejeitar'} ${selectedIds.size} review(s)?`}
        variant={bulkConfirm === 'reject' ? 'warning' : 'default'}
        confirmLabel={bulkConfirm === 'approve' ? 'Sim, aprovar' : 'Sim, rejeitar'}
        loading={bulkApproveMutation.isPending}
        onConfirm={() => {
          if (bulkConfirm) {
            bulkApproveMutation.mutate({ ids: Array.from(selectedIds), approved: bulkConfirm === 'approve' });
          }
        }}
        onCancel={() => setBulkConfirm(null)}
      />
    </div>
  );
}
