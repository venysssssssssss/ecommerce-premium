'use client';

import { useState } from 'react';
import { X, ArrowRight, RotateCcw, Mail, Printer, Truck, FileText, Save, Loader2, AlertTriangle } from 'lucide-react';

function NfePendingProvider({ orderId }: { orderId: string }) {
  const [showAlert, setShowAlert] = useState(false);

  return (
    <div className="text-center py-3">
      <FileText className="h-6 w-6 mx-auto mb-1 text-premium-muted/30" />
      <p className="text-xs text-premium-muted mb-2">NF-e ainda não emitida para este pedido</p>
      <button
        onClick={() => setShowAlert(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-gold/30 bg-gold/5 text-gold hover:bg-gold/10 transition-colors"
        aria-label={`Emitir NF-e para o pedido ${orderId}`}
      >
        <FileText className="h-3 w-3" />
        Emitir NF-e
      </button>
      {showAlert && (
        <div className="mt-3 flex items-start gap-2 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg text-left" role="alert">
          <AlertTriangle className="h-4 w-4 text-yellow-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-xs text-yellow-300 font-medium">Provedor fiscal não configurado</p>
            <p className="text-[10px] text-yellow-400/70 mt-0.5">
              Configure um provedor de NF-e (ex: Focus NFe, Bling, eNotas) nas configurações para habilitar a emissão automática.
            </p>
          </div>
          <button
            onClick={() => setShowAlert(false)}
            className="text-yellow-400/50 hover:text-yellow-300"
            aria-label="Fechar aviso"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}


interface OrderItem {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  status: string;
  total: number;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  items_count: number;
  created_at: string;
  items: any[];
  addresses: any[];
  payments: any[];
  status_history: any[];
  shipping_method: string;
  tracking_code?: string;
  notes?: string;
  coupon_code?: string;
  nfe_number?: string;
  nfe_key?: string;
}

interface OrderDetailModalProps {
  order: OrderItem;
  onClose: () => void;
  statusLabels: Record<string, string>;
  statusColors: Record<string, string>;
  getNextStatuses: (status: string) => string[];
  onStatusChange: (orderId: string, status: string, note: string) => void;
  onRefund: (order: OrderItem) => void;
  onResendEmail: (orderId: string) => void;
  onTrackingUpdate: (orderId: string, code: string) => void;
  isTrackingPending?: boolean;
  isResendPending?: boolean;
  formatCurrency: (v: number) => string;
}

export function OrderDetailModal({
  order,
  onClose,
  statusLabels,
  statusColors,
  getNextStatuses,
  onStatusChange,
  onRefund,
  onResendEmail,
  onTrackingUpdate,
  isTrackingPending,
  isResendPending,
  formatCurrency,
}: OrderDetailModalProps) {
  const [editingTracking, setEditingTracking] = useState(false);
  const [trackingInput, setTrackingInput] = useState(order.tracking_code || '');

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes do pedido ${order.order_number}`}
    >
      <div
        className="card-admin p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold">{order.order_number}</h2>
            <p className="text-xs text-premium-muted">
              {new Date(order.created_at).toLocaleString('pt-BR')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-xs px-2 py-0.5 rounded-full border ${statusColors[order.status] || ''}`}>
              {statusLabels[order.status] || order.status}
            </span>
            <button
              onClick={onClose}
              className="p-1 text-premium-muted hover:text-premium-text"
              aria-label="Fechar detalhes"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Customer + Financial */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <p className="text-xs text-premium-muted mb-1 uppercase font-medium">Cliente</p>
            <p className="text-sm font-semibold">{order.customer_name}</p>
            <p className="text-sm text-premium-muted">{order.customer_email}</p>
            {order.customer_phone && <p className="text-sm text-premium-muted">{order.customer_phone}</p>}
          </div>
          <div>
            <p className="text-xs text-premium-muted mb-1 uppercase font-medium">Financeiro</p>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-premium-muted">Subtotal</span>
                <span>{formatCurrency(order.subtotal)}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between">
                  <span className="text-premium-muted">Desconto</span>
                  <span className="text-red-400">-{formatCurrency(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-premium-muted">Frete</span>
                <span>{formatCurrency(order.shipping_cost)}</span>
              </div>
              <div className="flex justify-between font-bold text-gold pt-1 border-t border-border">
                <span>Total</span>
                <span>{formatCurrency(order.total)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Items */}
        <div className="mb-6">
          <p className="text-xs text-premium-muted mb-2 uppercase font-medium">
            Itens ({order.items_count})
          </p>
          <div className="space-y-2">
            {order.items?.map((item: any) => (
              <div key={item.id} className="flex items-center justify-between bg-surface/50 p-3 rounded-lg">
                <div className="flex items-center gap-3">
                  {item.image_url && (
                    <img
                      src={item.image_url}
                      alt={item.product_name || ''}
                      className="w-10 h-10 rounded object-cover bg-surface"
                    />
                  )}
                  <div>
                    <p className="text-sm">{item.product_name}</p>
                    {item.variant_name && (
                      <p className="text-xs text-premium-muted">
                        {item.variant_name} — SKU: {item.sku}
                      </p>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-sm font-mono text-premium-muted">
                    {item.quantity}x {formatCurrency(item.unit_price)}
                  </span>
                  <p className="text-sm font-semibold">{formatCurrency(item.total_price)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Status Timeline */}
        {order.status_history?.length > 0 && (
          <div className="mb-6">
            <p className="text-xs text-premium-muted mb-3 uppercase font-medium">Linha do Tempo</p>
            <div className="relative pl-6">
              <div className="absolute left-[7px] top-2 bottom-2 w-0.5 bg-border" />
              <div className="space-y-4">
                {[...order.status_history].reverse().map((h: any, i: number) => (
                  <div key={h.id || i} className="relative">
                    <div
                      className={`absolute left-[-18px] top-1.5 w-3 h-3 rounded-full border-2 ${
                        i === 0 ? 'bg-blue-400 border-blue-400' : 'bg-surface border-premium-muted'
                      }`}
                    />
                    <div>
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`text-xs px-1.5 py-0.5 rounded-full border ${statusColors[h.new_status] || ''}`}>
                          {statusLabels[h.new_status] || h.new_status}
                        </span>
                        <span className="text-xs text-premium-muted">
                          {new Date(h.created_at).toLocaleString('pt-BR')}
                        </span>
                      </div>
                      {h.note && <p className="text-xs text-premium-muted mt-1">{h.note}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Payments */}
        {order.payments?.length > 0 && (
          <div className="mb-6">
            <p className="text-xs text-premium-muted mb-2 uppercase font-medium">Pagamentos</p>
            {order.payments.map((p: any) => (
              <div key={p.id} className="flex items-center justify-between bg-surface/50 p-2 rounded-lg mb-1 text-sm">
                <span className="capitalize">{p.method}</span>
                <div className="flex items-center gap-3">
                  <span>{formatCurrency(p.amount)}</span>
                  <span className="text-xs px-1.5 py-0.5 rounded bg-surface text-premium-muted">{p.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Address */}
        {order.addresses?.length > 0 && (
          <div className="mb-6">
            <p className="text-xs text-premium-muted mb-2 uppercase font-medium">Endereço de Entrega</p>
            {order.addresses.map((a: any) => (
              <div key={a.id} className="text-sm bg-surface/50 p-3 rounded-lg">
                <p className="font-medium">{a.recipient_name}</p>
                <p className="text-premium-muted">{a.street}, {a.number} — {a.neighborhood}</p>
                <p className="text-premium-muted">{a.city}/{a.state} — {a.zip_code}</p>
              </div>
            ))}
          </div>
        )}

        {/* Tracking */}
        <div className="mb-6">
          <p className="text-xs text-premium-muted mb-2 uppercase font-medium flex items-center gap-2">
            <Truck className="h-3.5 w-3.5" /> Rastreio e Envio
          </p>
          <div className="bg-surface/50 p-4 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-premium-muted">Método de Envio:</span>
              <span className="text-sm font-medium">{order.shipping_method || 'Não informado'}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm text-premium-muted whitespace-nowrap">Código de Rastreio:</span>
              {editingTracking ? (
                <div className="flex items-center gap-2 flex-1">
                  <input
                    className="input-admin flex-1 text-sm py-1.5"
                    placeholder="BR123456789XX"
                    value={trackingInput}
                    onChange={(e) => setTrackingInput(e.target.value.toUpperCase())}
                    autoFocus
                    aria-label="Código de rastreio"
                  />
                  <button
                    onClick={() => {
                      onTrackingUpdate(order.id, trackingInput);
                      setEditingTracking(false);
                    }}
                    disabled={isTrackingPending}
                    className="p-1.5 text-gold hover:bg-gold/10 rounded transition-colors"
                    aria-label="Salvar rastreio"
                  >
                    {isTrackingPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => setEditingTracking(false)}
                    className="p-1.5 text-premium-muted hover:text-white"
                    aria-label="Cancelar edição de rastreio"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-1">
                  <span className={`text-sm font-mono ${order.tracking_code ? 'text-gold' : 'text-premium-muted'}`}>
                    {order.tracking_code || '—'}
                  </span>
                  <button
                    onClick={() => { setTrackingInput(order.tracking_code || ''); setEditingTracking(true); }}
                    className="text-xs text-gold hover:underline"
                  >
                    {order.tracking_code ? 'Editar' : 'Adicionar'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* NF-e */}
        <div className="mb-6">
          <p className="text-xs text-premium-muted mb-2 uppercase font-medium flex items-center gap-2">
            <FileText className="h-3.5 w-3.5" /> Documentos Fiscais
          </p>
          <div className="bg-surface/50 p-4 rounded-lg">
            {order.nfe_number ? (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-premium-muted">NF-e:</span>
                  <span className="font-mono text-gold">{order.nfe_number}</span>
                </div>
                {order.nfe_key && (
                  <div className="flex justify-between text-sm">
                    <span className="text-premium-muted">Chave:</span>
                    <span className="font-mono text-xs text-premium-muted">{order.nfe_key}</span>
                  </div>
                )}
              </div>
            ) : (
              <NfePendingProvider orderId={order.id} />
            
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2 pt-4 border-t border-border">
          {getNextStatuses(order.status).map((next) => (
            <button
              key={next}
              onClick={() => onStatusChange(order.id, next, 'Manual transition')}
              className="btn-gold px-4 py-2 rounded-lg text-sm flex items-center gap-2"
              aria-label={`Mover para ${statusLabels[next]}`}
            >
              <ArrowRight className="h-4 w-4" /> {statusLabels[next]}
            </button>
          ))}
          {['paid', 'confirmed'].includes(order.status) && (
            <button
              onClick={() => onRefund(order)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors"
              aria-label="Solicitar reembolso"
            >
              <RotateCcw className="h-4 w-4" /> Reembolso
            </button>
          )}
          <button
            onClick={() => onResendEmail(order.id)}
            disabled={isResendPending}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-surface text-premium-muted border border-border hover:text-premium-text transition-colors"
            aria-label="Reenviar e-mail do pedido"
          >
            <Mail className="h-4 w-4" /> Reenviar E-mail
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-surface text-premium-muted border border-border hover:text-premium-text transition-colors"
            aria-label="Imprimir pedido"
          >
            <Printer className="h-4 w-4" /> Imprimir
          </button>
        </div>
      </div>
    </div>
  );
}
