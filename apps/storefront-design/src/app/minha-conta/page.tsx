'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { User, LogOut, Package, ShoppingBag } from 'lucide-react';
import { useAuthStore } from '@/lib/auth-store';
import { api } from '@/lib/api';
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

  if (!user) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-pulse text-gray-500">Carregando...</div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Profile Card */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <User className="w-6 h-6 text-blue-600" />
            </div>
            <div className="flex-1">
              <h1 className="text-xl font-semibold">{user.name}</h1>
              <p className="text-gray-600 text-sm">{user.email}</p>
            </div>
            <button
              onClick={() => {
                logout();
                router.push('/');
              }}
              className="flex items-center gap-1 text-sm text-red-600 hover:text-red-700"
            >
              <LogOut className="w-4 h-4" />
              Sair
            </button>
          </div>
        </div>

        {/* Orders */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Package className="w-5 h-5" />
            Meus Pedidos
          </h2>

          {loadingOrders && (
            <div className="animate-pulse text-gray-500 text-sm">Carregando pedidos...</div>
          )}

          {ordersError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">
              {ordersError}
            </div>
          )}

          {!loadingOrders && !ordersError && orders.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <ShoppingBag className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>Nenhum pedido encontrado</p>
              <Link href="/produtos" className="text-blue-600 hover:underline text-sm mt-2 inline-block">
                Começar a comprar
              </Link>
            </div>
          )}

          {!loadingOrders && orders.length > 0 && (
            <div className="space-y-3">
              {orders.map((order) => (
                <Link
                  key={order.id}
                  href={`/pedido/${order.id}`}
                  className="block p-4 border border-gray-200 rounded-lg hover:border-blue-300 transition"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-medium text-sm">Pedido #{order.order_number || order.id.slice(0, 8)}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {new Date(order.created_at).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-medium text-green-700">
                        R$ {Number(order.total).toFixed(2)}
                      </span>
                      <span className="block text-xs px-2 py-0.5 mt-1 rounded-full bg-blue-50 text-blue-700 capitalize">
                        {order.status.replace(/_/g, ' ')}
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
