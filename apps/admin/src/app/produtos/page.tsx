'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Plus, Package, Pencil, Archive, Search } from 'lucide-react';
import { api } from '@/lib/api';
import type { ListResponse, AdminProductListItem } from '@thuram/types';

const statusLabels: Record<string, { label: string; className: string }> = {
  draft: { label: 'Rascunho', className: 'badge-warning' },
  published: { label: 'Publicado', className: 'badge-success' },
  archived: { label: 'Arquivado', className: 'badge-danger' },
};

export default function AdminProductsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const { data, isLoading } = useQuery<ListResponse<AdminProductListItem>>({
    queryKey: ['admin-products', search, status],
    queryFn: () =>
      api.get('/admin/products', {
        per_page: 50,
        search: search || undefined,
        status: status || undefined,
      } as any),
  });

  const products = data?.data || [];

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
      <div className="flex gap-3 mb-6">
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

      {/* Table */}
      <div className="card-admin overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border text-left">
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
                    <td className="px-4 py-4"><div className="h-5 bg-surface rounded w-48" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-surface rounded w-20" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-surface rounded w-20" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-surface rounded w-16" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-surface rounded w-16" /></td>
                  </tr>
                ))
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-premium-muted">
                    <Package className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    Nenhum produto encontrado
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const st = statusLabels[product.status] || statusLabels.draft;
                  return (
                    <tr key={product.id} className="border-b border-border hover:bg-surface/50 transition-colors">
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
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                          product.status === 'published'
                            ? 'bg-green-500/10 text-green-400 border border-green-500/20'
                            : product.status === 'draft'
                            ? 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                            : 'bg-red-500/10 text-red-400 border border-red-500/20'
                        }`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-gold font-medium">
                          R$ {product.min_price.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={product.total_stock === 0 ? 'text-danger' : 'text-premium-text'}>
                          {product.total_stock}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <button className="p-2 text-premium-muted hover:text-gold transition-colors" title="Editar">
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button className="p-2 text-premium-muted hover:text-danger transition-colors" title="Arquivar">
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
