'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { DataTable, type DataTableColumn } from '@/components/data/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';

// ── Helpers ──────────────────────────────────────────────────

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function formatFullDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

// ── Types ────────────────────────────────────────────────────

export interface Order {
  id: string;
  order_number: string;
  customer_name: string;
  status: string;
  total: number;
  created_at: string;
}

export interface RecentOrdersProps {
  orders: Order[];
}

// ── Columns ──────────────────────────────────────────────────

const columns: DataTableColumn<Order>[] = [
  {
    key: 'order',
    header: 'Pedido',
    className: 'font-mono',
    render: (order) => (
      <Link
        href={`/pedidos/${order.id}`}
        className="text-green-700 hover:underline font-medium"
      >
        {order.order_number}
      </Link>
    ),
  },
  {
    key: 'customer',
    header: 'Cliente',
    render: (order) => order.customer_name || '—',
  },
  {
    key: 'status',
    header: 'Status',
    render: (order) => (
      <StatusBadge
        status={order.status}
        variant={
          order.status === 'delivered'
            ? 'success'
            : order.status === 'canceled'
              ? 'danger'
              : order.status === 'pending_payment'
                ? 'warning'
                : 'neutral'
        }
      />
    ),
  },
  {
    key: 'date',
    header: 'Data',
    render: (order) => formatFullDate(order.created_at),
    align: 'right',
    className: 'text-ink-500',
  },
  {
    key: 'total',
    header: 'Total',
    align: 'right',
    className: 'font-mono font-semibold',
    render: (order) => formatCurrency(order.total),
  },
];

// ── Component ────────────────────────────────────────────────

export function RecentOrders({ orders }: RecentOrdersProps) {
  return (
    <div className="card-admin p-6">
      <h3 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-ink-950">
        <ArrowUpRight className="h-4 w-4 text-green-700" /> Pedidos Recentes
      </h3>
      {orders.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-500">Nenhum pedido</p>
      ) : (
        <DataTable
          rows={orders}
          getRowKey={(order) => order.id}
          columns={columns}
        />
      )}
    </div>
  );
}
