'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronRight,
  Download,
  Filter,
  Mail,
  Megaphone,
  Phone,
  Search,
  ShoppingBag,
  Users,
  Star,
  TrendingUp,
  Clock,
  UserCheck,
  Heart,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { CustomerAvatar } from '@/components/customers/CustomerProfile';

interface CustomerData {
  customer_email: string;
  customer_name: string;
  customer_phone: string;
  total_orders: number;
  total_spent: number;
  last_order_at: string;
  first_order_at: string;
}

interface CustomerSegment {
  key: string;
  label: string;
  count: number;
  href: string;
}

interface CustomerCategorySegment {
  id: string;
  name: string;
  count: number;
  href: string;
}

const SEGMENT_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  all: Users,
  vip: Star,
  recurring: TrendingUp,
  new: Clock,
  inactive: UserCheck,
  category: Heart,
};

function formatCurrency(v: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
}

function exportCustomersCsv(customers: CustomerData[], filename: string) {
  const headers = ['Nome', 'Email', 'Telefone', 'Pedidos totais', 'LTV', 'Primeiro pedido', 'Ultimo pedido'];
  const rows = customers.map((customer) => [
    customer.customer_name,
    customer.customer_email,
    customer.customer_phone,
    String(customer.total_orders),
    String(customer.total_spent),
    customer.first_order_at,
    customer.last_order_at,
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => JSON.stringify(cell ?? '')).join(','))
    .join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function ClientesPageContent() {
  const searchParams = useSearchParams();
  const initialSegment = searchParams.get('segment') || '';
  const initialCategoryId = searchParams.get('category_id') || '';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [segment, setSegment] = useState(initialSegment);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const perPage = 20;

  useEffect(() => {
    setSegment(initialSegment);
    setCategoryId(initialCategoryId);
    setPage(1);
  }, [initialSegment, initialCategoryId]);

  const { data: segmentsData } = useQuery<{
    data: {
      segments: CustomerSegment[];
      categories: CustomerCategorySegment[];
      vip_min_spent: number;
    };
  }>({
    queryKey: ['admin-customer-segments'],
    queryFn: () => api.get('/admin/customers/segments'),
    staleTime: 60_000,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-customers', search, page, segment, categoryId],
    queryFn: () =>
      api.get<{ data: CustomerData[]; meta: { total: number } }>('/admin/customers', {
        page,
        per_page: perPage,
        ...(search ? { search } : {}),
        ...(segment ? { segment } : {}),
        ...(segment === 'category' && categoryId ? { category_id: categoryId } : {}),
      }),
  });

  const customers = data?.data || [];
  const total = data?.meta?.total || 0;
  const pages = Math.ceil(total / perPage);
  const segments = segmentsData?.data?.segments || [];
  const categories = segmentsData?.data?.categories || [];
  const vipMinSpent = segmentsData?.data?.vip_min_spent || 1000;
  const activeSegmentLabel = useMemo(() => {
    if (!segment) return 'Todos os clientes';
    if (segment === 'category') {
      return categories.find((category) => category.id === categoryId)?.name || 'Categoria';
    }
    return segments.find((item) => item.key === segment)?.label || segment;
  }, [categories, categoryId, segment, segments]);

  function applySegment(value: string) {
    setPage(1);
    if (value.startsWith('category:')) {
      setSegment('category');
      setCategoryId(value.replace('category:', ''));
      return;
    }
    setSegment(value);
    setCategoryId('');
  }

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Clientes</h1>
          <p className="text-ink-500 text-sm">
            {total} clientes · segmento: {activeSegmentLabel}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className="btn-secondary inline-flex items-center gap-2"
            onClick={() => exportCustomersCsv(customers, `clientes-${segment || 'todos'}.csv`)}
            disabled={customers.length === 0}
          >
            <Download className="h-4 w-4" /> Exportar CSV
          </button>
          <Link
            className="btn-primary inline-flex items-center gap-2 px-4 py-2"
            href={`/promocoes?segment=${encodeURIComponent(segment || 'all')}`}
          >
            <Megaphone className="h-4 w-4" /> Criar campanha
          </Link>
        </div>
      </div>

      {/* Segment sidebar as horizontal cards */}
      {segments.length > 0 && (
        <div className="flex gap-3 mb-6 overflow-x-auto pb-1">
          <button
            key="all"
            onClick={() => applySegment('')}
            className={`card-admin p-3 text-left border shrink-0 min-w-[140px] transition-all ${
              !segment ? 'border-green-300 bg-green-50/50' : 'border-ink-200 hover:border-ink-300'
            }`}
          >
            <Users className={`h-4 w-4 mb-1 ${!segment ? 'text-green-700' : 'text-ink-400'}`} />
            <p className="text-xs text-ink-500">Todos</p>
            <p className="text-xl font-bold">{total}</p>
          </button>
          {segments.slice(0, 8).map((item) => {
            const Icon = SEGMENT_ICONS[item.key] || Users;
            return (
              <button
                key={item.key}
                onClick={() => applySegment(item.key)}
                className={`card-admin p-3 text-left border shrink-0 min-w-[140px] transition-all ${
                  segment === item.key ? 'border-green-300 bg-green-50/50' : 'border-ink-200 hover:border-ink-300'
                }`}
              >
                <Icon className={`h-4 w-4 mb-1 ${segment === item.key ? 'text-green-700' : 'text-ink-400'}`} />
                <p className="text-xs text-ink-500">{item.label}</p>
                <p className="text-xl font-bold">{item.count}</p>
              </button>
            );
          })}
          {categories.slice(0, 4).map((cat) => (
            <button
              key={cat.id}
              onClick={() => applySegment(`category:${cat.id}`)}
              className={`card-admin p-3 text-left border shrink-0 min-w-[140px] transition-all ${
                segment === 'category' && categoryId === cat.id ? 'border-green-300 bg-green-50/50' : 'border-ink-200 hover:border-ink-300'
              }`}
            >
              <Heart className={`h-4 w-4 mb-1 ${segment === 'category' && categoryId === cat.id ? 'text-green-700' : 'text-ink-400'}`} />
              <p className="text-xs text-ink-500 truncate">{cat.name}</p>
              <p className="text-xl font-bold">{cat.count}</p>
            </button>
          ))}
        </div>
      )}

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-500" />
          <input
            placeholder="Buscar por nome, email ou telefone..."
            className="input-admin pl-10 w-full"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <div className="relative max-w-xs w-full">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-500" />
          <select
            className="input-admin pl-10 w-full"
            value={segment === 'category' ? `category:${categoryId}` : segment}
            onChange={(event) => applySegment(event.target.value)}
          >
            <option value="">Todos os segmentos</option>
            {segments.map((item) => (
              <option key={item.key} value={item.key}>{item.label} ({item.count})</option>
            ))}
            {categories.map((category) => (
              <option key={category.id} value={`category:${category.id}`}>
                Comprou {category.name} ({category.count})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="card-admin overflow-hidden">
        <div className="overflow-x-hidden md:overflow-x-auto">
          <table className="w-full block md:table">
            <thead className="hidden md:table-header-group">
              <tr className="border-b border-ink-200 text-left">
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Cliente</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Contato</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Pedidos</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">LTV</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Ultimo Pedido</th>
                <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase"></th>
              </tr>
            </thead>
            <tbody className="block md:table-row-group">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="block md:table-row mb-4 md:mb-0 border border-ink-200 md:border-0 md:border-b md:border-ink-200 rounded-lg md:rounded-none p-4 md:p-0 bg-white md:bg-transparent shadow-sm md:shadow-none animate-pulse">
                    {Array.from({ length: 6 }).map((_, j) => (
                      <td key={j} className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-4 border-b border-ink-100 md:border-0"><div className="h-4 bg-white rounded w-20" /></td>
                    ))}
                  </tr>
                ))
              ) : customers.length === 0 ? (
                <tr className="block md:table-row">
                  <td colSpan={6} className="px-4 py-12 text-center text-ink-500 block md:table-cell">
                    <Users className="h-8 w-8 mx-auto mb-2 opacity-50" /> Nenhum cliente encontrado
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.customer_email} className="block md:table-row mb-4 md:mb-0 border border-ink-200 md:border-0 md:border-b md:border-ink-200 rounded-lg md:rounded-none p-4 md:p-0 bg-white md:bg-transparent shadow-sm md:shadow-none hover:bg-ink-50 text-sm">
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Cliente</div>
                      <div className="flex items-center gap-3">
                        <CustomerAvatar name={c.customer_name || c.customer_email} size={36} />
                        <div>
                          <p className="font-medium text-right md:text-left">{c.customer_name || 'Cliente sem nome'}</p>
                          <div className="flex justify-end md:justify-start">
                            {c.total_spent >= vipMinSpent && c.total_orders >= 3 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-yellow-50 text-yellow-700 border border-yellow-200 font-medium">VIP</span>
                            )}
                            {c.total_orders >= 2 && c.total_spent < vipMinSpent && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200 font-medium">Recorrente</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Contato</div>
                      <div className="text-right md:text-left">
                        <div className="flex items-center justify-end md:justify-start gap-1 text-ink-500">
                          <Mail className="h-3 w-3" /> <span className="text-xs">{c.customer_email}</span>
                        </div>
                        {c.customer_phone && (
                          <div className="flex items-center justify-end md:justify-start gap-1 text-ink-500 mt-0.5">
                            <Phone className="h-3 w-3" /> <span className="text-xs">{c.customer_phone}</span>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Pedidos</div>
                      <div className="flex items-center gap-1 justify-end md:justify-start">
                        <ShoppingBag className="h-3.5 w-3.5 text-green-700" />
                        <span className="font-semibold">{c.total_orders}</span>
                      </div>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0 font-semibold text-green-700">
                      <div className="md:hidden font-medium text-ink-500 mr-4">LTV</div>
                      {formatCurrency(c.total_spent)}
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0 text-xs text-ink-500">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Ultimo Pedido</div>
                      {c.last_order_at ? new Date(c.last_order_at).toLocaleDateString('pt-BR') : '—'}
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0 last:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Acoes</div>
                      <Link
                        href={`/clientes/${encodeURIComponent(c.customer_email)}`}
                        className="p-1.5 text-ink-500 hover:text-green-700 inline-flex justify-end md:justify-start"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {pages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-ink-200">
            <span className="text-xs text-ink-500">Pagina {page} de {pages}</span>
            <div className="flex gap-1">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="p-1.5 rounded text-ink-500 hover:text-ink-950 disabled:opacity-30">
                <ChevronRight className="h-4 w-4 rotate-180" />
              </button>
              <button onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page === pages} className="p-1.5 rounded text-ink-500 hover:text-ink-950 disabled:opacity-30">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ClientesPage() {
  return (
    <Suspense fallback={<div className="card-admin p-6">Carregando clientes...</div>}>
      <ClientesPageContent />
    </Suspense>
  );
}
