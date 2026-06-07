'use client';

import React from 'react';
import { Mail, Phone, ShoppingBag, MapPin, Star, TrendingUp, Clock, Award } from 'lucide-react';

interface CustomerData {
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  total_orders: number;
  total_spent: number;
  first_order_at: string;
  last_order_at: string;
}

function hashColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const colors = [
    '#8B5CF6', '#3B82F6', '#06B6D4', '#10B981',
    '#F59E0B', '#EF4444', '#EC4899', '#6366F1',
    '#14B8A6', '#F97316', '#84CC16', '#E11D48',
  ];
  return colors[Math.abs(hash) % colors.length];
}

export function CustomerAvatar({ name, size = 48 }: { name: string; size?: number }) {
  const bg = hashColor(name);
  const initials = name
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase())
    .slice(0, 2)
    .join('');

  return (
    <div
      className="rounded-full flex items-center justify-center font-bold text-white shrink-0"
      style={{ width: size, height: size, background: bg, fontSize: size * 0.35 }}
    >
      {initials}
    </div>
  );
}

interface CustomerProfileProps {
  customer: CustomerData;
  children?: React.ReactNode;
}

export function CustomerProfile({ customer, children }: CustomerProfileProps) {
  const ticketMedio = customer.total_orders > 0
    ? customer.total_spent / customer.total_orders
    : 0;

  const fmt = (v: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  return (
    <div>
      {/* Header */}
      <div className="card-admin p-6 mb-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <CustomerAvatar name={customer.customer_name} size={56} />
            <div>
              <h1 className="text-2xl font-bold">{customer.customer_name}</h1>
              <div className="flex items-center gap-4 mt-1 text-sm text-ink-500 flex-wrap">
                {customer.customer_email && (
                  <span className="flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" /> {customer.customer_email}
                  </span>
                )}
                {customer.customer_phone && (
                  <span className="flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" /> {customer.customer_phone}
                  </span>
                )}
              </div>
            </div>
          </div>
          {children}
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mt-6 pt-6 border-t border-ink-200">
          <div>
            <p className="text-xs text-ink-500 uppercase flex items-center gap-1">
              <ShoppingBag className="h-3 w-3" /> Pedidos
            </p>
            <p className="text-2xl font-bold mt-1">{customer.total_orders}</p>
          </div>
          <div>
            <p className="text-xs text-ink-500 uppercase flex items-center gap-1">
              <TrendingUp className="h-3 w-3" /> Gasto Total
            </p>
            <p className="text-2xl font-bold mt-1 text-green-700">{fmt(customer.total_spent)}</p>
          </div>
          <div>
            <p className="text-xs text-ink-500 uppercase flex items-center gap-1">
              <Award className="h-3 w-3" /> Ticket Medio
            </p>
            <p className="text-2xl font-bold mt-1 text-ink-700">{fmt(ticketMedio)}</p>
          </div>
          <div>
            <p className="text-xs text-ink-500 uppercase flex items-center gap-1">
              <Clock className="h-3 w-3" /> Primeiro Pedido
            </p>
            <p className="text-lg font-semibold mt-1">
              {customer.first_order_at ? new Date(customer.first_order_at).toLocaleDateString('pt-BR') : '--'}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-500 uppercase flex items-center gap-1">
              <Star className="h-3 w-3" /> Ultimo Pedido
            </p>
            <p className="text-lg font-semibold mt-1">
              {customer.last_order_at ? new Date(customer.last_order_at).toLocaleDateString('pt-BR') : '--'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Customer segment badge ──────────────────────────────────

interface CustomerSegmentBadgeProps {
  totalSpent: number;
  totalOrders: number;
  vipThreshold?: number;
}

export function CustomerSegmentBadge({ totalSpent, totalOrders, vipThreshold = 1000 }: CustomerSegmentBadgeProps) {
  if (totalSpent >= vipThreshold && totalOrders >= 3) {
    return (
      <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-50 text-yellow-700 border border-yellow-200 font-medium">
        VIP
      </span>
    );
  }
  if (totalOrders >= 2) {
    return (
      <span className="text-xs px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200 font-medium">
        Recorrente
      </span>
    );
  }
  return null;
}
