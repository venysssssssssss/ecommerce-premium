'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Smartphone, Search, SlidersHorizontal } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import type { ListResponse, Product } from '@thuram/types';

const categoryFilters = [
  'Todos',
  'Celulares',
  'Capinhas',
  'Películas',
  'Carregadores',
  'Cabos',
  'Fones',
  'Suportes',
];

export default function ProductsPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery<ListResponse<Product>>({
    queryKey: ['products', page],
    queryFn: () => api.get('/public/products', { page, per_page: 20 }),
  });

  const products = data?.data || [];
  const meta = data?.meta;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Page Title */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Produtos</h1>
        <p className="text-premium-muted mt-1">
          {meta ? `${meta.total} produtos encontrados` : 'Carregando...'}
        </p>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap gap-2 mb-8">
        {categoryFilters.map((cat) => (
          <button
            key={cat}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              cat === 'Todos'
                ? 'bg-gold text-surface-black'
                : 'bg-surface text-premium-muted hover:text-premium-text border border-border'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Product Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="card-premium animate-pulse">
              <div className="aspect-square bg-surface rounded-t-2xl" />
              <div className="p-4 space-y-3">
                <div className="h-4 bg-surface rounded w-3/4" />
                <div className="h-5 bg-surface rounded w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-20">
          <Smartphone className="h-16 w-16 text-premium-muted mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-premium-text mb-2">
            Nenhum produto encontrado
          </h3>
          <p className="text-premium-muted">
            Tente ajustar sua busca ou filtros.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((product) => (
            <Link
              key={product.id}
              href={`/produtos/${product.slug}`}
              className="card-premium overflow-hidden group"
            >
              <div className="aspect-square bg-gradient-to-br from-surface to-surface-dark flex items-center justify-center">
                <Smartphone className="h-16 w-16 text-gold/30 group-hover:text-gold/50 transition-colors" />
              </div>
              <div className="p-4">
                {product.brand && (
                  <span className="text-xs text-premium-muted">{product.brand.name}</span>
                )}
                <h3 className="font-medium text-premium-text group-hover:text-gold transition-colors line-clamp-2 mt-1">
                  {product.name}
                </h3>
                <div className="mt-2 flex items-baseline gap-2">
                  {product.min_promotional_price ? (
                    <>
                      <span className="text-lg font-bold text-gold">
                        R$ {product.min_promotional_price.toFixed(2)}
                      </span>
                      <span className="text-sm text-premium-muted line-through">
                        R$ {product.min_price.toFixed(2)}
                      </span>
                    </>
                  ) : (
                    <span className="text-lg font-bold text-gold">
                      R$ {product.min_price.toFixed(2)}
                    </span>
                  )}
                </div>
                {product.total_stock <= 5 && product.total_stock > 0 && (
                  <span className="badge-warning mt-2 inline-block">
                    Últimas {product.total_stock} unidades
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      {meta && meta.total_pages && meta.total_pages > 1 && (
        <div className="flex justify-center gap-2 mt-8">
          <Button
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Anterior
          </Button>
          <span className="flex items-center px-4 text-sm text-premium-muted">
            {page} de {meta.total_pages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= meta.total_pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Próxima
          </Button>
        </div>
      )}
    </div>
  );
}
