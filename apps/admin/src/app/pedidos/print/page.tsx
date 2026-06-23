'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useSearchParams } from 'next/navigation';
import { Printer, ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

function formatCurrency(v: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
}

export default function OrderPrintPage() {
  const params = useSearchParams();
  const orderId = params.get('id');
  const [format, setFormat] = useState<'a4' | 'thermal'>('a4');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-order', orderId],
    queryFn: () => api.get<{ data: any }>(`/admin/orders/${orderId}`),
    enabled: !!orderId,
  });

  const order = data?.data;

  if (!orderId) {
    return (
      <div className="p-8 text-center text-ink-500">
        <p>Nenhum pedido selecionado.</p>
        <Link href="/pedidos" className="text-green-700 hover:underline mt-2 inline-block">
          Voltar aos pedidos
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-green-700" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="p-8 text-center text-ink-500">
        <p>Pedido nao encontrado.</p>
        <Link href="/pedidos" className="text-green-700 hover:underline mt-2 inline-block">
          Voltar aos pedidos
        </Link>
      </div>
    );
  }

  const address = order.addresses?.[0];

  return (
    <div>
      {/* Controls */}
      <div className="flex items-center justify-between mb-6 no-print">
        <Link href="/pedidos" className="flex items-center gap-2 text-sm text-ink-500 hover:text-green-700 transition-colors">
          <ArrowLeft className="h-4 w-4" /> Voltar aos Pedidos
        </Link>
        <div className="flex items-center gap-2">
          <div className="flex gap-1 bg-ink-100 rounded-lg p-1">
            <button
              onClick={() => setFormat('a4')}
              className={`px-3 py-1.5 text-xs rounded-md font-medium transition-colors ${
                format === 'a4' ? 'bg-white text-ink-950 shadow-sm' : 'text-ink-500 hover:text-ink-950'
              }`}
            >
              A4
            </button>
            <button
              onClick={() => setFormat('thermal')}
              className={`px-3 py-1.5 text-xs rounded-md font-medium transition-colors ${
                format === 'thermal' ? 'bg-white text-ink-950 shadow-sm' : 'text-ink-500 hover:text-ink-950'
              }`}
            >
              Termica 80mm
            </button>
          </div>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-accent text-ink-950 rounded-xl text-sm font-semibold hover:shadow-md transition-all"
            aria-label="Imprimir pedido"
          >
            <Printer className="h-4 w-4" /> Imprimir
          </button>
        </div>
      </div>

      {/* A4 layout */}
      {format === 'a4' && (
        <div className="print-content bg-white text-ink-950 p-8 rounded-xl max-w-3xl mx-auto" id="print-order">
          <style>{`
            @media print {
              body { background: white !important; }
              .no-print { display: none !important; }
              .print-content {
                box-shadow: none !important;
                border: none !important;
                padding: 0 !important;
                max-width: none !important;
                margin: 0 !important;
              }
              @page { margin: 15mm; }
            }
          `}</style>

          <div className="flex justify-between items-start border-b-2 border-gray-200 pb-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">FAST SHOPPING</h1>
              <p className="text-sm text-gray-500">Loja de Celulares e Acessorios</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-gray-900">{order.order_number}</p>
              <p className="text-sm text-gray-500">
                {new Date(order.created_at).toLocaleDateString('pt-BR', {
                  day: '2-digit', month: 'long', year: 'numeric',
                })}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 mb-6">
            <div>
              <h3 className="text-xs font-bold text-gray-500 uppercase mb-2">Cliente</h3>
              <p className="font-semibold">{order.customer_name}</p>
              <p className="text-sm text-gray-600">{order.customer_email}</p>
              {order.customer_phone && <p className="text-sm text-gray-600">{order.customer_phone}</p>}
            </div>
            {address && (
              <div>
                <h3 className="text-xs font-bold text-gray-500 uppercase mb-2">Endereco de Entrega</h3>
                <p className="font-semibold">{address.recipient_name}</p>
                <p className="text-sm text-gray-600">
                  {address.street}, {address.number}
                  {address.complement && ` — ${address.complement}`}
                </p>
                <p className="text-sm text-gray-600">
                  {address.neighborhood} — {address.city}/{address.state}
                </p>
                <p className="text-sm text-gray-600">CEP: {address.zip_code}</p>
              </div>
            )}
          </div>

          <h3 className="text-xs font-bold text-gray-500 uppercase mb-2">Itens do Pedido</h3>
          <table className="w-full mb-6 text-sm">
            <thead>
              <tr className="border-b-2 border-gray-200">
                <th className="text-left py-2 font-semibold text-gray-700">Produto</th>
                <th className="text-center py-2 font-semibold text-gray-700">Qtd</th>
                <th className="text-right py-2 font-semibold text-gray-700">Unit.</th>
                <th className="text-right py-2 font-semibold text-gray-700">Total</th>
              </tr>
            </thead>
            <tbody>
              {order.items?.map((item: any) => (
                <tr key={item.id} className="border-b border-gray-100">
                  <td className="py-2">
                    <p className="font-medium">{item.product_name}</p>
                    {item.variant_name && (
                      <p className="text-xs text-gray-500">{item.variant_name} — SKU: {item.sku}</p>
                    )}
                  </td>
                  <td className="py-2 text-center">{item.quantity}</td>
                  <td className="py-2 text-right">{formatCurrency(item.unit_price)}</td>
                  <td className="py-2 text-right font-semibold">{formatCurrency(item.total_price)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end mb-6">
            <div className="w-64 space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">Subtotal</span><span>{formatCurrency(order.subtotal)}</span></div>
              {order.discount > 0 && (<div className="flex justify-between text-red-600"><span>Desconto</span><span>-{formatCurrency(order.discount)}</span></div>)}
              {order.coupon_code && (<div className="flex justify-between text-xs text-gray-500"><span>Cupom</span><span className="font-mono">{order.coupon_code}</span></div>)}
              <div className="flex justify-between"><span className="text-gray-500">Frete</span><span>{formatCurrency(order.shipping_cost)}</span></div>
              <div className="flex justify-between font-bold text-lg pt-2 border-t-2 border-gray-200"><span>Total</span><span>{formatCurrency(order.total)}</span></div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 mb-6 text-sm">
            <div>
              <h3 className="text-xs font-bold text-gray-500 uppercase mb-2">Envio</h3>
              <p>Metodo: {order.shipping_method || '—'}</p>
              <p>Rastreio: <span className="font-mono">{order.tracking_code || '—'}</span></p>
            </div>
            <div>
              <h3 className="text-xs font-bold text-gray-500 uppercase mb-2">Pagamento</h3>
              {order.payments?.map((p: any) => (
                <p key={p.id}>{p.method} — {formatCurrency(p.amount)} ({p.status})</p>
              ))}
            </div>
          </div>

          {order.notes && (
            <div className="mb-6">
              <h3 className="text-xs font-bold text-gray-500 uppercase mb-2">Observacoes</h3>
              <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded">{order.notes}</p>
            </div>
          )}

          <div className="text-center text-xs text-gray-400 pt-4 border-t border-gray-200">
            FastShopping — {new Date().toLocaleDateString('pt-BR')} — Documento interno
          </div>
        </div>
      )}

      {/* Thermal 80mm layout */}
      {format === 'thermal' && (
        <div className="print-content bg-white text-gray-900 mx-auto" style={{ maxWidth: '300px', fontFamily: 'monospace' }} id="print-order">
          <style>{`
            @media print {
              body { background: white !important; margin: 0; }
              .no-print { display: none !important; }
              .print-content {
                box-shadow: none !important;
                border: none !important;
                padding: 0 !important;
                max-width: 72mm !important;
                margin: 0 auto !important;
                font-size: 12px !important;
              }
              @page { margin: 2mm; size: 80mm auto; }
            }
          `}</style>

          <div className="text-center mb-3 pt-2">
            <p className="font-bold text-base">FAST SHOPPING</p>
            <p className="text-xs">Loja de Celulares e Acessorios</p>
            <div className="border-t border-dashed border-gray-300 my-2" />
            <p className="font-bold">{order.order_number}</p>
            <p className="text-xs">{new Date(order.created_at).toLocaleDateString('pt-BR')}</p>
          </div>

          <div className="border-t border-dashed border-gray-300 my-2" />

          <div className="text-xs mb-2">
            <p className="font-bold">Cliente:</p>
            <p>{order.customer_name}</p>
            {order.customer_phone && <p>{order.customer_phone}</p>}
          </div>

          <div className="border-t border-dashed border-gray-300 my-2" />

          <p className="font-bold text-xs mb-1">Itens:</p>
          {order.items?.map((item: any) => (
            <div key={item.id} className="text-xs mb-1">
              <div className="flex justify-between">
                <span className="truncate max-w-[180px]">{item.quantity}x {item.product_name}</span>
                <span className="font-bold">{formatCurrency(item.total_price)}</span>
              </div>
              {item.variant_name && <p className="text-gray-500">{item.variant_name}</p>}
            </div>
          ))}

          <div className="border-t border-dashed border-gray-300 my-2" />

          <div className="text-xs space-y-0.5">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(order.subtotal)}</span></div>
            {order.discount > 0 && <div className="flex justify-between"><span>Desconto</span><span>-{formatCurrency(order.discount)}</span></div>}
            <div className="flex justify-between"><span>Frete</span><span>{formatCurrency(order.shipping_cost)}</span></div>
            <div className="flex justify-between font-bold text-sm pt-1 border-t border-dashed border-gray-300"><span>TOTAL</span><span>{formatCurrency(order.total)}</span></div>
          </div>

          {order.payments?.map((p: any) => (
            <p key={p.id} className="text-xs mt-1">{p.method} — {p.status}</p>
          ))}

          {address && (
            <>
              <div className="border-t border-dashed border-gray-300 my-2" />
              <div className="text-xs">
                <p className="font-bold">Entrega:</p>
                <p>{address.street}, {address.number}</p>
                <p>{address.neighborhood} — {address.city}/{address.state}</p>
                <p>CEP {address.zip_code}</p>
              </div>
            </>
          )}

          <div className="border-t border-dashed border-gray-300 my-3" />
          <p className="text-center text-xs text-gray-500">Obrigado pela preferencia!</p>
          <p className="text-center text-xs text-gray-400">FastShopping</p>
          <div className="border-t border-dashed border-gray-300 mt-2 mb-2" />
        </div>
      )}
    </div>
  );
}
