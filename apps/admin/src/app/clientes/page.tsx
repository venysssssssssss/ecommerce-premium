'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Users, Mail, Phone, ShoppingBag, Search, ChevronRight } from 'lucide-react';
import Link from 'next/link';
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

export default function ClientesPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const perPage = 20;

  const { data, isLoading } = useQuery({
    queryKey: ['admin-customers', search, page],
    queryFn: () => api.get<{ data: CustomerData[]; meta: { total: number } }>('/admin/customers', {
      page, per_page: perPage, ...(search ? { search } : {}),
    }),
  });

  const customers = data?.data || [];
  const total = data?.meta?.total || 0;
  const pages = Math.ceil(total / perPage);

  const formatCurrency = (v: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Clientes</h1>
          <p className="text-premium-muted text-sm">{total} clientes</p>
        </div>
      </div>

      <div className="relative max-w-xs mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
        <input placeholder="Buscar por nome ou email..." className="input-admin pl-10 w-full"
          value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
      </div>

      <div className="card-admin overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Cliente</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Contato</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Pedidos</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Gasto Total</th>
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
                customers.map((c, i) => (
                  <tr key={c.customer_email} className="border-b border-border hover:bg-surface/50 text-sm">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gold/10 flex items-center justify-center">
                          <span className="font-bold text-gold text-sm">{c.customer_name.charAt(0).toUpperCase()}</span>
                        </div>
                        <p className="font-medium">{c.customer_name}</p>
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
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-1.5 rounded text-premium-muted hover:text-white disabled:opacity-30">
                <ChevronRight className="h-4 w-4 rotate-180" />
              </button>
              <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages} className="p-1.5 rounded text-premium-muted hover:text-white disabled:opacity-30">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
