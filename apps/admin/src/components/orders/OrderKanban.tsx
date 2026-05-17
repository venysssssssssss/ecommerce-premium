'use client';

import { ArrowRight } from 'lucide-react';

interface KanbanColumn {
  key: string;
  label: string;
  icon: string;
}

interface OrderItem {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  status: string;
  total: number;
  items_count: number;
  created_at: string;
  [key: string]: any;
}

interface OrderKanbanProps {
  columns: KanbanColumn[];
  ordersByStatus: Record<string, OrderItem[]>;
  statusLabels: Record<string, string>;
  onSelectOrder: (order: OrderItem) => void;
  onStatusChange: (orderId: string, newStatus: string) => void;
  getNextStatuses: (status: string) => string[];
  formatCurrency: (v: number) => string;
}

export function OrderKanban({
  columns,
  ordersByStatus,
  statusLabels,
  onSelectOrder,
  onStatusChange,
  getNextStatuses,
  formatCurrency,
}: OrderKanbanProps) {
  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex gap-4" style={{ minWidth: 'max-content' }}>
        {columns.map((col) => (
          <div key={col.key} className="w-72 flex-shrink-0">
            <div className="flex items-center justify-between mb-3 px-1">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                {col.icon} {col.label}
              </h3>
              <span className="text-xs bg-surface px-2 py-0.5 rounded-full text-premium-muted">
                {ordersByStatus[col.key]?.length || 0}
              </span>
            </div>
            <div className="space-y-3">
              {ordersByStatus[col.key]?.map((order) => (
                <div
                  key={order.id}
                  className="card-admin p-4 cursor-pointer hover:border-gold/30 transition-all"
                  onClick={() => onSelectOrder(order)}
                  role="button"
                  tabIndex={0}
                  aria-label={`Pedido ${order.order_number} — ${order.customer_name}`}
                  onKeyDown={(e) => { if (e.key === 'Enter') onSelectOrder(order); }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs text-gold">{order.order_number}</span>
                    <span className="text-xs text-premium-muted">
                      {new Date(order.created_at).toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                  <p className="text-sm font-medium truncate">{order.customer_name}</p>
                  <p className="text-xs text-premium-muted mb-2">{order.customer_email}</p>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-gold">{formatCurrency(order.total)}</span>
                    <span className="text-xs text-premium-muted">{order.items_count} itens</span>
                  </div>
                  {getNextStatuses(order.status).length > 0 && (
                    <div className="flex gap-1 mt-3 pt-3 border-t border-border flex-wrap">
                      {getNextStatuses(order.status).map((next) => (
                        <button
                          key={next}
                          onClick={(e) => {
                            e.stopPropagation();
                            onStatusChange(order.id, next);
                          }}
                          className="text-xs px-2 py-1 rounded bg-surface hover:bg-gold/10 hover:text-gold transition-colors flex items-center gap-1"
                          aria-label={`Mover para ${statusLabels[next] || next}`}
                        >
                          <ArrowRight className="h-3 w-3" /> {statusLabels[next] || next}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
