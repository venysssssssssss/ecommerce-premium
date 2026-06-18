'use client';

import { useState } from 'react';
import { X, ArrowRight, RotateCcw, Mail, Printer, Truck, FileText, Save, Loader2, AlertTriangle, CheckCircle2, XCircle, Clock, MapPin, Copy, MessageSquare, User } from 'lucide-react';
import { Drawer } from '@/components/ui/Drawer';
import { StatusBadge } from '@fastshopping/ui';
import Link from 'next/link';

function NfePendingProvider({ orderId }: { orderId: string }) {
  const [showAlert, setShowAlert] = useState(false);

  return (
    <div className="text-center py-3">
      <FileText className="h-6 w-6 mx-auto mb-1 text-ink-500/30" />
      <p className="text-xs text-ink-500 mb-2">NF-e ainda nao emitida para este pedido</p>
      <button
        onClick={() => setShowAlert(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-green-300 bg-green-50/60 text-green-700 hover:bg-green-50 transition-colors"
        aria-label={`Emitir NF-e para o pedido ${orderId}`}
      >
        <FileText className="h-3 w-3" />
        Emitir NF-e
      </button>
      {showAlert && (
        <div className="mt-3 flex items-start gap-2 p-3 bg-[#FFF4E5] border border-[#E08A1E]/20 rounded-lg text-left" role="alert">
          <AlertTriangle className="h-4 w-4 text-[#A66A00] shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-xs text-yellow-300 font-medium">Provedor fiscal nao configurado</p>
            <p className="text-[10px] text-[#A66A00]/70 mt-0.5">
              Configure um provedor de NF-e (ex: Focus NFe, Bling, eNotas) nas configuracoes para habilitar a emissao automatica.
            </p>
          </div>
          <button
            onClick={() => setShowAlert(false)}
            className="text-[#A66A00]/50 hover:text-yellow-300"
            aria-label="Fechar aviso"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}

function paymentStatusVariant(status: string): 'success' | 'warning' | 'danger' | 'neutral' {
  switch(status) {
    case 'paid': case 'approved': return 'success';
    case 'pending': case 'in_process': return 'warning';
    case 'rejected': case 'cancelled': case 'refunded': return 'danger';
    default: return 'neutral';
  }
}

function statusVariant(s: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (['delivered', 'paid', 'confirmed'].includes(s)) return 'success';
  if (['pending_payment', 'payment_under_review'].includes(s)) return 'warning';
  if (['canceled', 'refunded', 'failed'].includes(s)) return 'danger';
  if (['shipped', 'out_for_delivery', 'picking', 'ready_for_pickup'].includes(s)) return 'info';
  return 'neutral';
}

function timeSince(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* noop */ }
  }
  return (
    <button
      onClick={handleCopy}
      className="p-1 text-ink-400 hover:text-green-700 transition-colors"
      title="Copiar"
      aria-label="Copiar"
    >
      {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-green-700" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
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
  getNextStatuses: (status: string) => string[];
  onStatusChange: (orderId: string, status: string, note: string) => void;
  onRefund: (order: OrderItem) => void;
  onResendEmail: (orderId: string) => void;
  onTrackingUpdate: (orderId: string, code: string) => void;
  onNoteAdd?: (orderId: string, note: string) => void;
  isTrackingPending?: boolean;
  isResendPending?: boolean;
  formatCurrency: (v: number) => string;
}

export function OrderDetailModal({
  order,
  onClose,
  statusLabels,
  getNextStatuses,
  onStatusChange,
  onRefund,
  onResendEmail,
  onTrackingUpdate,
  onNoteAdd,
  isTrackingPending,
  isResendPending,
  formatCurrency,
}: OrderDetailModalProps) {
  const [editingTracking, setEditingTracking] = useState(false);
  const [trackingInput, setTrackingInput] = useState(order.tracking_code || '');
  const [newNote, setNewNote] = useState('');

  const address = order.addresses?.[0];

  function buildMapsUrl(addr: any): string {
    const query = encodeURIComponent(`${addr.street}, ${addr.number}, ${addr.neighborhood}, ${addr.city}, ${addr.state}, ${addr.zip_code}`);
    return `https://www.google.com/maps/search/?api=1&query=${query}`;
  }

  return (
    <Drawer
      open={true}
      onClose={onClose}
      title={`Pedido ${order.order_number}`}
      width="500px"
    >
      <div className="space-y-6">
        {/* Header + Status */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs text-ink-500">
              {new Date(order.created_at).toLocaleString('pt-BR')}
            </p>
            <StatusBadge variant={statusVariant(order.status)} showDot>
              {statusLabels[order.status] || order.status}
            </StatusBadge>
          </div>
        </div>

        {/* Customer + Financial */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-ink-500 mb-1 uppercase font-medium">Cliente</p>
            <p className="text-sm font-semibold">{order.customer_name}</p>
            <p className="text-sm text-ink-500">{order.customer_email}</p>
            {order.customer_phone && <p className="text-sm text-ink-500">{order.customer_phone}</p>}
          </div>
          <div>
            <p className="text-xs text-ink-500 mb-1 uppercase font-medium">Financeiro</p>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-500">Subtotal</span>
                <span>{formatCurrency(order.subtotal)}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between">
                  <span className="text-ink-500">Desconto</span>
                  <span className="text-[var(--danger)]">-{formatCurrency(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-ink-500">Frete</span>
                <span>{formatCurrency(order.shipping_cost)}</span>
              </div>
              <div className="flex justify-between font-bold text-green-700 pt-1 border-t border-ink-200">
                <span>Total</span>
                <span>{formatCurrency(order.total)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Items with thumbnails and product links */}
        <div>
          <p className="text-xs text-ink-500 mb-2 uppercase font-medium">
            Itens ({order.items_count})
          </p>
          <div className="space-y-2">
            {order.items?.map((item: any) => (
              <div key={item.id} className="flex items-center justify-between bg-ink-50 p-3 rounded-lg">
                <div className="flex items-center gap-3 min-w-0">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.product_name || ''}
                      className="w-10 h-10 rounded object-cover bg-white shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded bg-white flex items-center justify-center shrink-0">
                      <FileText className="h-4 w-4 text-ink-300" />
                    </div>
                  )}
                  <div className="min-w-0">
                    {item.product_id ? (
                      <Link href={`/produtos/${item.product_id}`} className="text-sm text-green-700 hover:underline block truncate">
                        {item.product_name}
                      </Link>
                    ) : (
                      <p className="text-sm truncate">{item.product_name}</p>
                    )}
                    {item.variant_name && (
                      <p className="text-xs text-ink-500 truncate">
                        {item.variant_name} — SKU: {item.sku}
                      </p>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0 ml-2">
                  <span className="text-sm font-mono text-ink-500">
                    {item.quantity}x {formatCurrency(item.unit_price)}
                  </span>
                  <p className="text-sm font-semibold">{formatCurrency(item.total_price)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Status Timeline — vertical with icons */}
        {order.status_history?.length > 0 && (
          <div>
            <p className="text-xs text-ink-500 mb-3 uppercase font-medium">Linha do Tempo</p>
            <div className="relative pl-8">
              <div className="absolute left-[15px] top-2 bottom-2 w-0.5 bg-ink-200" />
              <div className="space-y-4">
                {[...order.status_history].reverse().map((h: any, i: number) => (
                  <div key={h.id || i} className="relative">
                    <div
                      className={`absolute left-[-26px] top-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                        i === 0
                          ? 'bg-green-500 border-green-500'
                          : 'bg-white border-ink-300'
                      }`}
                    >
                      {i === 0 ? (
                        <CheckCircle2 className="h-3 w-3 text-white" />
                      ) : (
                        <Clock className="h-3 w-3 text-ink-400" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-0.5">
                        <StatusBadge variant={statusVariant(h.new_status)} showDot>
                          {statusLabels[h.new_status] || h.new_status}
                        </StatusBadge>
                        <span className="text-xs text-ink-500">
                          {new Date(h.created_at).toLocaleString('pt-BR')}
                        </span>
                      </div>
                      {h.note && <p className="text-xs text-ink-500 mt-1">{h.note}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Payments — visual status */}
        {order.payments?.length > 0 && (
          <div>
            <p className="text-xs text-ink-500 mb-2 uppercase font-medium">Pagamentos</p>
            {order.payments.map((p: any) => (
              <div key={p.id} className="flex items-center justify-between bg-ink-50 p-3 rounded-lg mb-1">
                <div className="flex items-center gap-2">
                  <span className="capitalize text-sm">{p.method === 'pix' ? 'PIX' : p.method}</span>
                  <StatusBadge variant={paymentStatusVariant(p.status)} showDot>
                    {p.status}
                  </StatusBadge>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-sm">{formatCurrency(p.amount)}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Address — Brazilian format + maps link */}
        {address && (
          <div>
            <p className="text-xs text-ink-500 mb-2 uppercase font-medium flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5" /> Endereco de Entrega
            </p>
            <div className="text-sm bg-ink-50 p-3 rounded-lg">
              <p className="font-medium">{address.recipient_name}</p>
              <p className="text-ink-500">
                {address.street}, {address.number}
                {address.complement && ` — ${address.complement}`}
              </p>
              <p className="text-ink-500">
                {address.neighborhood} — {address.city}/{address.state}
              </p>
              <div className="flex items-center gap-1 text-ink-500 mt-1">
                <span>CEP {address.zip_code}</span>
                <CopyButton text={address.zip_code} />
              </div>
              <a
                href={buildMapsUrl(address)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-green-700 hover:underline mt-2"
              >
                <MapPin className="h-3 w-3" /> Ver no Google Maps
              </a>
            </div>
          </div>
        )}

        {/* Tracking */}
        <div>
          <p className="text-xs text-ink-500 mb-2 uppercase font-medium flex items-center gap-2">
            <Truck className="h-3.5 w-3.5" /> Rastreio e Envio
          </p>
          <div className="bg-ink-50 p-4 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-500">Metodo de Envio:</span>
              <span className="text-sm font-medium">{order.shipping_method || 'Nao informado'}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm text-ink-500 whitespace-nowrap">Codigo de Rastreio:</span>
              {editingTracking ? (
                <div className="flex items-center gap-2 flex-1">
                  <input
                    className="input-admin flex-1 text-sm py-1.5"
                    placeholder="BR123456789XX"
                    value={trackingInput}
                    onChange={(e) => setTrackingInput(e.target.value.toUpperCase())}
                    autoFocus
                    aria-label="Codigo de rastreio"
                  />
                  <button
                    onClick={() => {
                      onTrackingUpdate(order.id, trackingInput);
                      setEditingTracking(false);
                    }}
                    disabled={isTrackingPending}
                    className="p-1.5 text-green-700 hover:bg-green-50 rounded transition-colors"
                    aria-label="Salvar rastreio"
                  >
                    {isTrackingPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => setEditingTracking(false)}
                    className="p-1.5 text-ink-500 hover:text-ink-950"
                    aria-label="Cancelar edicao de rastreio"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-1">
                  <span className={`text-sm font-mono ${order.tracking_code ? 'text-green-700' : 'text-ink-500'}`}>
                    {order.tracking_code || '—'}
                  </span>
                  <button
                    onClick={() => { setTrackingInput(order.tracking_code || ''); setEditingTracking(true); }}
                    className="text-xs text-green-700 hover:underline"
                  >
                    {order.tracking_code ? 'Editar' : 'Adicionar'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* NF-e */}
        <div>
          <p className="text-xs text-ink-500 mb-2 uppercase font-medium flex items-center gap-2">
            <FileText className="h-3.5 w-3.5" /> Documentos Fiscais
          </p>
          <div className="bg-ink-50 p-4 rounded-lg">
            {order.nfe_number ? (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-ink-500">NF-e:</span>
                  <span className="font-mono text-green-700">{order.nfe_number}</span>
                </div>
                {order.nfe_key && (
                  <div className="flex justify-between text-sm">
                    <span className="text-ink-500">Chave:</span>
                    <span className="font-mono text-xs text-ink-500">{order.nfe_key}</span>
                  </div>
                )}
              </div>
            ) : (
              <NfePendingProvider orderId={order.id} />
            )}
          </div>
        </div>

        {/* Internal notes with avatar + timestamp */}
        <div>
          <p className="text-xs text-ink-500 mb-2 uppercase font-medium flex items-center gap-2">
            <MessageSquare className="h-3.5 w-3.5" /> Notas Internas
          </p>
          <div className="space-y-2">
            {order.notes && (
              <div className="bg-ink-50 p-3 rounded-lg">
                <div className="flex items-center gap-2 mb-1">
                  <User className="h-3.5 w-3.5 text-green-700" />
                  <span className="text-xs text-green-700 font-medium">Equipe</span>
                  <span className="text-[10px] text-ink-400">
                    {timeSince(order.created_at)}
                  </span>
                </div>
                <p className="text-sm text-ink-600 whitespace-pre-wrap">{order.notes}</p>
              </div>
            )}
            <div className="flex gap-2">
              <textarea
                className="input-admin flex-1 text-sm h-16 resize-none"
                placeholder="Adicionar nota interna..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
              />
              <button
                onClick={() => {
                  if (newNote.trim() && onNoteAdd) {
                    onNoteAdd(order.id, newNote.trim());
                    setNewNote('');
                  }
                }}
                disabled={!newNote.trim()}
                className="btn-primary px-3 py-2 self-end text-xs"
                aria-label="Adicionar nota"
              >
                <Save className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Contextual Actions */}
        <div className="flex flex-wrap gap-2 pt-4 border-t border-ink-200 sticky bottom-0 bg-white pb-2" data-tour="order-status-update">
          {getNextStatuses(order.status).map((next) => (
            <button
              key={next}
              onClick={() => onStatusChange(order.id, next, 'Manual transition')}
              className="btn-primary px-4 py-2 rounded-lg text-sm flex items-center gap-2"
              aria-label={`Mover para ${statusLabels[next]}`}
            >
              <ArrowRight className="h-4 w-4" /> {statusLabels[next]}
            </button>
          ))}
          {['paid', 'confirmed'].includes(order.status) && (
            <button
              onClick={() => onRefund(order)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--danger-tint)] text-[var(--danger)] border border-[var(--danger)]/20 hover:bg-red-500/20 transition-colors"
              aria-label="Solicitar reembolso"
            >
              <RotateCcw className="h-4 w-4" /> Reembolso
            </button>
          )}
          <button
            onClick={() => onResendEmail(order.id)}
            disabled={isResendPending}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-white text-ink-500 border border-ink-200 hover:text-ink-950 transition-colors"
            aria-label="Reenviar e-mail do pedido"
          >
            <Mail className="h-4 w-4" /> Reenviar E-mail
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-white text-ink-500 border border-ink-200 hover:text-ink-950 transition-colors"
            aria-label="Imprimir pedido"
          >
            <Printer className="h-4 w-4" /> Imprimir
          </button>
        </div>
      </div>
    </Drawer>
  );
}
