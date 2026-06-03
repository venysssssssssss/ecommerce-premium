'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Package, Pencil, Archive, Trash2, CheckSquare, X, Download, Upload, ArrowUp, ArrowDown, Copy, DollarSign, CheckCircle2 } from 'lucide-react';
import { api } from '@/lib/api';
import { StatusBadge, EmptyState, ErrorState, DataToolbar, useDebounce } from '@fastshopping/ui';
import type { ListResponse, AdminProductListItem, ProductStatus } from '@fastshopping/types';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/hooks/usePermission';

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

function parseCSV(text: string): { headers: string[]; rows: string[][] } {
  const lines = text.trim().split('\n').filter(Boolean);
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
  const rows = lines.slice(1).map((line) => {
    const parts: string[] = [];
    let current = '';
    let inQuotes = false;
    for (const ch of line) {
      if (ch === '"') { inQuotes = !inQuotes; continue; }
      if (ch === ',' && !inQuotes) { parts.push(current.trim()); current = ''; continue; }
      current += ch;
    }
    parts.push(current.trim());
    return parts;
  });
  return { headers, rows };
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
  const page = parseInt(searchParams.get('page') || '1', 10);
  const sortBy = searchParams.get('sort_by') || '';
  const sortOrder = searchParams.get('sort_order') || 'asc';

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
  const [priceMode, setPriceMode] = useState<'set' | 'pct'>('pct');
  const [priceValue, setPriceValue] = useState<string>('');
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<{ headers: string[]; rows: string[][] } | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);

  function updateParams(updates: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });
    router.replace(`/produtos?${params.toString()}`, { scroll: false });
  }

  const { data, isLoading, error, refetch } = useQuery<ListResponse<AdminProductListItem>>({
    queryKey: ['admin-products', debouncedSearch, status, categoryId, brandId, minPrice, maxPrice, page, sortBy, sortOrder],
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
      toast.success(`Preços atualizados em ${vars.ids.length} produto(s)`);
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      setSelected(new Set());
      setShowPriceModal(false);
    },
    onError: (err: Error) => toast.error('Falha ao atualizar preços: ' + err.message),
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

  function toggleSort(field: string) {
    if (sortBy === field) {
      updateParams({ sort_order: sortOrder === 'asc' ? 'desc' : 'asc', page: '1' });
    } else {
      updateParams({ sort_by: field, sort_order: 'asc', page: '1' });
    }
  }

  // CSV Import handlers
  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const parsed = parseCSV(text);
      setImportPreview(parsed);
      setImportErrors([]);
    };
    reader.readAsText(file);
  }

  function handleDryRun() {
    if (!importPreview) return;
    const errors: string[] = [];
    const expected = ['Nome', 'SKU', 'Status', 'Categoria', 'Marca', 'Preco', 'Estoque'];
    const missing = expected.filter((h) => !importPreview.headers.includes(h));
    if (missing.length > 0) {
      errors.push(`Colunas ausentes: ${missing.join(', ')}`);
    }
    importPreview.rows.forEach((row, i) => {
      if (!row[0]) errors.push(`Linha ${i + 2}: Nome vazio`);
    });
    setImportErrors(errors);
  }

  async function handleImport() {
    if (!importPreview) return;
    setImporting(true);
    const errors: string[] = [];
    for (let i = 0; i < importPreview.rows.length; i++) {
      try {
        const row = importPreview.rows[i];
        const nameIdx = importPreview.headers.indexOf('Nome');
        const priceIdx = importPreview.headers.indexOf('Preco');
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
    setImporting(false);
    if (errors.length > 0) {
      setImportErrors(errors);
    } else {
      setShowImportModal(false);
      setImportFile(null);
      setImportPreview(null);
      setImportErrors([]);
      qc.invalidateQueries({ queryKey: ['admin-products'] });
    }
  }

  function SortIcon({ field }: { field: string }) {
    if (sortBy !== field) return <ArrowUp className="h-3 w-3 text-ink-300" />;
    if (sortOrder === 'asc') return <ArrowUp className="h-3 w-3 text-green-700" />;
    return <ArrowDown className="h-3 w-3 text-green-700" />;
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
          <h1 className="font-display text-3xl font-bold tracking-[-0.04em] text-ink-950">Produtos</h1>
          <p className="text-ink-500 text-sm">
            {data?.meta?.total ?? 0} produtos cadastrados
          </p>
        </div>
        <div className="flex items-center gap-2">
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
            <input
              type="number"
              className="input-admin w-28"
              placeholder="Min R$"
              value={minPrice}
              onChange={(e) => updateParams({ min_price: e.target.value, page: '1' })}
              aria-label="Preço mínimo"
              min={0}
              step="0.01"
            />
            <input
              type="number"
              className="input-admin w-28"
              placeholder="Max R$"
              value={maxPrice}
              onChange={(e) => updateParams({ max_price: e.target.value, page: '1' })}
              aria-label="Preço máximo"
              min={0}
              step="0.01"
            />
            {(categoryId || brandId || minPrice || maxPrice || status) && (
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
      {selected.size > 0 && (
        <div className="flex items-center gap-3 mb-4 px-4 py-2 bg-green-50 border border-green-200 rounded-xl">
          <span className="text-sm text-green-700 font-medium">{selected.size} selecionado(s)</span>
          <button onClick={toggleAll} className="text-xs text-ink-500 hover:text-ink-950 transition-colors flex items-center gap-1">
            <X className="h-3 w-3" /> Limpar
          </button>
          <div className="flex-1" />
          <PermissionGate permission="manage_products">
            <button
              onClick={() => bulkStatusMutation.mutate({ ids: Array.from(selected), status: 'published' as ProductStatus })}
              disabled={bulkStatusMutation.isPending}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-50 text-green-700 border border-green-200 rounded-lg text-xs font-semibold hover:bg-green-100 transition-all disabled:opacity-50"
            >
              <CheckCircle2 className="h-3 w-3" /> Publicar
            </button>
          </PermissionGate>
          <PermissionGate permission="manage_products">
            <button
              onClick={() => bulkStatusMutation.mutate({ ids: Array.from(selected), status: 'draft' as ProductStatus })}
              disabled={bulkStatusMutation.isPending}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#FFF4E5] text-[#A66A00] border border-[#E08A1E]/20 rounded-lg text-xs font-semibold hover:bg-[#FFE8C2] transition-all disabled:opacity-50"
            >
              Rascunho
            </button>
          </PermissionGate>
          <PermissionGate permission="manage_products">
            <button
              onClick={() => setShowPriceModal(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-ink-100 text-ink-700 border border-ink-200 rounded-lg text-xs font-semibold hover:bg-ink-200 transition-all"
            >
              <DollarSign className="h-3 w-3" /> Ajustar preço
            </button>
          </PermissionGate>
          <PermissionGate permission="manage_products">
            <button
              onClick={() => bulkArchiveMutation.mutate(Array.from(selected))}
              disabled={bulkArchiveMutation.isPending}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#FFF4E5] text-[#A66A00] border border-[#E08A1E]/20 rounded-lg text-xs font-semibold hover:bg-[#FFE8C2] transition-all disabled:opacity-50"
            >
              <Archive className="h-3 w-3" />
              Arquivar
            </button>
          </PermissionGate>
          <PermissionGate permission="manage_products">
            <button
              onClick={() => {
                if (confirm(`Excluir ${selected.size} produto(s)?`)) {
                  bulkDeleteMutation.mutate(Array.from(selected));
                }
              }}
              disabled={bulkDeleteMutation.isPending}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-[var(--danger-tint)] text-[var(--danger)] border border-[var(--danger)]/20 rounded-lg text-xs font-semibold hover:bg-[#FBD2D2] transition-all disabled:opacity-50"
            >
              <Trash2 className="h-3 w-3" />
              Excluir em massa
            </button>
          </PermissionGate>
        </div>
      )}

      {/* Table */}
      <div className="card-admin overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-ink-200 text-left">
                <th className="px-4 py-3 w-10">
                  <button onClick={toggleAll} className="text-ink-500 hover:text-green-700 transition-colors">
                    <CheckSquare className="h-4 w-4" />
                  </button>
                </th>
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
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-ink-200 animate-pulse">
                    <td className="px-4 py-4"><div className="h-5 w-5 bg-ink-100 rounded" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-ink-100 rounded w-48" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-ink-100 rounded w-20" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-ink-100 rounded w-20" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-ink-100 rounded w-16" /></td>
                    <td className="px-4 py-4"><div className="h-5 bg-ink-100 rounded w-16" /></td>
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
                          <Link href="/produtos/novo" className="bg-accent text-ink-950 px-4 py-2 rounded-pill text-sm font-semibold">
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
                      className={`border-b border-ink-200 hover:bg-ink-50 transition-all duration-150 ${
                        isSel ? 'bg-green-50' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <button
                          onClick={() => toggleSelect(product.id)}
                          className={`transition-colors ${isSel ? 'text-green-700' : 'text-ink-500 hover:text-green-700'}`}
                        >
                          <CheckSquare className="h-4 w-4" />
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div>
                          <p className="font-medium text-ink-950">{product.name}</p>
                          <p className="text-xs text-ink-500">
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
                        <span className="text-green-700 font-medium">
                          R$ {product.min_price.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={product.total_stock === 0 ? 'text-[var(--danger)]' : 'text-ink-950'}>
                          {product.total_stock}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/28">
          <div className="card-admin w-full max-w-2xl max-h-[80vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Importar Produtos (CSV)</h2>
              <button onClick={() => { setShowImportModal(false); setImportFile(null); setImportPreview(null); setImportErrors([]); }} className="text-ink-500 hover:text-ink-950">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-4">
              <input ref={fileInputRef} type="file" accept=".csv" onChange={handleFileSelect} className="input-admin w-full text-sm" />
            </div>

            {importPreview && (
              <>
                <p className="text-sm text-ink-500 mb-2">
                  {importPreview.rows.length} linhas encontradas. Colunas: {importPreview.headers.join(', ')}
                </p>
                <div className="max-h-40 overflow-y-auto mb-4 border border-ink-200 rounded-lg">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-white text-left">
                        {importPreview.headers.map((h) => (
                          <th key={h} className="px-2 py-1 text-ink-500 font-medium">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {importPreview.rows.slice(0, 5).map((row, i) => (
                        <tr key={i} className="border-t border-ink-200">
                          {row.map((cell, j) => (
                            <td key={j} className="px-2 py-1">{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {importErrors.length > 0 && (
              <div className="mb-4 px-3 py-2 bg-[var(--danger-tint)] border border-[var(--danger)]/20 rounded-lg text-xs text-[var(--danger)]">
                <ul className="list-disc list-inside space-y-1">
                  {importErrors.map((e, i) => <li key={i}>{e}</li>)}
                </ul>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button onClick={handleDryRun} disabled={!importPreview} className="px-4 py-2 bg-white text-ink-500 rounded-lg text-sm hover:text-ink-950 transition-colors disabled:opacity-50">
                Validar
              </button>
              <button onClick={handleImport} disabled={!importPreview || importing} className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold hover:shadow-md transition-all disabled:opacity-50">
                {importing ? 'Importando...' : 'Importar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showPriceModal && (
        <div className="fixed inset-0 z-50 bg-ink-950/28 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card-admin w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Ajustar preço em massa</h2>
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
                {priceMode === 'pct' ? 'Variação (%) — use - para desconto' : 'Novo preço (R$)'}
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
                  if (isNaN(v)) { toast.error('Valor inválido'); return; }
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
