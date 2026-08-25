'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { User, LogOut, Package, ShoppingBag } from 'lucide-react';
import { useAuthStore } from '@/lib/auth-store';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { ProfileSettings } from '@/components/account/ProfileSettings';
import { AddressBook } from '@/components/account/AddressBook';
import type { Order } from '@fastshopping/types';

export default function MinhaContaPage() {
  const router = useRouter();
  const { user, token, isAuthenticated, logout } = useAuthStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState('');

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, router]);

  useEffect(() => {
    if (!token) return;
    async function fetchOrders() {
      setLoadingOrders(true);
      try {
        const res = await api.get<{ data: Order[] }>('/customer/orders', { limit: 20 });
        setOrders(res.data || []);
      } catch (err: unknown) {
        setOrdersError(err instanceof Error ? err.message : 'Erro ao carregar pedidos');
      } finally {
        setLoadingOrders(false);
      }
    }
    fetchOrders();
  }, [token]);

  const getStatusBadgeClass = (status: string) => {
    const s = status.toLowerCase();
    if (['completed', 'paid', 'delivered', 'pago', 'entregue'].includes(s)) return 'badge-success';
    if (['pending', 'processing', 'shipped', 'pendente', 'processando', 'enviado'].includes(s)) return 'badge-accent';
    return 'badge-danger';
  };

  const getStatusLabel = (status: string) => {
    const translations: Record<string, string> = {
      pending: 'Pendente',
      processing: 'Processando',
      shipped: 'Enviado',
      delivered: 'Entregue',
      paid: 'Pago',
      cancelled: 'Cancelado',
      refunded: 'Reembolsado',
    };
    return translations[status.toLowerCase()] || status;
  };

  if (!user) {
    return (
      <main className="wrap py-20 flex flex-col items-center justify-center gap-3">
        <div className="skeleton h-10 w-10 rounded-full" />
        <div className="micro text-mute">Carregando…</div>
      </main>
    );
  }

  return (
    <main className="wrap py-8">
      <div className="space-y-6">
        {/* Profile Card */}
        <div className="card-editorial p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-accent/10 rounded-theme flex items-center justify-center shrink-0">
              <User className="w-6 h-6 text-accent" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-xl font-semibold text-ink truncate">{user.name}</h1>
              <p className="text-mute text-sm truncate font-mono">{user.email}</p>
            </div>
            <button
              onClick={() => {
                logout();
                router.push('/');
              }}
              className="flex items-center gap-1 text-sm text-alert hover:underline font-mono"
            >
              <LogOut className="w-4 h-4" />
              Sair
            </button>
          </div>
        </div>

        {/* Profile + password */}
        <ProfileSettings />

        {/* Address book */}
        <AddressBook />

        {/* Orders */}
        <div className="card-editorial p-6">
          <h2 className="text-lg font-semibold mb-6 flex items-center gap-2 text-ink">
            <Package className="w-5 h-5 text-accent" />
            Meus Pedidos
          </h2>

          {loadingOrders && (
            <div className="space-y-2" aria-busy="true">
              <div className="skeleton h-16 w-full" />
              <div className="skeleton h-16 w-full" />
            </div>
          )}

          {ordersError && (
            <div className="p-3 bg-alert/5 border border-alert/20 text-alert rounded-theme text-sm font-mono">
              {ordersError}
            </div>
          )}

          {!loadingOrders && !ordersError && orders.length === 0 && (
            <div className="text-center py-12 text-mute">
              <ShoppingBag className="w-12 h-12 mx-auto mb-3 text-mute/30" />
              <p className="font-mono text-sm mb-4">Nenhum pedido encontrado</p>
              <Link href="/produtos">
                <Button variant="ghost" size="sm">Começar a comprar</Button>
              </Link>
            </div>
          )}

          {!loadingOrders && orders.length > 0 && (
            <div className="space-y-3">
              {orders.map((order) => (
                <Link
                  key={order.id}
                  href={`/pedido/${order.id}`}
                  className="block p-4 border border-hair rounded-theme hover:border-accent bg-card transition-all"
                >
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <p className="font-medium text-sm text-ink">
                        Pedido #{order.order_number || order.id.slice(0, 8)}
                      </p>
                      <p className="text-xs text-mute mt-1 font-mono">
                        {new Date(order.created_at).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-sm font-semibold text-accent font-mono block">
                        R$ {Number(order.total).toFixed(2)}
                      </span>
                      <span className={`badge ${getStatusBadgeClass(order.status)} inline-block mt-1 font-mono text-[9px] uppercase tracking-wider`}>
                        {getStatusLabel(order.status)}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
