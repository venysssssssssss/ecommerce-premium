'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Package, Pencil, Archive, Trash2, CheckSquare, X } from 'lucide-react';
import { api } from '@/lib/api';
import { StatusBadge, EmptyState, ErrorState, DataToolbar, useDebounce } from '@thuram/ui';
import type { ListResponse, AdminProductListItem, ProductStatus } from '@thuram/types';

const statusVariantMap: Record<string, 'warning' | 'success' | 'danger'> = {
  draft: 'warning',
  published: 'success',
  archived: 'danger',
};

const statusLabelMap: Record<string, string> = {
  draft: 'Rascunho',
  published: 'Publicado',
  archived: 'Arquivado',
};

export default function AdminProductsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();

  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const debouncedSearch = useDebounce(searchInput, 300);
  const status = searchParams.get('status') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);

  const [selected, setSelected] = useState<Set<string>>(new Set());

  function updateParams(updates: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });
    router.replace(`/produtos?${params.toString()}`, { scroll: false });
  }

  const { data, isLoading, error, refetch } = useQuery<ListResponse<AdminProductListItem>>({
    queryKey: ['admin-products', debouncedSearch, status, page],
    queryFn: () =>
      api.get('/admin/products', {
        per_page: 50,
        page,
        search: debouncedSearch || undefined,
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
      // NOTE: Contract for bulk endpoint: POST /admin/products/bulk { action: "archive", ids: string[] }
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
      setSelected(new Set(products.map((p) => p.id)));
    }
  }

  if (error) {
    return (
      <ErrorState
        title="Erro ao carregar produtos"
        message={(error as Error).message || 'Falha ao buscar produtos'}
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Produtos</h1>
          <p className="text-[#A0A0A0] text-sm">
            {data?.meta?.total ?? 0} produtos cadastrados
          </p>
        </div>
        <Link
          href="/produtos/novo"
          className="inline-flex items-center gap-2 bg-gold text-[#0A0A0A] px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all"
        >
          <Plus className="h-4 w-4" />
          Novo Produto
        </Link>
      </div>

      {/* Toolbar */}
      <DataToolbar
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Buscar produtos..."
        className="mb-4"
        filters={
          <select
            className="input-admin"
            value={status}
            onChange={(e) => updateParams({ status: e.target.value, page: '1' })}
          >
            <option value="">Todos os status</option>
            <option value="draft">Rascunho</option>
            <option value="published">Publicado</option>
            <option value="archived">Arquivado</option>
          </select>
        }
      />

      {/* Bulk Actions Toolbar */}
      {selected.size > 0 && (
        <div className="flex items-center gap-3 mb-4 px-4 py-2 bg-[#C9A84C]/5 border border-[#C9A84C]/20 rounded-xl">
          <span className="text-sm text-gold font-medium">{selected.size} selecionado(s)</span>
          <button
            onClick={toggleAll}
            className="text-xs text-[#A0A0A0] hover:text-[#F5F5F5] transition-colors flex items-center gap-1"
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
              <tr className="border-b border-[#2E2E2E] text-left">
                <th className="px-4 py-3 w-10">
                  <button onClick={toggleAll} className="text-[#A0A0A0] hover:text-gold transition-colors">
                    <CheckSquare className="h-4 w-4" />
                  </button>
                </th>
                <th className="px-4 py-3 text-xs font-medium text-[#A0A0A0] uppercase">Produto</th>
                <th className="px-4 py-3 text-xs font-medium text-[#A0A0A0] uppercase">Status</th>
                <th className="px-4 py-3 text-xs font-medium text-[#A0A0A0] uppercase">Preco</th>
                <th className="px-4 py-3 text-xs font-medium text-[#A0A0A0] uppercase">Estoque</th>
                <th className="px-4 py-3 text-xs font-medium text-[#A0A0A0] uppercase">Acoes</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-[#2E2E2E] animate-pulse">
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
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <EmptyState
                      icon={<Package className="h-8 w-8" />}
                      title="Nenhum produto encontrado"
                      description={debouncedSearch || status ? 'Tente ajustar os filtros de busca' : 'Comece cadastrando seu primeiro produto'}
                      action={
                        !debouncedSearch && !status ? (
                          <Link href="/produtos/novo" className="bg-gold text-[#0A0A0A] px-4 py-2 rounded-xl text-sm font-semibold">
                            Novo Produto
                          </Link>
                        ) : undefined
                      }
                    />
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const isSel = selected.has(product.id);
                  return (
                    <tr
                      key={product.id}
                      className={`border-b border-[#2E2E2E] hover:bg-surface/50 transition-all duration-150 ${
                        isSel ? 'bg-[#C9A84C]/5' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <button
                          onClick={() => toggleSelect(product.id)}
                          className={`transition-colors ${
                            isSel ? 'text-gold' : 'text-[#A0A0A0] hover:text-gold'
                          }`}
                        >
                          <CheckSquare className="h-4 w-4" />
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div>
                          <p className="font-medium text-[#F5F5F5]">{product.name}</p>
                          <p className="text-xs text-[#A0A0A0]">
                            {product.brand && `${product.brand.name} \u00B7 `}
                            {product.category && `${product.category.name}`}
                            {product.variant_count > 0 && ` \u00B7 ${product.variant_count} variantes`}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge variant={statusVariantMap[product.status] || 'neutral'}>
                          {statusLabelMap[product.status] || product.status}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-gold font-medium">
                          R$ {product.min_price.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={product.total_stock === 0 ? 'text-red-400' : 'text-[#F5F5F5]'}>
                          {product.total_stock}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <button
                            className="p-2 text-[#A0A0A0] hover:text-gold transition-colors"
                            title="Editar"
                            onClick={() => router.push(`/produtos/${product.id}`)}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            className="p-2 text-[#A0A0A0] hover:text-red-400 transition-colors"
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

      {/* Pagination */}
      {data?.meta && data.meta.total_pages && data.meta.total_pages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          {Array.from({ length: data.meta.total_pages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              onClick={() => updateParams({ page: String(p) })}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                p === page
                  ? 'bg-gold text-[#0A0A0A]'
                  : 'bg-surface text-[#A0A0A0] hover:text-[#F5F5F5]'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
