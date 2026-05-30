'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { useDebounce } from '@thuram/ui';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ProductCard } from '@/components/products/ProductCard';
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
    <div className="wrap py-8">
      <SectionHeader
        eyebrow="Catálogo"
        title="Produtos"
        subtitle={meta ? `${meta.total} produtos encontrados` : 'Carregando...'}
      />

      {/* Search & Sort Bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            placeholder="Buscar produtos..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="input-editorial w-full"
          />
        </div>
        <select
          value={currentSort}
          onChange={(e) => updateParam('sort', e.target.value)}
          className="input-editorial font-mono text-xs"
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
          className={`px-4 py-2 rounded-theme font-mono text-[11px] tracking-[0.14em] uppercase transition-all ${
            !currentCategory
              ? 'bg-accent text-accent-ink'
              : 'bg-card text-mute border border-hair hover:border-hair-strong'
          }`}
        >
          Todos
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => updateParam('category', currentCategory === cat.slug ? '' : cat.slug)}
            className={`px-4 py-2 rounded-theme font-mono text-[11px] tracking-[0.14em] uppercase transition-all ${
              currentCategory === cat.slug
                ? 'bg-accent text-accent-ink'
                : 'bg-card text-mute border border-hair hover:border-hair-strong'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Product Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="card-editorial animate-pulse">
              <div className="aspect-square skeleton bg-paper-2 rounded-t-2xl" />
              <div className="p-4 space-y-3">
                <div className="h-4 skeleton bg-paper-2 rounded w-3/4" />
                <div className="h-5 skeleton bg-paper-2 rounded w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-20">
          <Package className="h-16 w-16 text-mute mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-ink mb-2">
            Nenhum produto encontrado
          </h3>
          <p className="text-mute">Tente ajustar sua busca ou filtros.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {meta && meta.total_pages && meta.total_pages > 1 && (
        <div className="flex justify-center gap-2 mt-8">
          <Button variant="ghost" size="sm" disabled={currentPage <= 1}
            onClick={() => updateParam('page', String(currentPage - 1))}>
            Anterior
          </Button>
          <span className="flex items-center px-4 font-mono text-sm text-mute">
            {currentPage} de {meta.total_pages}
          </span>
          <Button variant="ghost" size="sm" disabled={currentPage >= meta.total_pages}
            onClick={() => updateParam('page', String(currentPage + 1))}>
            Próxima
          </Button>
        </div>
      )}
    </div>
  );
}
