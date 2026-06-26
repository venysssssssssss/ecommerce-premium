'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Package, SlidersHorizontal, LayoutGrid, List, X } from 'lucide-react';
import { useDebounce } from '@fastshopping/ui';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ProductCard } from '@/components/products/ProductCard';
import { formatPrice } from '@/lib/format';
import type { ListResponse, Product, Category, Brand } from '@fastshopping/types';

const SORT_OPTIONS = [
  { value: '', label: 'Relevância' },
  { value: 'price_asc', label: 'Menor Preço' },
  { value: 'price_desc', label: 'Maior Preço' },
  { value: 'newest', label: 'Mais Recentes' },
  { value: 'name_asc', label: 'Nome A-Z' },
];

export default function ProductsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const currentSearch = searchParams.get('q') || '';
  const currentCategory = searchParams.get('category') || '';
  const currentBrand = searchParams.get('brand') || '';
  const currentMin = searchParams.get('min_price') || '';
  const currentMax = searchParams.get('max_price') || '';
  const currentPage = parseInt(searchParams.get('page') || '1', 10);
  const currentSort = searchParams.get('sort') || '';
  const view = (searchParams.get('view') as 'grid' | 'list') || 'grid';

  const [searchInput, setSearchInput] = useState(currentSearch);
  const debouncedSearch = useDebounce(searchInput, 300);
  const [minInput, setMinInput] = useState(currentMin);
  const [maxInput, setMaxInput] = useState(currentMax);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // ── URL helpers ──
  const setParams = useCallback(
    (updates: Record<string, string | undefined>, resetPage = true) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }
      if (resetPage) params.delete('page');
      const qs = params.toString();
      router.replace(`/produtos${qs ? `?${qs}` : ''}`, { scroll: false });
    },
    [router, searchParams]
  );

  // Debounced search → URL
  useEffect(() => {
    setParams({ q: debouncedSearch || undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  // Back-button sync
  useEffect(() => { setSearchInput(currentSearch); }, [currentSearch]);
  useEffect(() => { setMinInput(currentMin); setMaxInput(currentMax); }, [currentMin, currentMax]);

  // ── Categories ──
  const { data: categoriesData } = useQuery<ListResponse<Category>>({
    queryKey: ['public-categories'],
    queryFn: () => api.get('/public/categories'),
    staleTime: 5 * 60 * 1000,
  });
  const categories = categoriesData?.data || [];

  // ── Brand facets — ignore brand filter so the list stays stable ──
  const { data: facetData } = useQuery<ListResponse<Product>>({
    queryKey: ['brand-facets', currentCategory, debouncedSearch],
    queryFn: () =>
      api.get('/public/products', {
        per_page: 100,
        category: currentCategory || undefined,
        search: debouncedSearch || undefined,
        status: 'published',
      }),
    staleTime: 5 * 60 * 1000,
  });
  const brands: Brand[] = useMemo(() => {
    const map = new Map<string, Brand>();
    for (const p of facetData?.data || []) {
      if (p.brand && !map.has(p.brand.slug)) map.set(p.brand.slug, p.brand as Brand);
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [facetData]);

  // ── Products ──
  const { data, isLoading } = useQuery<ListResponse<Product>>({
    queryKey: ['products', currentCategory, currentBrand, debouncedSearch, currentMin, currentMax, currentPage, currentSort],
    queryFn: () =>
      api.get('/public/products', {
        page: currentPage,
        per_page: 20,
        category: currentCategory || undefined,
        brand_slug: currentBrand || undefined,
        search: debouncedSearch || undefined,
        sort: currentSort || undefined,
        min_price: currentMin || undefined,
        max_price: currentMax || undefined,
      }),
  });

  const products = data?.data || [];
  const meta = data?.meta;

  const applyPrice = (e: React.FormEvent) => {
    e.preventDefault();
    setParams({ min_price: minInput || undefined, max_price: maxInput || undefined });
  };

  const clearAll = () => {
    setSearchInput('');
    setMinInput('');
    setMaxInput('');
    router.replace('/produtos', { scroll: false });
  };

  // Active filter chips
  const categoryName = categories.find((c) => c.slug === currentCategory)?.name;
  const brandName = brands.find((b) => b.slug === currentBrand)?.name || currentBrand;
  const activeChips: { label: string; clear: () => void }[] = [];
  if (currentSearch) activeChips.push({ label: `"${currentSearch}"`, clear: () => { setSearchInput(''); } });
  if (currentCategory) activeChips.push({ label: categoryName || currentCategory, clear: () => setParams({ category: undefined }) });
  if (currentBrand) activeChips.push({ label: brandName, clear: () => setParams({ brand: undefined }) });
  if (currentMin || currentMax) {
    const label = `${currentMin ? formatPrice(Number(currentMin)) : '—'} a ${currentMax ? formatPrice(Number(currentMax)) : '—'}`;
    activeChips.push({ label, clear: () => { setMinInput(''); setMaxInput(''); setParams({ min_price: undefined, max_price: undefined }); } });
  }

  const FiltersPanel = (
    <div className="space-y-8">
      {/* Categories */}
      <div>
        <h3 className="eyebrow mb-3">Categorias</h3>
        <div className="space-y-1">
          <button
            onClick={() => setParams({ category: undefined })}
            className={`block w-full text-left text-sm py-1.5 transition-colors ${!currentCategory ? 'text-accent font-medium' : 'text-mute hover:text-ink'}`}
          >
            Todas
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setParams({ category: currentCategory === cat.slug ? undefined : cat.slug })}
              className={`block w-full text-left text-sm py-1.5 transition-colors ${currentCategory === cat.slug ? 'text-accent font-medium' : 'text-mute hover:text-ink'}`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Price range */}
      <div>
        <h3 className="eyebrow mb-3">Faixa de preço</h3>
        <form onSubmit={applyPrice} className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              value={minInput}
              onChange={(e) => setMinInput(e.target.value)}
              placeholder="Mín"
              aria-label="Preço mínimo"
              className="input-editorial w-full text-sm font-mono"
            />
            <span className="text-mute">–</span>
            <input
              type="number"
              min={0}
              value={maxInput}
              onChange={(e) => setMaxInput(e.target.value)}
              placeholder="Máx"
              aria-label="Preço máximo"
              className="input-editorial w-full text-sm font-mono"
            />
          </div>
          <Button type="submit" variant="ghost" size="sm" className="w-full">Aplicar</Button>
        </form>
      </div>

      {/* Brands */}
      {brands.length > 0 && (
        <div>
          <h3 className="eyebrow mb-3">Marcas</h3>
          <div className="space-y-1 max-h-60 overflow-y-auto">
            {brands.map((brand) => (
              <button
                key={brand.id}
                onClick={() => setParams({ brand: currentBrand === brand.slug ? undefined : brand.slug })}
                className={`block w-full text-left text-sm py-1.5 transition-colors ${currentBrand === brand.slug ? 'text-accent font-medium' : 'text-mute hover:text-ink'}`}
              >
                {brand.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="wrap py-8">
      <SectionHeader
        as="h1"
        eyebrow="Catálogo"
        title="Produtos"
        subtitle={meta ? `${meta.total} produtos encontrados` : 'Carregando...'}
      />

      {/* Search + sort + view toggle */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <input
          type="text"
          placeholder="Buscar produtos..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="input-editorial flex-1 max-w-md"
        />
        <div className="flex gap-2 sm:ml-auto">
          <button
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden btn-ghost flex items-center gap-2 !py-2.5"
            aria-label="Abrir filtros"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filtros
          </button>
          <select
            value={currentSort}
            onChange={(e) => setParams({ sort: e.target.value || undefined })}
            className="input-editorial font-mono text-xs"
            aria-label="Ordenar por"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <div className="flex border border-hair-strong rounded-theme overflow-hidden">
            <button
              onClick={() => setParams({ view: undefined }, false)}
              className={`p-2.5 transition-colors ${view === 'grid' ? 'bg-accent text-accent-ink' : 'text-mute hover:text-ink'}`}
              aria-label="Visualização em grade"
              aria-pressed={view === 'grid'}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setParams({ view: 'list' }, false)}
              className={`p-2.5 transition-colors ${view === 'list' ? 'bg-accent text-accent-ink' : 'text-mute hover:text-ink'}`}
              aria-label="Visualização em lista"
              aria-pressed={view === 'list'}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Active filters bar */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {activeChips.map((chip, i) => (
            <button
              key={i}
              onClick={chip.clear}
              className="flex items-center gap-1.5 bg-card border border-hair rounded-theme px-3 py-1.5 text-xs text-ink hover:border-accent transition-colors"
            >
              {chip.label}
              <X className="h-3 w-3 text-mute" />
            </button>
          ))}
          <button onClick={clearAll} className="btn-link !text-xs">Limpar tudo</button>
        </div>
      )}

      <div className="flex gap-8">
        {/* Sidebar — desktop */}
        <aside className="hidden lg:block w-56 shrink-0">
          <div className="sticky top-28">{FiltersPanel}</div>
        </aside>

        {/* Results */}
        <div className="flex-1 min-w-0">
          {isLoading ? (
            <div className={view === 'list' ? 'space-y-4' : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'}>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="card-editorial animate-pulse">
                  <div className={view === 'list' ? 'h-28' : 'aspect-[4/5]'} />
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
              <h3 className="text-lg font-semibold text-ink mb-2">Nenhum produto encontrado</h3>
              <p className="text-mute mb-6">Tente ajustar sua busca ou filtros.</p>
              {activeChips.length > 0 && (
                <Button variant="ghost" onClick={clearAll}>Limpar filtros</Button>
              )}
            </div>
          ) : view === 'list' ? (
            <div className="space-y-4">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} layout="list" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product, i) => (
                <ProductCard key={product.id} product={product} priority={i < 4} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {meta && meta.total_pages && meta.total_pages > 1 && (
            <div className="flex justify-center gap-2 mt-8">
              <Button variant="ghost" size="sm" disabled={currentPage <= 1}
                onClick={() => setParams({ page: String(currentPage - 1) }, false)}>
                Anterior
              </Button>
              <span className="flex items-center px-4 font-mono text-sm text-mute">
                {currentPage} de {meta.total_pages}
              </span>
              <Button variant="ghost" size="sm" disabled={currentPage >= meta.total_pages}
                onClick={() => setParams({ page: String(currentPage + 1) }, false)}>
                Próxima
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile filters drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-[90] lg:hidden" role="dialog" aria-modal="true" aria-label="Filtros">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-sm" onClick={() => setMobileFiltersOpen(false)} />
          <div className="absolute right-0 top-0 h-full w-[85%] max-w-sm bg-paper border-l border-hair-strong p-6 overflow-y-auto animate-in slide-in-from-right duration-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="display text-lg text-ink">Filtros</h2>
              <button onClick={() => setMobileFiltersOpen(false)} aria-label="Fechar filtros" className="p-1 text-mute hover:text-ink">
                <X className="h-5 w-5" />
              </button>
            </div>
            {FiltersPanel}
            <Button className="w-full mt-8" onClick={() => setMobileFiltersOpen(false)}>
              Ver {meta?.total ?? ''} produtos
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
