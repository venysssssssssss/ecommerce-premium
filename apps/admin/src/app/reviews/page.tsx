'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Star, Check, X, MessageSquare, Trash2, ChevronLeft, ChevronRight, Reply, Send, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/hooks/usePermission';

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
  admin_reply?: string;
  admin_reply_at?: string;
  admin_reply_by?: string;
}

export default function ReviewsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [page, setPage] = useState(1);
  const [respondingTo, setRespondingTo] = useState<string | null>(null);
  const [responseText, setResponseText] = useState('');

  const isApprovedParam = tab === 'all' ? undefined : tab === 'pending' ? false : tab === 'approved' ? true : false;

  const { data, isLoading } = useQuery({
    queryKey: ['admin-reviews', tab, search, page],
    queryFn: () => api.get<{ data: Review[]; meta: { total: number; page: number } }>('/admin/reviews', {
      page, per_page: 20,
      ...(isApprovedParam !== undefined ? { is_approved: isApprovedParam } : {}),
      ...(search ? { search } : {}),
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

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/reviews/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-reviews'] });
      toast.success('Review excluído');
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

  function renderStars(rating: number) {
    return (
      <div className="flex gap-0.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star key={i} className={`h-3 w-3 ${i < rating ? 'fill-gold text-gold' : 'text-premium-muted/30'}`} />
        ))}
      </div>
    );
  }

  function handleReply(reviewId: string) {
    if (!responseText.trim()) return;
    replyMutation.mutate({ id: reviewId, reply: responseText.trim() });
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Reviews</h1>
          <p className="text-premium-muted text-sm">{total} reviews</p>
        </div>
      </div>

      {/* Tab filters */}
      <div className="flex gap-2 mb-4">
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => { setTab(t.key); setPage(1); }}
            className={`text-sm px-4 py-2 rounded-lg transition-colors ${
              tab === t.key ? 'bg-gold/10 text-gold border border-gold/20' : 'text-premium-muted hover:text-white border border-transparent'
            }`}
          >
            {t.label}
          </button>
        ))}
        <div className="relative ml-auto max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
          <input
            placeholder="Buscar..."
            className="input-admin pl-10 w-full"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      <div className="card-admin overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Produto</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Cliente</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Nota</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Comentário</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Data</th>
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
              ) : reviews.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-premium-muted">
                    <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" /> Nenhuma review encontrada
                  </td>
                </tr>
              ) : (
                reviews.map(r => (
                  <>
                    <tr key={r.id} className="border-b border-border hover:bg-surface/50 transition-colors text-sm">
                      <td className="px-4 py-3 font-medium max-w-[150px] truncate">{r.product_name || 'Produto'}</td>
                      <td className="px-4 py-3 text-premium-muted">{r.user_name || 'Anônimo'}</td>
                      <td className="px-4 py-3">{renderStars(r.rating)}</td>
                      <td className="px-4 py-3 max-w-[250px]">
                        <p className="font-medium text-xs">{r.title}</p>
                        <p className="text-premium-muted text-xs line-clamp-2 mt-0.5">{r.comment}</p>
                        {/* Admin reply display */}
                        {r.admin_reply && (
                          <div className="mt-2 pl-3 border-l-2 border-gold/30 bg-gold/5 rounded-r-lg p-2">
                            <p className="text-xs text-gold font-medium flex items-center gap-1">
                              <Reply className="h-3 w-3" /> Resposta da loja
                            </p>
                            <p className="text-xs text-premium-muted mt-0.5">{r.admin_reply}</p>
                            {r.admin_reply_at && (
                              <p className="text-[10px] text-premium-muted/50 mt-1">
                                {new Date(r.admin_reply_at).toLocaleDateString('pt-BR')}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-premium-muted">
                        {new Date(r.created_at).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          r.is_approved ? 'bg-green-500/10 text-green-400' : 'bg-yellow-500/10 text-yellow-400'
                        }`}>
                          {r.is_approved ? 'Aprovado' : 'Pendente'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {!r.is_approved && (
                            <button
                              onClick={() => approveMutation.mutate({ id: r.id, approved: true })}
                              className="p-1.5 text-premium-muted hover:text-green-400 transition-colors"
                              title="Aprovar"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          )}
                          {r.is_approved && (
                            <button
                              onClick={() => approveMutation.mutate({ id: r.id, approved: false })}
                              className="p-1.5 text-premium-muted hover:text-yellow-400 transition-colors"
                              title="Rejeitar"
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
                              className={`p-1.5 transition-colors ${respondingTo === r.id ? 'text-gold' : 'text-premium-muted hover:text-gold'}`}
                              title="Responder"
                            >
                              <Reply className="h-4 w-4" />
                            </button>
                          </PermissionGate>
                          <button
                            onClick={() => { if (confirm('Excluir review?')) deleteMutation.mutate(r.id); }}
                            className="p-1.5 text-premium-muted hover:text-red-400 transition-colors"
                            title="Excluir"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {/* Inline reply form */}
                    {respondingTo === r.id && (
                      <tr key={`${r.id}-reply`} className="bg-surface/30">
                        <td colSpan={7} className="px-4 py-3">
                          <div className="flex items-start gap-3 max-w-2xl">
                            <Reply className="h-4 w-4 text-gold mt-2.5 flex-shrink-0" />
                            <div className="flex-1">
                              <textarea
                                value={responseText}
                                onChange={e => setResponseText(e.target.value)}
                                placeholder="Escreva sua resposta pública ao cliente..."
                                className="input-admin w-full h-20 resize-none text-sm"
                                autoFocus
                              />
                              <div className="flex justify-end gap-2 mt-2">
                                <button
                                  onClick={() => { setRespondingTo(null); setResponseText(''); }}
                                  className="text-xs text-premium-muted hover:text-white px-3 py-1.5 rounded-lg transition-colors"
                                >
                                  Cancelar
                                </button>
                                <button
                                  onClick={() => handleReply(r.id)}
                                  disabled={!responseText.trim() || replyMutation.isPending}
                                  className="inline-flex items-center gap-1.5 text-xs bg-gold text-surface-black px-3 py-1.5 rounded-lg font-medium hover:shadow-gold transition-all disabled:opacity-50"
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
    </div>
  );
}
