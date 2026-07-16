'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Package, Pencil, Archive, Trash2, CheckSquare, X, Download, Upload, ArrowUp, ArrowDown, Copy, DollarSign, CheckCircle2, Grid3X3, List, ImageOff, AlertTriangle } from 'lucide-react';
import { api } from '@/lib/api';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { EmptyState, ErrorState, DataToolbar, useDebounce } from '@fastshopping/ui';
import type { ListResponse, AdminProductListItem, ProductStatus } from '@fastshopping/types';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/hooks/usePermission';
import { ProductBulkToolbar } from '@/components/products/BulkToolbar';
import { ImportModal } from '@/components/products/ImportModal';
import { AdminEmptyState } from '@/components/ui/AdminEmptyState';

const statusVariantMap: Record<string, BadgeVariant> = {
  draft: 'warning',
  published: 'accent',
  archived: 'danger',
};

const statusLabelMap: Record<string, string> = {
  draft: 'Rascunho',
  published: 'Publicado',
  archived: 'Arquivado',
};

function exportProductsCSV(products: AdminProductListItem[]) {
  const rows = products.map((p) => ({
    Nome: p.name,
    SKU: p.variant_count > 0 ? 'Multiplas variantes' : '',
    Status: statusLabelMap[p.status] || p.status,
    Categoria: p.category?.name || '',
    Marca: p.brand?.name || '',
    Preco: p.min_price.toFixed(2),
    Estoque: p.total_stock,
    Criado_em: new Date(p.created_at).toLocaleDateString('pt-BR'),
  }));
  const headers = Object.keys(rows[0] || {});
  const csv = ['\uFEFF' + headers.join(','), ...rows.map((r) => headers.map((h) => JSON.stringify((r as any)[h] ?? '')).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'produtos.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminProductsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const debouncedSearch = useDebounce(searchInput, 300);
  const status = searchParams.get('status') || '';
  const categoryId = searchParams.get('category_id') || '';
  const brandId = searchParams.get('brand_id') || '';
  const minPrice = searchParams.get('min_price') || '';
  const maxPrice = searchParams.get('max_price') || '';
  const stockFilter = searchParams.get('stock') || ''; // 'in_stock' | 'out_of_stock' | ''
  const imageFilter = searchParams.get('image') || ''; // 'with' | 'without' | ''
  const page = parseInt(searchParams.get('page') || '1', 10);
  const sortBy = searchParams.get('sort_by') || '';
  const sortOrder = searchParams.get('sort_order') || 'asc';
  const viewMode = searchParams.get('view') || 'list'; // 'list' | 'grid'

  const [view, setView] = useState<'list' | 'grid'>(viewMode as 'list' | 'grid');

  const { data: categoriesData } = useQuery<{ data: { id: string; name: string }[] }>({
    queryKey: ['admin-categories-options'],
    queryFn: () => api.get('/admin/categories', { per_page: 200 }),
  });
  const categoryOptions = categoriesData?.data || [];

  const { data: brandsData } = useQuery<{ data: { id: string; name: string }[] }>({
    queryKey: ['admin-brands-options'],
    queryFn: () => api.get('/admin/brands', { per_page: 200 }),
  });
  const brandOptions = brandsData?.data || [];

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showPriceModal, setShowPriceModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [priceMode, setPriceMode] = useState<'set' | 'pct'>('pct');
  const [priceValue, setPriceValue] = useState<string>('');
  const [bulkCategoryId, setBulkCategoryId] = useState<string>('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [inlinePriceSaving, setInlinePriceSaving] = useState<string | null>(null);

  function updateParams(updates: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });
    router.replace(`/produtos?${params.toString()}`, { scroll: false });
  }

  function toggleView(mode: 'list' | 'grid') {
    setView(mode);
    updateParams({ view: mode });
  }

  const { data, isLoading, error, refetch } = useQuery<ListResponse<AdminProductListItem>>({
    queryKey: ['admin-products', debouncedSearch, status, categoryId, brandId, minPrice, maxPrice, stockFilter, imageFilter, page, sortBy, sortOrder],
    queryFn: () =>
      api.get('/admin/products', {
        per_page: 50,
        page,
        search: debouncedSearch || undefined,
        status: status || undefined,
        category_id: categoryId || undefined,
        brand_id: brandId || undefined,
        min_price: minPrice || undefined,
        max_price: maxPrice || undefined,
        stock: stockFilter || undefined,
        has_image: imageFilter === 'with' ? true : imageFilter === 'without' ? false : undefined,
        sort_by: sortBy || undefined,
        sort_order: sortOrder || undefined,
      }),
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => api.post<{ data: { id: string } }>(`/admin/products/${id}/duplicate`, {}),
    onSuccess: (res) => {
      toast.success('Produto duplicado com sucesso');
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      if (res?.data?.id) router.push(`/produtos/${res.data.id}`);
    },
    onError: (err: Error) => toast.error('Falha ao duplicar: ' + err.message),
  });

  const products = data?.data || [];

  const archiveMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/admin/products/${id}`, { status: 'archived' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-products'] }),
  });

  const inlinePriceMutation = useMutation({
    mutationFn: ({ id, price }: { id: string; price: number }) => api.patch(`/admin/products/${id}`, { price }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      setInlinePriceSaving(null);
      toast.success('Preco atualizado');
    },
    onError: (err: Error) => {
      toast.error('Falha: ' + err.message);
      setInlinePriceSaving(null);
    },
  });

  function handleInlinePriceSave(productId: string, newPrice: number) {
    setInlinePriceSaving(productId);
    inlinePriceMutation.mutate({ id: productId, price: newPrice });
  }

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

  const bulkStatusMutation = useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: ProductStatus }) => {
      for (const id of ids) {
        await api.patch(`/admin/products/${id}`, { status });
      }
    },
    onSuccess: (_d, vars) => {
      toast.success(`${vars.ids.length} produto(s) atualizado(s) para ${statusLabelMap[vars.status]}`);
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      setSelected(new Set());
    },
    onError: (err: Error) => toast.error('Falha em massa: ' + err.message),
  });

  const bulkPriceMutation = useMutation({
    mutationFn: async ({ ids, mode, value }: { ids: string[]; mode: 'set' | 'pct'; value: number }) => {
      for (const id of ids) {
        const detail = await api.get<{ data: { variants: { id: string; price: number }[] } }>(`/admin/products/${id}`);
        const variants = detail?.data?.variants || [];
        for (const v of variants) {
          const newPrice = mode === 'set' ? value : Math.max(0, Number((v.price * (1 + value / 100)).toFixed(2)));
          await api.patch(`/admin/products/${id}/variants/${v.id}`, { price: newPrice });
        }
      }
    },
    onSuccess: (_d, vars) => {
      toast.success(`Precos atualizados em ${vars.ids.length} produto(s)`);
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      setSelected(new Set());
      setShowPriceModal(false);
    },
    onError: (err: Error) => toast.error('Falha ao atualizar precos: ' + err.message),
  });

  const bulkCategoryMutation = useMutation({
    mutationFn: async ({ ids, categoryId }: { ids: string[]; categoryId: string }) => {
      for (const id of ids) {
        await api.patch(`/admin/products/${id}`, { category_id: categoryId });
      }
    },
    onSuccess: () => {
      toast.success(`Categoria atualizada em ${selected.size} produto(s)`);
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      setSelected(new Set());
      setShowCategoryModal(false);
    },
    onError: (err: Error) => toast.error('Falha: ' + err.message),
  });

  async function handleBulkImport(preview: { headers: string[]; rows: string[][] }) {
    const errors: string[] = [];
    for (let i = 0; i < preview.rows.length; i++) {
      try {
        const row = preview.rows[i];
        const nameIdx = preview.headers.indexOf('Nome');
        const priceIdx = preview.headers.indexOf('Preco');
        await api.post('/admin/products', {
          name: row[nameIdx] || 'Produto Importado',
          slug: '',
          status: 'published',
          variants: [{ sku: `IMP-${Date.now()}-${i}`, name: 'Padrao', price: parseFloat(row[priceIdx]) || 0, condition: 'new', stock_quantity: 10 }],
        });
      } catch (err: any) {
        errors.push(`Linha ${i + 2}: ${err.message}`);
      }
    }
    qc.invalidateQueries({ queryKey: ['admin-products'] });
    if (errors.length > 0) throw new Error(errors.join('; '));
  }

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

  function toggleSort(field: string) {
    if (sortBy === field) {
      updateParams({ sort_order: sortOrder === 'asc' ? 'desc' : 'asc', page: '1' });
    } else {
      updateParams({ sort_by: field, sort_order: 'asc', page: '1' });
    }
  }

  function SortIcon({ field }: { field: string }) {
    if (sortBy !== field) return <ArrowUp className="h-3 w-3 text-ink-300" />;
    if (sortOrder === 'asc') return <ArrowUp className="h-3 w-3 text-green-700" />;
    return <ArrowDown className="h-3 w-3 text-green-700" />;
  }

  function ProductGrid() {
    return (
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {products.map((product) => (
          <div
            key={product.id}
            className={`card-admin overflow-hidden hover:shadow-md transition-all cursor-pointer group relative ${
              selected.has(product.id) ? 'ring-2 ring-green-500' : ''
            }`}
            onClick={() => router.push(`/produtos/${product.id}`)}
          >
            <div className="aspect-square bg-ink-50 relative">
              {product.primary_image_url ? (
                <img src={product.primary_image_url} alt={product.name} className="w-full h-full object-cover" loading="lazy" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Package className="h-10 w-10 text-ink-300" />
                </div>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); toggleSelect(product.id); }}
                className={`absolute top-2 right-2 p-1 rounded-lg transition-colors ${
                  selected.has(product.id) ? 'bg-green-500 text-white' : 'bg-white/80 text-ink-500 opacity-0 group-hover:opacity-100'
                }`}
              >
                <CheckSquare className="h-4 w-4" />
              </button>
            </div>
            <div className="p-3">
              <p className="text-sm font-semibold text-ink-950 truncate">{product.name}</p>
              <div className="flex items-center justify-between mt-1">
                <span className="text-sm text-green-700 font-medium">R$ {product.min_price.toFixed(2)}</span>
                <Badge variant={statusVariantMap[product.status] || 'neutral'}>
                  {statusLabelMap[product.status] || product.status}
                </Badge>
              </div>
              <p className="text-[10px] text-ink-500 mt-1">
                {product.total_stock} em estoque
                {product.variant_count > 0 && ` \u00B7 ${product.variant_count} variantes`}
              </p>
            </div>
          </div>
        ))}
      </div>
    );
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.04em] text-ink-950">Produtos</h1>
          <p className="text-ink-500 text-sm">
            {data?.meta?.total ?? 0} produtos cadastrados
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* View toggle */}
          <div className="flex bg-ink-100 rounded-xl p-1">
            <button
              onClick={() => toggleView('list')}
              className={`p-1.5 rounded-lg transition-all ${view === 'list' ? 'bg-white shadow-sm text-green-700' : 'text-ink-500 hover:text-ink-950'}`}
              aria-label="Visualizacao em lista"
            >
              <List className="h-4 w-4" />
            </button>
            <button
              onClick={() => toggleView('grid')}
              className={`p-1.5 rounded-lg transition-all ${view === 'grid' ? 'bg-white shadow-sm text-green-700' : 'text-ink-500 hover:text-ink-950'}`}
              aria-label="Visualizacao em grade"
            >
              <Grid3X3 className="h-4 w-4" />
            </button>
          </div>

          {/* CSV Export */}
          <button
            onClick={async () => {
              try {
                const res: any = await api.get('/admin/products', { per_page: 9999 });
                exportProductsCSV(res.data || []);
              } catch { /* fail silently */ }
            }}
            className="inline-flex items-center gap-2 px-3 py-2 border border-ink-200 rounded-pill text-sm text-ink-500 hover:text-green-700 hover:border-green-300 transition-all"
            title="Exportar CSV"
          >
            <Download className="h-4 w-4" />
            Exportar
          </button>

          {/* CSV Import */}
          <button
            onClick={() => setShowImportModal(true)}
            className="inline-flex items-center gap-2 px-3 py-2 border border-ink-200 rounded-pill text-sm text-ink-500 hover:text-green-700 hover:border-green-300 transition-all"
            title="Importar CSV"
          >
            <Upload className="h-4 w-4" />
            Importar
          </button>

          <Link
            href="/produtos/novo"
            className="inline-flex items-center gap-2 bg-accent text-ink-950 px-4 py-2 rounded-pill text-sm font-semibold hover:shadow-md transition-all"
          >
            <Plus className="h-4 w-4" />
            Novo Produto
          </Link>
        </div>
      </div>

      {/* Toolbar */}
      <DataToolbar
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder="Buscar produtos..."
        className="mb-4"
        filters={
          <div className="flex flex-wrap items-center gap-2">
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
            <select
              className="input-admin"
              value={categoryId}
              onChange={(e) => updateParams({ category_id: e.target.value, page: '1' })}
              aria-label="Filtrar por categoria"
            >
              <option value="">Todas categorias</option>
              {categoryOptions.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              className="input-admin"
              value={brandId}
              onChange={(e) => updateParams({ brand_id: e.target.value, page: '1' })}
              aria-label="Filtrar por marca"
            >
              <option value="">Todas marcas</option>
              {brandOptions.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
            <select
              className="input-admin"
              value={stockFilter}
              onChange={(e) => updateParams({ stock: e.target.value, page: '1' })}
              aria-label="Filtrar por estoque"
            >
              <option value="">Qualquer estoque</option>
              <option value="in_stock">Com estoque</option>
              <option value="out_of_stock">Sem estoque</option>
            </select>
            <select
              className="input-admin"
              value={imageFilter}
              onChange={(e) => updateParams({ image: e.target.value, page: '1' })}
              aria-label="Filtrar por imagem"
            >
              <option value="">Qualquer imagem</option>
              <option value="with">Com imagem</option>
              <option value="without">Sem imagem</option>
            </select>
            <input
              type="number"
              className="input-admin w-28"
              placeholder="Min R$"
              value={minPrice}
              onChange={(e) => updateParams({ min_price: e.target.value, page: '1' })}
              aria-label="Preco minimo"
              min={0}
              step="0.01"
            />
            <input
              type="number"
              className="input-admin w-28"
              placeholder="Max R$"
              value={maxPrice}
              onChange={(e) => updateParams({ max_price: e.target.value, page: '1' })}
              aria-label="Preco maximo"
              min={0}
              step="0.01"
            />
            {(categoryId || brandId || minPrice || maxPrice || status || stockFilter || imageFilter) && (
              <button
                onClick={() => router.replace('/produtos', { scroll: false })}
                className="text-xs text-ink-500 hover:text-green-700 transition-colors inline-flex items-center gap-1"
                title="Limpar filtros"
              >
                <X className="h-3 w-3" /> Limpar
              </button>
            )}
          </div>
        }
      />

      {/* Bulk Actions Toolbar */}
      <ProductBulkToolbar
        selectedCount={selected.size}
        onClear={() => setSelected(new Set())}
        onPublish={() => bulkStatusMutation.mutate({ ids: Array.from(selected), status: 'published' as ProductStatus })}
        onDraft={() => bulkStatusMutation.mutate({ ids: Array.from(selected), status: 'draft' as ProductStatus })}
        onArchive={() => bulkArchiveMutation.mutate(Array.from(selected))}
        onDelete={() => {
          if (confirm(`Excluir ${selected.size} produto(s)?`)) {
            bulkDeleteMutation.mutate(Array.from(selected));
          }
        }}
        onAdjustPrice={() => setShowPriceModal(true)}
        onChangeCategory={() => setShowCategoryModal(true)}
        onChangeStatus={(newStatus) => bulkStatusMutation.mutate({ ids: Array.from(selected), status: newStatus as ProductStatus })}
        isPublishPending={bulkStatusMutation.isPending}
        isArchivePending={bulkArchiveMutation.isPending}
        isDeletePending={bulkDeleteMutation.isPending}
      />

      {/* Content */}
      {isLoading ? (
        view === 'grid' ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="card-admin p-3 animate-pulse">
                <div className="aspect-square bg-ink-100 rounded-lg mb-3" />
                <div className="h-4 bg-ink-100 rounded w-3/4 mb-2" />
                <div className="h-3 bg-ink-100 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : (
          <div className="card-admin overflow-hidden">
            <div className="overflow-x-hidden md:overflow-x-auto">
              <table className="w-full block md:table">
                <thead className="hidden md:table-header-group">
                  <tr className="border-b border-ink-200 text-left">
                    <th className="px-4 py-3 w-10" />
                    <th className="px-4 py-3 w-12" />
                    <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Produto</th>
                    <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Status</th>
                    <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Preco</th>
                    <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Estoque</th>
                    <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Acoes</th>
                  </tr>
                </thead>
                <tbody className="block md:table-row-group">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="block md:table-row mb-4 md:mb-0 border border-ink-200 md:border-0 md:border-b md:border-ink-200 rounded-lg md:rounded-none p-4 md:p-0 bg-white md:bg-transparent shadow-sm md:shadow-none animate-pulse">
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3"><div className="md:hidden font-medium text-ink-500 mr-4">Sel</div><div className="h-5 w-5 bg-ink-100 rounded" /></td>
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-2 py-2 md:py-3"><div className="md:hidden font-medium text-ink-500 mr-4">Img</div><div className="h-10 w-10 bg-ink-100 rounded-lg ml-auto md:ml-0" /></td>
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3"><div className="md:hidden font-medium text-ink-500 mr-4">Produto</div><div className="h-5 bg-ink-100 rounded w-48 ml-auto md:ml-0" /></td>
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3"><div className="md:hidden font-medium text-ink-500 mr-4">Status</div><div className="h-5 bg-ink-100 rounded w-20 ml-auto md:ml-0" /></td>
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3"><div className="md:hidden font-medium text-ink-500 mr-4">Preco</div><div className="h-5 bg-ink-100 rounded w-20 ml-auto md:ml-0" /></td>
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3"><div className="md:hidden font-medium text-ink-500 mr-4">Estoque</div><div className="h-5 bg-ink-100 rounded w-16 ml-auto md:ml-0" /></td>
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3"><div className="md:hidden font-medium text-ink-500 mr-4">Acoes</div><div className="h-5 bg-ink-100 rounded w-16 ml-auto md:ml-0" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : products.length === 0 ? (
        <AdminEmptyState
          icon={<Package className="h-12 w-12" />}
          title="Nenhum produto encontrado"
          description={debouncedSearch || status || stockFilter || imageFilter ? 'Tente ajustar os filtros de busca' : 'Comece cadastrando seu primeiro produto'}
          action={
            !debouncedSearch && !status && !stockFilter && !imageFilter ? (
              <div className="flex gap-3 flex-wrap justify-center">
                <Link href="/produtos/novo" className="bg-accent text-ink-950 px-4 py-2 rounded-pill text-sm font-semibold inline-flex items-center gap-2">
                  <Plus className="h-4 w-4" /> Adicione seu primeiro produto
                </Link>
                <button onClick={() => setShowImportModal(true)} className="border border-ink-200 text-ink-500 px-4 py-2 rounded-pill text-sm font-semibold hover:text-green-700 hover:border-green-300 inline-flex items-center gap-2">
                  <Upload className="h-4 w-4" /> Importar via CSV
                </button>
              </div>
            ) : undefined
          }
        />
      ) : view === 'grid' ? (
        <ProductGrid />
      ) : (
        <div className="card-admin overflow-hidden">
          <div className="overflow-x-hidden md:overflow-x-auto">
            <table className="w-full block md:table">
              <thead className="hidden md:table-header-group">
                <tr className="border-b border-ink-200 text-left">
                  <th className="px-4 py-3 w-10">
                    <button onClick={toggleAll} className="text-ink-500 hover:text-green-700 transition-colors">
                      <CheckSquare className="h-4 w-4" />
                    </button>
                  </th>
                  <th className="px-2 py-3 w-12"></th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">
                    <button onClick={() => toggleSort('name')} className="flex items-center gap-1 hover:text-green-700 transition-colors">
                      Produto <SortIcon field="name" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">
                    <button onClick={() => toggleSort('status')} className="flex items-center gap-1 hover:text-green-700 transition-colors">
                      Status <SortIcon field="status" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">
                    <button onClick={() => toggleSort('price')} className="flex items-center gap-1 hover:text-green-700 transition-colors">
                      Preco <SortIcon field="price" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Estoque</th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Acoes</th>
                </tr>
              </thead>
              <tbody className="block md:table-row-group">
                {products.map((product) => {
                  const isSel = selected.has(product.id);
                  return (
                    <tr
                      key={product.id}
                      className={`block md:table-row mb-4 md:mb-0 border border-ink-200 md:border-0 md:border-b md:border-ink-200 rounded-lg md:rounded-none p-4 md:p-0 bg-white md:bg-transparent shadow-sm md:shadow-none text-sm transition-all duration-150 ${
                        isSel ? 'bg-green-50 ring-2 ring-green-500/30 md:ring-0' : ''
                      }`}
                    >
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                        <div className="md:hidden font-medium text-ink-500 mr-4">Selecionar</div>
                        <button
                          onClick={() => toggleSelect(product.id)}
                          className={`transition-colors ${isSel ? 'text-green-700' : 'text-ink-500 hover:text-green-700'}`}
                        >
                          <CheckSquare className="h-4 w-4" />
                        </button>
                      </td>
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-2 py-2 md:py-3 border-b border-ink-100 md:border-0">
                        <div className="md:hidden font-medium text-ink-500 mr-4">Imagem</div>
                        <div className="text-right md:text-left">
                          {product.primary_image_url ? (
                            <img src={product.primary_image_url} alt={product.name} className="w-10 h-10 rounded-lg object-cover bg-ink-50 border border-ink-200 ml-auto md:ml-0" loading="lazy" />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-ink-50 border border-ink-200 flex items-center justify-center ml-auto md:ml-0">
                              <Package className="h-4 w-4 text-ink-400" />
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                        <div className="md:hidden font-medium text-ink-500 mr-4">Produto</div>
                        <div className="text-right md:text-left">
                          <p className="font-medium text-ink-950">{product.name}</p>
                          <p className="text-xs text-ink-500">
                            {product.brand && `${product.brand.name} \u00B7 `}
                            {product.category && `${product.category.name}`}
                            {product.variant_count > 0 && ` \u00B7 ${product.variant_count} variantes`}
                          </p>
                        </div>
                      </td>
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                        <div className="md:hidden font-medium text-ink-500 mr-4">Status</div>
                        <Badge variant={statusVariantMap[product.status] || 'neutral'}>
                          {statusLabelMap[product.status] || product.status}
                        </Badge>
                      </td>
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                        <div className="md:hidden font-medium text-ink-500 mr-4">Preco</div>
                        <div className="text-right md:text-left">
                          {inlinePriceSaving === product.id ? (
                            <span className="text-xs text-ink-500">salvando...</span>
                          ) : (
                            <button
                              onClick={() => {
                                const p = prompt('Novo preco (R$):', product.min_price.toFixed(2));
                                if (p && !isNaN(parseFloat(p))) {
                                  handleInlinePriceSave(product.id, parseFloat(p));
                                }
                              }}
                              className="text-green-700 font-medium hover:underline cursor-pointer"
                              title="Clique para editar o preco"
                            >
                              R$ {product.min_price.toFixed(2)}
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                        <div className="md:hidden font-medium text-ink-500 mr-4">Estoque</div>
                        <span className={product.total_stock === 0 ? 'text-[var(--danger)]' : 'text-ink-950'}>
                          {product.total_stock}
                        </span>
                      </td>
                      <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0 last:border-0">
                        <div className="md:hidden font-medium text-ink-500 mr-4">Acoes</div>
                        <div className="flex gap-1 justify-end md:justify-start">
                          <PermissionGate permission="manage_products">
                            <button
                              className="p-2 text-ink-500 hover:text-green-700 transition-colors"
                              title="Editar"
                              onClick={() => router.push(`/produtos/${product.id}`)}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          </PermissionGate>
                          <PermissionGate permission="manage_products">
                            <button
                              className="p-2 text-ink-500 hover:text-green-700 transition-colors disabled:opacity-30"
                              title="Duplicar"
                              onClick={() => duplicateMutation.mutate(product.id)}
                              disabled={duplicateMutation.isPending}
                            >
                              <Copy className="h-4 w-4" />
                            </button>
                          </PermissionGate>
                          <PermissionGate permission="manage_products">
                            <button
                              className="p-2 text-ink-500 hover:text-[var(--danger)] transition-colors"
                              title="Arquivar"
                              onClick={() => archiveMutation.mutate(product.id)}
                              disabled={product.status === 'archived'}
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          </PermissionGate>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {data?.meta && data.meta.total_pages && data.meta.total_pages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-6">
          {Array.from({ length: data.meta.total_pages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              onClick={() => updateParams({ page: String(p) })}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                p === page
                  ? 'bg-accent text-ink-950'
                  : 'bg-white text-ink-500 hover:text-ink-950'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Import Modal */}
      {showImportModal && (
        <ImportModal
          onClose={() => setShowImportModal(false)}
          onImport={handleBulkImport}
        />
      )}

      {/* Category Change Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 bg-ink-950/28 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card-admin w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Alterar categoria em massa</h2>
              <button onClick={() => setShowCategoryModal(false)} className="text-ink-500 hover:text-ink-950">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-ink-500 mb-4">{selected.size} produto(s) selecionado(s)</p>
            <div className="space-y-3 mb-4">
              <label className="block text-xs text-ink-500">Nova categoria</label>
              <select
                className="input-admin w-full"
                value={bulkCategoryId}
                onChange={(e) => setBulkCategoryId(e.target.value)}
              >
                <option value="">Selecionar...</option>
                {categoryOptions.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setShowCategoryModal(false)} className="px-4 py-2 text-sm text-ink-500 hover:text-ink-950">
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (!bulkCategoryId) { toast.error('Selecione uma categoria'); return; }
                  bulkCategoryMutation.mutate({ ids: Array.from(selected), categoryId: bulkCategoryId });
                }}
                disabled={bulkCategoryMutation.isPending}
                className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold hover:shadow-md transition-all disabled:opacity-50"
              >
                {bulkCategoryMutation.isPending ? 'Aplicando...' : 'Aplicar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showPriceModal && (
        <div className="fixed inset-0 z-50 bg-ink-950/28 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card-admin w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Ajustar preco em massa</h2>
              <button onClick={() => setShowPriceModal(false)} className="text-ink-500 hover:text-ink-950">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-ink-500 mb-4">{selected.size} produto(s) selecionado(s)</p>
            <div className="space-y-3 mb-4">
              <div className="flex gap-2">
                <button
                  onClick={() => setPriceMode('pct')}
                  className={`flex-1 px-3 py-2 rounded-lg text-sm font-semibold border transition-all ${priceMode === 'pct' ? 'bg-accent text-ink-950 border-accent' : 'bg-white text-ink-500 border-ink-200'}`}
                >
                  Percentual
                </button>
                <button
                  onClick={() => setPriceMode('set')}
                  className={`flex-1 px-3 py-2 rounded-lg text-sm font-semibold border transition-all ${priceMode === 'set' ? 'bg-accent text-ink-950 border-accent' : 'bg-white text-ink-500 border-ink-200'}`}
                >
                  Valor fixo
                </button>
              </div>
              <label className="block text-xs text-ink-500">
                {priceMode === 'pct' ? 'Variacao (%) — use - para desconto' : 'Novo preco (R$)'}
              </label>
              <input
                type="number"
                step="0.01"
                value={priceValue}
                onChange={(e) => setPriceValue(e.target.value)}
                placeholder={priceMode === 'pct' ? 'ex: 10 para +10%, -15 para -15%' : 'ex: 99.90'}
                className="w-full bg-white border border-ink-200 rounded-lg px-3 py-2 text-sm focus:border-accent focus:outline-none"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setShowPriceModal(false)} className="px-4 py-2 text-sm text-ink-500 hover:text-ink-950">
                Cancelar
              </button>
              <button
                onClick={() => {
                  const v = parseFloat(priceValue);
                  if (isNaN(v)) { toast.error('Valor invalido'); return; }
                  bulkPriceMutation.mutate({ ids: Array.from(selected), mode: priceMode, value: v });
                }}
                disabled={bulkPriceMutation.isPending || !priceValue}
                className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold hover:shadow-md transition-all disabled:opacity-50"
              >
                {bulkPriceMutation.isPending ? 'Aplicando...' : 'Aplicar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
