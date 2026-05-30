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
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';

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

function formatCurrency(v: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
}

function exportCustomersCsv(customers: CustomerData[], filename: string) {
  const headers = [
    'Nome',
    'Email',
    'Telefone',
    'Pedidos totais',
    'LTV',
    'Primeiro pedido',
    'Último pedido',
  ];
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
          <p className="text-premium-muted text-sm">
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
            className="btn-gold inline-flex items-center gap-2 px-4 py-2"
            href={`/promocoes?segment=${encodeURIComponent(segment || 'all')}`}
          >
            <Megaphone className="h-4 w-4" /> Criar campanha
          </Link>
        </div>
      </div>

      {segments.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {segments.slice(0, 8).map((item) => (
            <button
              key={item.key}
              className={`card-admin p-3 text-left border ${segment === item.key ? 'border-gold/60' : 'border-white/10'}`}
              onClick={() => applySegment(item.key)}
            >
              <p className="text-xs text-premium-muted">{item.label}</p>
              <p className="text-xl font-bold text-white">{item.count}</p>
            </button>
          ))}
        </div>
      )}

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
          <input
            placeholder="Buscar por nome, email ou telefone..."
            className="input-admin pl-10 w-full"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="relative max-w-xs w-full">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
          <select
            className="input-admin pl-10 w-full"
            value={segment === 'category' ? `category:${categoryId}` : segment}
            onChange={(event) => applySegment(event.target.value)}
          >
            <option value="">Todos os segmentos</option>
            {segments.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label} ({item.count})
              </option>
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
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Cliente</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Contato</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Pedidos</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">LTV</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Último Pedido</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase"></th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-border animate-pulse">
                    {Array.from({ length: 6 }).map((_, j) => (
                      <td key={j} className="px-4 py-4"><div className="h-4 bg-surface rounded w-20" /></td>
                    ))}
                  </tr>
                ))
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-premium-muted">
                    <Users className="h-8 w-8 mx-auto mb-2 opacity-50" /> Nenhum cliente encontrado
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.customer_email} className="border-b border-border hover:bg-surface/50 text-sm">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gold/10 flex items-center justify-center">
                          <span className="font-bold text-gold text-sm">
                            {(c.customer_name || c.customer_email).charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <p className="font-medium">{c.customer_name || 'Cliente sem nome'}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 text-premium-muted">
                        <Mail className="h-3 w-3" /> <span className="text-xs">{c.customer_email}</span>
                      </div>
                      {c.customer_phone && (
                        <div className="flex items-center gap-1 text-premium-muted mt-0.5">
                          <Phone className="h-3 w-3" /> <span className="text-xs">{c.customer_phone}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <ShoppingBag className="h-3.5 w-3.5 text-gold" />
                        <span className="font-semibold">{c.total_orders}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-gold">{formatCurrency(c.total_spent)}</td>
                    <td className="px-4 py-3 text-xs text-premium-muted">
                      {c.last_order_at ? new Date(c.last_order_at).toLocaleDateString('pt-BR') : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/clientes/${encodeURIComponent(c.customer_email)}`}
                        className="p-1.5 text-premium-muted hover:text-gold inline-flex"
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
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <span className="text-xs text-premium-muted">Página {page} de {pages}</span>
            <div className="flex gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1.5 rounded text-premium-muted hover:text-white disabled:opacity-30"
              >
                <ChevronRight className="h-4 w-4 rotate-180" />
              </button>
              <button
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
                disabled={page === pages}
                className="p-1.5 rounded text-premium-muted hover:text-white disabled:opacity-30"
              >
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
