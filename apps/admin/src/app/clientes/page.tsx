'use client';

import { useQuery } from '@tanstack/react-query';
import { Users, Mail, Phone, ShoppingBag, Search } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/api';

interface CustomerData {
  id: string;
  name: string;
  email: string;
  phone: string;
  is_active: boolean;
  total_orders: number;
  total_spent: number;
  last_order_at: string;
  created_at: string;
}

export default function ClientesPage() {
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-customers', search],
    queryFn: () => api.get<{ data: CustomerData[] }>('/admin/orders', {
      per_page: 100,
      ...(search ? { search } : {}),
    }),
  });

  // Extract unique customers from orders data
  const orders = data?.data || [];
  const customerMap = new Map<string, CustomerData>();
  orders.forEach((o: any) => {
    const key = o.customer_email || o.customer_name;
    if (!customerMap.has(key)) {
      customerMap.set(key, {
        id: o.id,
        name: o.customer_name,
        email: o.customer_email,
        phone: o.customer_phone || '',
        is_active: true,
        total_orders: 1,
        total_spent: o.total,
        last_order_at: o.created_at,
        created_at: o.created_at,
      });
    } else {
      const existing = customerMap.get(key)!;
      existing.total_orders += 1;
      existing.total_spent += o.total;
      if (o.created_at > existing.last_order_at) existing.last_order_at = o.created_at;
    }
  });
  const customers = Array.from(customerMap.values());

  const formatCurrency = (v: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Clientes</h1>
          <p className="text-premium-muted text-sm">{customers.length} clientes</p>
        </div>
      </div>

      <div className="relative max-w-xs mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
        <input placeholder="Buscar..." className="input-admin pl-10 w-full"
          value={search} onChange={e => setSearch(e.target.value)} />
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
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-border animate-pulse">
                    {Array.from({ length: 5 }).map((_, j) => (
                      <td key={j} className="px-4 py-4"><div className="h-4 bg-surface rounded w-20" /></td>
                    ))}
                  </tr>
                ))
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-premium-muted">
                    <Users className="h-8 w-8 mx-auto mb-2 opacity-50" /> Nenhum cliente encontrado
                  </td>
                </tr>
              ) : (
                customers.map(c => (
                  <tr key={c.email || c.name} className="border-b border-border hover:bg-surface/50 text-sm">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gold/10 flex items-center justify-center">
                          <Users className="h-4 w-4 text-gold" />
                        </div>
                        <div>
                          <p className="font-medium">{c.name}</p>
                          <p className="text-xs text-premium-muted">#{c.id.slice(0, 8)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 text-premium-muted">
                        <Mail className="h-3 w-3" /> <span className="text-xs">{c.email}</span>
                      </div>
                      {c.phone && (
                        <div className="flex items-center gap-1 text-premium-muted mt-0.5">
                          <Phone className="h-3 w-3" /> <span className="text-xs">{c.phone}</span>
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
                      {new Date(c.last_order_at).toLocaleDateString('pt-BR')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
