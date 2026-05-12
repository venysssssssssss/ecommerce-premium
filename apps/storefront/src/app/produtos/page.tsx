'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Smartphone } from 'lucide-react';
import { useDebounce } from '@thuram/ui';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import type { ListResponse, Product, Category } from '@thuram/types';

const SORT_OPTIONS = [
  { value: '', label: 'Relevância' },
  { value: 'price_asc', label: 'Menor Preço' },
  { value: 'price_desc', label: 'Maior Preço' },
  { value: 'newest', label: 'Mais Recentes' },
  { value: 'name', label: 'Nome A-Z' },
];

export default function ProductsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const currentSearch = searchParams.get('q') || '';
  const currentCategory = searchParams.get('category') || '';
  const currentPage = parseInt(searchParams.get('page') || '1', 10);
  const currentSort = searchParams.get('sort') || '';

  const [searchInput, setSearchInput] = useState(currentSearch);
  const debouncedSearch = useDebounce(searchInput, 300);

  // Update URL when debounced search changes
  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    if (debouncedSearch) {
      params.set('q', debouncedSearch);
    } else {
      params.delete('q');
    }
    params.delete('page');
    const newUrl = params.toString() ? `?${params.toString()}` : '';
    router.replace(`/produtos${newUrl}`, { scroll: false });
  }, [debouncedSearch]);

  // Sync search input with URL param (back button support)
  useEffect(() => {
    setSearchInput(currentSearch);
  }, [currentSearch]);

  // Fetch categories from API
  const { data: categoriesData } = useQuery<ListResponse<Category>>({
    queryKey: ['public-categories'],
    queryFn: () => api.get('/public/categories'),
    staleTime: 5 * 60 * 1000,
  });
  const categories = categoriesData?.data || [];

  // Fetch products
  const { data, isLoading } = useQuery<ListResponse<Product>>({
    queryKey: ['products', currentCategory, debouncedSearch, currentPage, currentSort],
    queryFn: () =>
      api.get('/public/products', {
        page: currentPage,
        per_page: 20,
        category: currentCategory || undefined,
        search: debouncedSearch || undefined,
        sort: currentSort || undefined,
      }),
  });

  const products = data?.data || [];
  const meta = data?.meta;

  const updateParam = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      if (key !== 'page') params.delete('page');
      const newUrl = params.toString() ? `?${params.toString()}` : '';
      router.replace(`/produtos${newUrl}`, { scroll: false });
    },
    [router, searchParams]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Produtos</h1>
        <p className="text-premium-muted mt-1">
          {meta ? `${meta.total} produtos encontrados` : 'Carregando...'}
        </p>
      </div>

      {/* Search & Sort Bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            placeholder="Buscar produtos..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full bg-surface border border-border rounded-xl py-2.5 pl-4 pr-4 text-sm text-premium-text placeholder:text-premium-muted focus:outline-none focus:border-gold/50 focus:ring-2 focus:ring-gold/10 transition-all"
          />
        </div>
        <select
          value={currentSort}
          onChange={(e) => updateParam('sort', e.target.value)}
          className="bg-surface border border-border rounded-xl py-2.5 px-4 text-sm text-premium-text focus:outline-none focus:border-gold/50"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* Category Filters */}
      <div className="flex flex-wrap gap-2 mb-8">
        <button
          onClick={() => updateParam('category', '')}
          className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            !currentCategory
              ? 'bg-gold text-surface-black'
              : 'bg-surface text-premium-muted hover:text-premium-text border border-border'
          }`}
        >
          Todos
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => updateParam('category', currentCategory === cat.slug ? '' : cat.slug)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              currentCategory === cat.slug
                ? 'bg-gold text-surface-black'
                : 'bg-surface text-premium-muted hover:text-premium-text border border-border'
            }`}
          >
            {cat.name}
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
          <p className="text-premium-muted">Tente ajustar sua busca ou filtros.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((product) => {
            const img = product.images?.[0];
            const promo = product.min_promotional_price && product.min_promotional_price < product.min_price;
            return (
              <Link
                key={product.id}
                href={`/produtos/${product.slug}`}
                className="card-premium overflow-hidden group"
              >
                <div className="aspect-square bg-gradient-to-br from-surface to-surface-dark flex items-center justify-center">
                  {img?.url ? (
                    <img
                      src={img.url}
                      alt={img.alt_text || product.name}
                      className="object-contain w-full h-full p-4 group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <Smartphone className="h-16 w-16 text-gold/20" />
                  )}
                </div>
                <div className="p-4">
                  {product.brand && (
                    <span className="text-xs text-gold font-medium uppercase tracking-wider">
                      {product.brand.name}
                    </span>
                  )}
                  <h3 className="text-sm font-medium text-premium-text line-clamp-2 mt-1 group-hover:text-gold transition-colors">
                    {product.name}
                  </h3>
                  <div className="mt-2">
                    {promo ? (
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold text-gold">
                          {product.min_promotional_price!.toFixed(2).replace('.', ',')}
                        </span>
                        <span className="text-sm text-premium-muted line-through">
                          {product.min_price.toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                    ) : (
                      <span className="text-lg font-bold text-gold">
                        R$ {product.min_price.toFixed(2).replace('.', ',')}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {meta && meta.total_pages && meta.total_pages > 1 && (
        <div className="flex justify-center gap-2 mt-8">
          <Button variant="secondary" size="sm" disabled={currentPage <= 1}
            onClick={() => updateParam('page', String(currentPage - 1))}>
            Anterior
          </Button>
          <span className="flex items-center px-4 text-sm text-premium-muted">
            {currentPage} de {meta.total_pages}
          </span>
          <Button variant="secondary" size="sm" disabled={currentPage >= meta.total_pages}
            onClick={() => updateParam('page', String(currentPage + 1))}>
            Próxima
          </Button>
        </div>
      )}
    </div>
  );
}
