'use client';

import { useState } from 'react';
import { Package, Pencil, Copy, Archive, CheckSquare, ArrowUp, ArrowDown, ImageIcon, Check, X } from 'lucide-react';
import { PermissionGate } from '@/hooks/usePermission';
import { SkeletonTable } from '@/components/ui/Skeletons';
import { AdminEmptyState } from '@/components/ui/AdminEmptyState';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import Link from 'next/link';

interface Product {
  id: string;
  name: string;
  status: string;
  min_price: number;
  total_stock: number;
  variant_count: number;
  category?: { name: string };
  brand?: { name: string };
  primary_image_url?: string;
  [key: string]: any;
}

interface ProductTableProps {
  products: Product[];
  isLoading: boolean;
  selected: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleAll: () => void;
  onEdit: (id: string) => void;
  onDuplicate: (id: string) => void;
  onArchive: (id: string) => void;
  isDuplicatePending: boolean;
  statusLabelMap: Record<string, string>;
  statusVariantMap: Record<string, BadgeVariant>;
  sortBy: string;
  sortOrder: string;
  onSort: (field: string) => void;
  searchQuery?: string;
  statusFilter?: string;
  onInlinePriceSave?: (productId: string, newPrice: number) => void;
  isPriceSaving?: string | null;
}

export function ProductTable({
  products,
  isLoading,
  selected,
  onToggleSelect,
  onToggleAll,
  onEdit,
  onDuplicate,
  onArchive,
  isDuplicatePending,
  statusLabelMap,
  statusVariantMap,
  sortBy,
  sortOrder,
  onSort,
  searchQuery,
  statusFilter,
  onInlinePriceSave,
  isPriceSaving,
}: ProductTableProps) {
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editPriceValue, setEditPriceValue] = useState('');

  function SortIcon({ field }: { field: string }) {
    if (sortBy !== field) return <ArrowUp className="h-3 w-3 text-ink-300" />;
    if (sortOrder === 'asc') return <ArrowUp className="h-3 w-3 text-green-700" />;
    return <ArrowDown className="h-3 w-3 text-green-700" />;
  }

  function handlePriceClick(product: Product) {
    setEditingPriceId(product.id);
    setEditPriceValue(product.min_price.toFixed(2));
  }

  function handlePriceSave() {
    if (editingPriceId && onInlinePriceSave) {
      const val = parseFloat(editPriceValue);
      if (!isNaN(val) && val >= 0) {
        onInlinePriceSave(editingPriceId, val);
      }
    }
    setEditingPriceId(null);
    setEditPriceValue('');
  }

  function handlePriceKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') {
      handlePriceSave();
    } else if (e.key === 'Escape') {
      setEditingPriceId(null);
      setEditPriceValue('');
    }
  }

  if (isLoading) {
    return <SkeletonTable rows={5} columns={6} />;
  }

  if (products.length === 0) {
    return (
      <AdminEmptyState
        icon={<Package className="h-12 w-12" />}
        title="Nenhum produto encontrado"
        description={searchQuery || statusFilter ? 'Tente ajustar os filtros de busca' : 'Comece cadastrando seu primeiro produto'}
        action={
          !searchQuery && !statusFilter ? (
            <Link href="/produtos/novo" className="bg-accent text-ink-950 px-4 py-2 rounded-xl text-sm font-semibold inline-block">
              Novo Produto
            </Link>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="card-admin overflow-hidden">
      <div className="overflow-x-hidden md:overflow-x-auto">
        <table className="w-full block md:table">
          <thead className="hidden md:table-header-group">
            <tr className="border-b border-ink-200 text-left">
              <th className="px-4 py-3 w-10">
                <button
                  onClick={onToggleAll}
                  className="text-ink-500 hover:text-green-700 transition-colors"
                  aria-label="Selecionar todos os produtos"
                >
                  <CheckSquare className="h-4 w-4" />
                </button>
              </th>
              <th className="px-4 py-3 w-12"></th>
              <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">
                <button onClick={() => onSort('name')} className="flex items-center gap-1 hover:text-green-700 transition-colors">
                  Produto <SortIcon field="name" />
                </button>
              </th>
              <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">
                <button onClick={() => onSort('status')} className="flex items-center gap-1 hover:text-green-700 transition-colors">
                  Status <SortIcon field="status" />
                </button>
              </th>
              <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">
                <button onClick={() => onSort('price')} className="flex items-center gap-1 hover:text-green-700 transition-colors">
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
                  className={`block md:table-row mb-4 md:mb-0 border border-ink-200 md:border-0 md:border-b md:border-ink-200 rounded-lg md:rounded-none p-4 md:p-0 bg-white md:bg-transparent shadow-sm md:shadow-none hover:bg-ink-50 transition-all duration-150 ${
                    isSel ? 'bg-green-50' : ''
                  }`}
                >
                  <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                    <div className="md:hidden font-medium text-ink-500 mr-4">Selecionar</div>
                    <button
                      onClick={() => onToggleSelect(product.id)}
                      className={`transition-colors ${isSel ? 'text-green-700' : 'text-ink-500 hover:text-green-700'}`}
                      aria-label={`${isSel ? 'Desselecionar' : 'Selecionar'} ${product.name}`}
                    >
                      <CheckSquare className="h-4 w-4" />
                    </button>
                  </td>

                  {/* Thumbnail */}
                  <td className="flex md:table-cell items-center justify-between px-0 md:px-2 py-2 md:py-3 border-b border-ink-100 md:border-0">
                    <div className="md:hidden font-medium text-ink-500 mr-4">Imagem</div>
                    {product.primary_image_url ? (
                      <img
                        src={product.primary_image_url}
                        alt={product.name}
                        className="w-10 h-10 rounded-lg object-cover bg-ink-50 border border-ink-200"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-ink-50 border border-ink-200 flex items-center justify-center">
                        <ImageIcon className="h-4 w-4 text-ink-400" />
                      </div>
                    )}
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

                  {/* Inline price edit */}
                  <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                    <div className="md:hidden font-medium text-ink-500 mr-4">Preco</div>
                    {editingPriceId === product.id ? (
                      <div className="flex items-center gap-1 justify-end md:justify-start">
                        <span className="text-ink-500 text-sm">R$</span>
                        <input
                          type="text"
                          value={editPriceValue}
                          onChange={(e) => setEditPriceValue(e.target.value)}
                          onKeyDown={handlePriceKeyDown}
                          onBlur={handlePriceSave}
                          className="w-20 border border-green-300 rounded-md px-2 py-1 text-sm text-ink-950 focus:outline-none focus:border-green-500"
                          autoFocus
                          aria-label={`Editar preco de ${product.name}`}
                        />
                        {isPriceSaving === product.id ? (
                          <span className="text-xs text-ink-500">salvando...</span>
                        ) : null}
                      </div>
                    ) : (
                      <button
                        onClick={() => handlePriceClick(product)}
                        className="text-green-700 font-medium hover:underline cursor-pointer text-right md:text-left"
                        title="Clique para editar o preco"
                      >
                        R$ {product.min_price.toFixed(2)}
                      </button>
                    )}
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
                          onClick={() => onEdit(product.id)}
                          aria-label={`Editar ${product.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </PermissionGate>
                      <PermissionGate permission="manage_products">
                        <button
                          className="p-2 text-ink-500 hover:text-green-700 transition-colors disabled:opacity-30"
                          title="Duplicar"
                          onClick={() => onDuplicate(product.id)}
                          disabled={isDuplicatePending}
                          aria-label={`Duplicar ${product.name}`}
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                      </PermissionGate>
                      <PermissionGate permission="manage_products">
                        <button
                          className="p-2 text-ink-500 hover:text-[var(--danger)] transition-colors"
                          title="Arquivar"
                          onClick={() => onArchive(product.id)}
                          disabled={product.status === 'archived'}
                          aria-label={`Arquivar ${product.name}`}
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
  );
}
