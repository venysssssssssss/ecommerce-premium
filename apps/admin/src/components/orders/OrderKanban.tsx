'use client';

import { ArrowRight, Clock, ShoppingBag } from 'lucide-react';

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

function CustomerAvatar({ name }: { name: string }) {
  const bg = hashColor(name || '?');
  const initials = (name || '?')
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase())
    .slice(0, 2)
    .join('');

  return (
    <div
      className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
      style={{ background: bg }}
    >
      {initials}
    </div>
  );
}

function timeSince(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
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
  let renderedFirst = false;

  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex gap-4" style={{ minWidth: 'max-content' }}>
        {columns.map((col) => {
          const colOrders = ordersByStatus[col.key] || [];
          const colRevenue = colOrders.reduce((sum, o) => sum + o.total, 0);

          return (
            <div key={col.key} className="w-72 flex-shrink-0">
              {/* Column header */}
              <div className="flex items-center justify-between mb-3 px-1">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  {col.icon} {col.label}
                </h3>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-green-700">
                    {formatCurrency(colRevenue)}
                  </span>
                  <span className="text-xs bg-white px-2 py-0.5 rounded-full text-ink-500">
                    {colOrders.length}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {colOrders.map((order) => {
                  const dataTour = !renderedFirst ? 'order-row-0' : undefined;
                  renderedFirst = true;

                  return (
                    <div
                      key={order.id}
                      data-tour={dataTour}
                      className="card-admin p-4 cursor-pointer hover:border-green-300 transition-all group"
                      onClick={() => onSelectOrder(order)}
                      role="button"
                      tabIndex={0}
                      aria-label={`Pedido ${order.order_number} — ${order.customer_name}`}
                      onKeyDown={(e) => { if (e.key === 'Enter') onSelectOrder(order); }}
                    >
                    {/* Top row */}
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-xs text-green-700">{order.order_number}</span>
                      <div className="flex items-center gap-1 text-[10px] text-ink-400">
                        <Clock className="h-2.5 w-2.5" />
                        {timeSince(order.created_at)}
                      </div>
                    </div>

                    {/* Customer row with avatar */}
                    <div className="flex items-center gap-2 mb-2">
                      <CustomerAvatar name={order.customer_name} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{order.customer_name}</p>
                        <p className="text-xs text-ink-500 truncate">{order.customer_email}</p>
                      </div>
                    </div>

                    {/* Bottom row */}
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-green-700">{formatCurrency(order.total)}</span>
                      <span className="text-xs text-ink-500 flex items-center gap-1">
                        <ShoppingBag className="h-3 w-3" /> {order.items_count}
                      </span>
                    </div>

                    {/* Transition buttons */}
                    {getNextStatuses(order.status).length > 0 && (
                      <div className="flex gap-1 mt-3 pt-3 border-t border-ink-200 flex-wrap">
                        {getNextStatuses(order.status).map((next) => (
                          <button
                            key={next}
                            onClick={(e) => {
                              e.stopPropagation();
                              onStatusChange(order.id, next);
                            }}
                            className="text-xs px-2 py-1 rounded bg-white hover:bg-green-50 hover:text-green-700 transition-colors flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                            aria-label={`Mover para ${statusLabels[next] || next}`}
                          >
                            <ArrowRight className="h-3 w-3" /> {statusLabels[next] || next}
                          </button>
                        ))}
                      </div>
                    )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
