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
    if (sortOrder === 'asc') return <ArrowUp className="h-3 w-3 text-gold" />;
    return <ArrowDown className="h-3 w-3 text-gold" />;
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
            <Link href="/produtos/novo" className="bg-gold text-[#0A0A0A] px-4 py-2 rounded-xl text-sm font-semibold inline-block">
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
            <tr className="border-b border-[#2E2E2E] text-left">
              <th className="px-4 py-3 w-10">
                <button
                  onClick={onToggleAll}
                  className="text-[#A0A0A0] hover:text-gold transition-colors"
                  aria-label="Selecionar todos os produtos"
                >
                  <CheckSquare className="h-4 w-4" />
                </button>
              </th>
              <th className="px-4 py-3 text-xs font-medium text-[#A0A0A0] uppercase">
                <button onClick={() => onSort('name')} className="flex items-center gap-1 hover:text-gold transition-colors">
                  Produto <SortIcon field="name" />
                </button>
              </th>
              <th className="px-4 py-3 text-xs font-medium text-[#A0A0A0] uppercase">
                <button onClick={() => onSort('status')} className="flex items-center gap-1 hover:text-gold transition-colors">
                  Status <SortIcon field="status" />
                </button>
              </th>
              <th className="px-4 py-3 text-xs font-medium text-[#A0A0A0] uppercase">
                <button onClick={() => onSort('price')} className="flex items-center gap-1 hover:text-gold transition-colors">
                  Preço <SortIcon field="price" />
                </button>
              </th>
              <th className="px-4 py-3 text-xs font-medium text-[#A0A0A0] uppercase">Estoque</th>
              <th className="px-4 py-3 text-xs font-medium text-[#A0A0A0] uppercase">Ações</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const isSel = selected.has(product.id);
              const statusClass = statusVariantMap[product.status] || '';
              return (
                <tr
                  key={product.id}
                  className={`border-b border-[#2E2E2E] hover:bg-surface/50 transition-all duration-150 ${
                    isSel ? 'bg-[#C9A84C]/5' : ''
                  }`}
                >
                  <td className="px-4 py-3">
                    <button
                      onClick={() => onToggleSelect(product.id)}
                      className={`transition-colors ${isSel ? 'text-gold' : 'text-[#A0A0A0] hover:text-gold'}`}
                      aria-label={`${isSel ? 'Desselecionar' : 'Selecionar'} ${product.name}`}
                    >
                      <CheckSquare className="h-4 w-4" />
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div>
                      <p className="font-medium text-[#F5F5F5]">{product.name}</p>
                      <p className="text-xs text-[#A0A0A0]">
                        {product.brand && `${product.brand.name} · `}
                        {product.category && `${product.category.name}`}
                        {product.variant_count > 0 && ` · ${product.variant_count} variantes`}
                      </p>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${
                      product.status === 'published' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                      product.status === 'draft' ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' :
                      'bg-red-500/10 text-red-400 border-red-500/20'
                    }`}>
                      {statusLabelMap[product.status] || product.status}
                    </span>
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
                      <PermissionGate permission="manage_products">
                        <button
                          className="p-2 text-[#A0A0A0] hover:text-gold transition-colors"
                          title="Editar"
                          onClick={() => onEdit(product.id)}
                          aria-label={`Editar ${product.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </PermissionGate>
                      <PermissionGate permission="manage_products">
                        <button
                          className="p-2 text-[#A0A0A0] hover:text-gold transition-colors disabled:opacity-30"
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
                          className="p-2 text-[#A0A0A0] hover:text-red-400 transition-colors"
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
