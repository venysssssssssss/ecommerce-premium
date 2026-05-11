'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Package, Pencil, Archive, Search, Trash2, CheckSquare, X } from 'lucide-react';
import { api } from '@/lib/api';
import type { ListResponse, AdminProductListItem } from '@thuram/types';

const statusLabels: Record<string, { label: string; className: string; dot: string }> = {
  draft: { label: 'Rascunho', className: 'badge-warning', dot: 'status-warning' },
  published: { label: 'Publicado', className: 'badge-success', dot: 'status-active' },
  archived: { label: 'Arquivado', className: 'badge-danger', dot: 'status-error' },
};

export default function AdminProductsPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const { data, isLoading } = useQuery<ListResponse<AdminProductListItem>>({
    queryKey: ['admin-products', search, status],
    queryFn: () =>
      api.get('/admin/products', {
        per_page: 50,
        search: search || undefined,
        status: status || undefined,
      }),
  });

  const products = data?.data || [];

  const archiveMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/admin/products/${id}`, { status: 'archived' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-products'] });
    },
  });

  const bulkArchiveMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const results = [];
      for (const id of ids) {
        results.push(await api.patch(`/admin/products/${id}`, { status: 'archived' }));
      }
      return results;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      setSelected(new Set());
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const results = [];
      for (const id of ids) {
        results.push(await api.delete(`/admin/products/${id}`));
      }
      return results;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      setSelected(new Set());
    },
  });

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selected.size === products.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(products.map((p: any) => p.id)));
    }
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Produtos</h1>
          <p className="text-premium-muted text-sm">
            {data?.meta?.total ?? 0} produtos cadastrados
          </p>
        </div>
        <Link
          href="/produtos/novo"
          className="inline-flex items-center gap-2 bg-gold text-surface-black px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all"
        >
          <Plus className="h-4 w-4" />
          Novo Produto
        </Link>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
          <input
            placeholder="Buscar produtos..."
            className="input-admin pl-10 w-full"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-admin"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Todos os status</option>
          <option value="draft">Rascunho</option>
          <option value="published">Publicado</option>
          <option value="archived">Arquivado</option>
        </select>
      </div>

      {/* Bulk Actions Toolbar */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 mb-4 px-4 py-2 bg-gold/5 border border-gold/20 rounded-xl">
          <span className="text-sm text-gold font-medium">{selected.size} selecionado(s)</span>
          <button
            onClick={toggleAll}
            className="text-xs text-premium-muted hover:text-premium-text transition-colors flex items-center gap-1"
          >
            <X className="h-3 w-3" /> Limpar
          </button>
          <div className="flex-1" />
          <button
            onClick={() => bulkArchiveMutation.mutate(Array.from(selected))}
            disabled={bulkArchiveMutation.isPending}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 rounded-lg text-xs font-semibold hover:bg-yellow-500/20 transition-all disabled:opacity-50"
          >
            <Archive className="h-3 w-3" />
            Arquivar em massa
          </button>
          <button
            onClick={() => {
              if (confirm(`Excluir ${selected.size} produto(s)?`)) {
                bulkDeleteMutation.mutate(Array.from(selected));
              }
            }}
            disabled={bulkDeleteMutation.isPending}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-500/10 text-red-400 border border-red-500/20 rounded-lg text-xs font-semibold hover:bg-red-500/20 transition-all disabled:opacity-50"
          >
            <Trash2 className="h-3 w-3" />
            Excluir em massa
          </button>
        </div>
      )}

      {/* Table */}
      <div className="card-admin overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-3 w-10">
                  <button onClick={toggleAll} className="text-premium-muted hover:text-gold transition-colors">
                    <CheckSquare className="h-4 w-4" />
                  </button>
                </th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">
                  Produto
                </th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">
                  Status
                </th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">
                  Preço
                </th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">
                  Estoque
                </th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-border animate-pulse">
                    <td className="px-4 py-4"><div className="h-5 w-5 bg-surface rounded" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-surface rounded w-48" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-surface rounded w-20" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-surface rounded w-20" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-surface rounded w-16" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-surface rounded w-16" /></td>
                  </tr>
                ))
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-premium-muted">
                    <Package className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    Nenhum produto encontrado
                  </td>
                </tr>
              ) : (
                products.map((product: any) => {
                  const st = statusLabels[product.status] || statusLabels.draft;
                  const isSel = selected.has(product.id);
                  return (
                    <tr
                      key={product.id}
                      className={`border-b border-border hover:bg-surface/50 transition-all duration-150 ${
                        isSel ? 'bg-gold/5' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <button
                          onClick={() => toggleSelect(product.id)}
                          className={`transition-colors ${
                            isSel ? 'text-gold' : 'text-premium-muted hover:text-gold'
                          }`}
                        >
                          <CheckSquare className="h-4 w-4" />
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div>
                          <p className="font-medium text-premium-text">{product.name}</p>
                          <p className="text-xs text-premium-muted">
                            {product.brand && `${product.brand.name} · `}
                            {product.category && `${product.category.name}`}
                            {product.variant_count > 0 && ` · ${product.variant_count} variantes`}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`status-dot ${st.dot}`} />
                          <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                            product.status === 'published'
                              ? 'bg-green-500/10 text-green-400 border border-green-500/20'
                              : product.status === 'draft'
                              ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                              : 'bg-red-500/10 text-red-400 border border-red-500/20'
                          }`}>
                            {st.label}
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-gold font-medium">
                          R$ {product.min_price.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={product.total_stock === 0 ? 'text-red-400' : 'text-premium-text'}>
                          {product.total_stock}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <button
                            className="p-2 text-premium-muted hover:text-gold transition-colors"
                            title="Editar"
                            onClick={() => router.push(`/produtos/${product.id}`)}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            className="p-2 text-premium-muted hover:text-red-400 transition-colors"
                            title="Arquivar"
                            onClick={() => archiveMutation.mutate(product.id)}
                            disabled={product.status === 'archived'}
                          >
                            <Archive className="h-4 w-4" />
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
    </div>
  );
}
