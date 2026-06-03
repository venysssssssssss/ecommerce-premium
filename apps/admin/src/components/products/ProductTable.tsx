'use client';

import { Package, Pencil, Copy, Archive, CheckSquare, ArrowUp, ArrowDown } from 'lucide-react';
import { PermissionGate } from '@/hooks/usePermission';
import { SkeletonTable } from '@/components/ui/Skeletons';
import { AdminEmptyState } from '@/components/ui/AdminEmptyState';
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
  statusVariantMap: Record<string, string>;
  sortBy: string;
  sortOrder: string;
  onSort: (field: string) => void;
  searchQuery?: string;
  statusFilter?: string;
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
}: ProductTableProps) {

  function SortIcon({ field }: { field: string }) {
    if (sortBy !== field) return <ArrowUp className="h-3 w-3 text-[#3E3E3E]" />;
    if (sortOrder === 'asc') return <ArrowUp className="h-3 w-3 text-green-700" />;
    return <ArrowDown className="h-3 w-3 text-green-700" />;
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
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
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
                  Preço <SortIcon field="price" />
                </button>
              </th>
              <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Estoque</th>
              <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Ações</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const isSel = selected.has(product.id);
              const statusClass = statusVariantMap[product.status] || '';
              return (
                <tr
                  key={product.id}
                  className={`border-b border-ink-200 hover:bg-ink-50 transition-all duration-150 ${
                    isSel ? 'bg-[#00E599]/5' : ''
                  }`}
                >
                  <td className="px-4 py-3">
                    <button
                      onClick={() => onToggleSelect(product.id)}
                      className={`transition-colors ${isSel ? 'text-green-700' : 'text-ink-500 hover:text-green-700'}`}
                      aria-label={`${isSel ? 'Desselecionar' : 'Selecionar'} ${product.name}`}
                    >
                      <CheckSquare className="h-4 w-4" />
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div>
                      <p className="font-medium text-ink-950">{product.name}</p>
                      <p className="text-xs text-ink-500">
                        {product.brand && `${product.brand.name} · `}
                        {product.category && `${product.category.name}`}
                        {product.variant_count > 0 && ` · ${product.variant_count} variantes`}
                      </p>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${
                      product.status === 'published' ? 'bg-green-50 text-green-700 border-green-200' :
                      product.status === 'draft' ? 'bg-[#FFF4E5] text-[#A66A00] border-[#E08A1E]/20' :
                      'bg-[var(--danger-tint)] text-[var(--danger)] border-[var(--danger)]/20'
                    }`}>
                      {statusLabelMap[product.status] || product.status}
                    </span>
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
