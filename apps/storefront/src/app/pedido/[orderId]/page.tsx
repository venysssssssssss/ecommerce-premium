'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Clock,
  CheckCircle,
  Truck,
  Package,
  XCircle,
  ShoppingBag,
  RefreshCw,
  MapPin,
  AlertTriangle,
  Undo2,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { formatPrice } from '@/lib/format';
import { OrderStatus } from '@fastshopping/types';
import type { ApiResponse, Order } from '@fastshopping/types';

const statusConfig: Record<
  string,
  { label: string; icon: typeof Clock; color: string; bg: string }
> = {
  [OrderStatus.PENDING_PAYMENT]: {
    label: 'Aguardando Pagamento',
    icon: Clock,
    color: 'text-accent',
    bg: 'bg-accent/5 border-accent/20',
  },
  [OrderStatus.PAYMENT_UNDER_REVIEW]: {
    label: 'Pagamento em Análise',
    icon: Clock,
    color: 'text-accent',
    bg: 'bg-accent/5 border-accent/20',
  },
  [OrderStatus.PAID]: {
    label: 'Pagamento Confirmado',
    icon: CheckCircle,
    color: 'text-success',
    bg: 'bg-success/5 border-success/20',
  },
  [OrderStatus.CONFIRMED]: {
    label: 'Pedido Confirmado',
    icon: CheckCircle,
    color: 'text-success',
    bg: 'bg-success/5 border-success/20',
  },
  [OrderStatus.PICKING]: {
    label: 'Separando Produtos',
    icon: Package,
    color: 'text-accent',
    bg: 'bg-accent/5 border-accent/20',
  },
  [OrderStatus.READY_FOR_PICKUP]: {
    label: 'Pronto para Retirada',
    icon: MapPin,
    color: 'text-accent',
    bg: 'bg-accent/5 border-accent/20',
  },
  [OrderStatus.SHIPPED]: {
    label: 'Enviado',
    icon: Truck,
    color: 'text-accent',
    bg: 'bg-accent/5 border-accent/20',
  },
  [OrderStatus.OUT_FOR_DELIVERY]: {
    label: 'Saiu para Entrega',
    icon: Truck,
    color: 'text-accent',
    bg: 'bg-accent/5 border-accent/20',
  },
  [OrderStatus.DELIVERED]: {
    label: 'Entregue',
    icon: CheckCircle,
    color: 'text-success',
    bg: 'bg-success/5 border-success/20',
  },
  [OrderStatus.CANCELED]: {
    label: 'Cancelado',
    icon: XCircle,
    color: 'text-alert',
    bg: 'bg-alert/5 border-alert/20',
  },
  [OrderStatus.REFUNDED]: {
    label: 'Reembolsado',
    icon: Undo2,
    color: 'text-success',
    bg: 'bg-success/5 border-success/20',
  },
  [OrderStatus.RETURN_REQUESTED]: {
    label: 'Devolução Solicitada',
    icon: RefreshCw,
    color: 'text-accent',
    bg: 'bg-accent/5 border-accent/20',
  },
  [OrderStatus.RETURNED]: {
    label: 'Devolvido',
    icon: Undo2,
    color: 'text-mute',
    bg: 'bg-paper-2 border-hair',
  },
  [OrderStatus.FAILED]: {
    label: 'Falha no Pedido',
    icon: AlertTriangle,
    color: 'text-alert',
    bg: 'bg-alert/5 border-alert/20',
  },
};

export default function OrderTrackingPage() {
  const params = useParams();
  const orderId = params.orderId as string;

  const { data, isLoading } = useQuery<ApiResponse<Order>>({
    queryKey: ['order', orderId],
    queryFn: () => api.get(`/customer/orders/${orderId}`),
    enabled: !!orderId,
  });

  const order = data?.data;

  if (isLoading) {
    return (
      <div className="wrap py-8 animate-pulse space-y-4">
        <div className="h-8 bg-paper-2 rounded-theme w-1/3" />
        <div className="h-48 bg-paper-2 rounded-theme" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="wrap py-20 text-center">
        <ShoppingBag className="h-16 w-16 text-mute mx-auto mb-4" />
        <h2 className="text-xl font-bold mb-2 text-ink">Pedido não encontrado</h2>
        <p className="text-mute mb-6 font-mono text-sm">
          Verifique o número do pedido e tente novamente.
        </p>
        <Link href="/">
          <Button variant="ghost" className="font-mono text-xs">Voltar ao início</Button>
        </Link>
      </div>
    );
  }

  const status = statusConfig[order.status] || statusConfig[OrderStatus.PENDING_PAYMENT];
  const StatusIcon = status.icon;

  return (
    <div className="wrap py-8">
      <Link href="/minha-conta" className="text-sm text-mute hover:text-accent mb-6 inline-block font-mono">
        &larr; Voltar para minha conta
      </Link>

      {/* Status Header */}
      <div className={`rounded-theme border p-6 mb-6 ${status.bg}`}>
        <div className="flex items-center gap-3">
          <StatusIcon className={`h-8 w-8 ${status.color}`} aria-hidden="true" />
          <div>
            <h1 className={`text-xl font-bold ${status.color}`}>{status.label}</h1>
            <p className="text-sm text-mute font-mono">
              Pedido #{order.order_number}
            </p>
          </div>
        </div>
      </div>

      {/* Order Info */}
      <div className="card-editorial p-6 mb-6">
        <h2 className="font-semibold mb-4 text-ink">Itens do Pedido</h2>
        <div className="space-y-3">
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between text-sm">
              <span className="text-mute">
                {item.product_name}{' '}
                {item.variant_name ? `(${item.variant_name})` : ''} x{item.quantity}
              </span>
              <span className="text-ink font-mono">
                {formatPrice(item.total_price)}
              </span>
            </div>
          ))}
        </div>
        <div className="border-t border-hair pt-3 mt-3 space-y-1">
          <div className="flex justify-between text-sm">
            <span className="text-mute">Subtotal</span>
            <span className="text-ink font-mono">{formatPrice(order.subtotal)}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-success font-semibold">Desconto</span>
              <span className="text-success font-mono font-semibold">-{formatPrice(order.discount)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold pt-1 items-baseline">
            <span className="text-ink font-bold">Total</span>
            <span className="display text-2xl text-accent">{formatPrice(order.total)}</span>
          </div>
        </div>
      </div>

      {/* Status Timeline */}
      {order.status_history.length > 0 && (
        <div className="card-editorial p-6">
          <h2 className="font-semibold mb-4 text-ink">Histórico</h2>
          <div className="space-y-4">
            {[...order.status_history].reverse().map((entry, i) => {
              const entryStatus = statusConfig[entry.new_status];
              const Icon = entryStatus?.icon || Clock;
              return (
                <div key={entry.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <Icon className="h-5 w-5 text-accent" aria-hidden="true" />
                    {i < order.status_history.length - 1 && (
                      <div className="w-px flex-1 bg-hair my-1" />
                    )}
                  </div>
                  <div className="pb-4">
                    <p className="text-sm font-medium text-ink">
                      {entryStatus?.label || entry.new_status}
                    </p>
                    {entry.note && (
                      <p className="text-xs text-mute mt-1 font-mono">{entry.note}</p>
                    )}
                    <p className="text-xs text-mute mt-1 font-mono">
                      {new Date(entry.created_at).toLocaleString('pt-BR')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
