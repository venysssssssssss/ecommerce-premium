'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Mail, Phone, ShoppingBag, Download, UserX, MapPin, StickyNote, Save, Loader2, MessageCircle, ExternalLink, AlertTriangle, Shield } from 'lucide-react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { CustomerProfile, CustomerAvatar } from '@/components/customers/CustomerProfile';
import { StatusBadge } from '@fastshopping/ui';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

interface CustomerDetail {
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  total_orders: number;
  total_spent: number;
  first_order_at: string;
  last_order_at: string;
  whatsapp_consent?: {
    channel: string;
    opted_in: boolean;
    source: string;
    request_id: string;
    created_at: string;
    updated_at: string;
  } | null;
  addresses: {
    id: string;
    street: string;
    number: string;
    neighborhood: string;
    city: string;
    state: string;
    zip_code: string;
    recipient_name: string;
    recipient_phone: string;
  }[];
  orders: {
    id: string;
    order_number: string;
    status: string;
    total: number;
    item_count: number;
    created_at: string;
  }[];
  internal_notes?: string;
}

const statusLabels: Record<string, string> = {
  pending_payment: 'Ag. Pagamento',
  paid: 'Pago',
  confirmed: 'Confirmado',
  picking: 'Separando',
  shipped: 'Enviado',
  delivered: 'Entregue',
  canceled: 'Cancelado',
  refunded: 'Reembolsado',
};

function statusVariant(s: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (['delivered', 'paid', 'confirmed'].includes(s)) return 'success';
  if (['pending_payment'].includes(s)) return 'warning';
  if (['canceled', 'refunded'].includes(s)) return 'danger';
  if (['shipped', 'picking'].includes(s)) return 'info';
  return 'neutral';
}

export default function ClienteDetailPage() {
  const params = useParams();
  const qc = useQueryClient();
  const email = decodeURIComponent(params.id as string);
  const [showAnonymize, setShowAnonymize] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteLoaded, setNoteLoaded] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-customer-detail', email],
    queryFn: () => api.get<{ data: CustomerDetail }>(`/admin/customers/${encodeURIComponent(email)}`),
  });

  const customer = data?.data;

  const anonymizeMutation = useMutation({
    mutationFn: () => api.post(`/admin/customers/${encodeURIComponent(email)}/anonymize`, { reason: 'LGPD request' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-customers'] }); setShowAnonymize(false); },
  });

  const noteMutation = useMutation({
    mutationFn: (notes: string) => api.patch(`/admin/customers/${encodeURIComponent(email)}/notes`, { internal_notes: notes }),
    onSuccess: () => { /* note saved */ },
  });

  if (customer && !noteLoaded) {
    setNoteText(customer.internal_notes || '');
    setNoteLoaded(true);
  }

  const formatCurrency = (v: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  // WhatsApp URL
  const whatsappUrl = customer?.customer_phone
    ? `https://wa.me/55${customer.customer_phone.replace(/\D/g, '')}`
    : null;

  // Purchase chart data (simple sparkline placeholder)
  const purchaseData = customer?.orders
    ? [...customer.orders].reverse().map(o => ({
        date: new Date(o.created_at).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }),
        value: o.total,
      }))
    : [];

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-6 bg-white rounded w-32" />
        <div className="h-32 bg-white rounded-xl" />
        <div className="h-64 bg-white rounded-xl" />
      </div>
    );
  }

  if (!customer) {
    return <div className="text-center py-12 text-ink-500">Cliente nao encontrado</div>;
  }

  function handleExport() {
    const blob = new Blob([JSON.stringify(customer, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `cliente-${email}.json`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <Link href="/clientes" className="inline-flex items-center gap-1 text-ink-500 hover:text-ink-950 mb-4 text-sm">
        <ArrowLeft className="h-4 w-4" /> Voltar para Clientes
      </Link>

      {/* Customer profile header with KPIs */}
      <CustomerProfile customer={customer}>
        <div className="flex gap-2">
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary inline-flex items-center gap-2 text-sm px-3 py-2"
              aria-label="Abrir WhatsApp do cliente"
            >
              <MessageCircle className="h-4 w-4" /> WhatsApp
            </a>
          )}
          <button onClick={handleExport} className="btn-outline inline-flex items-center gap-1 text-sm px-3 py-2">
            <Download className="h-4 w-4" /> Exportar
          </button>
          <button onClick={() => setShowAnonymize(true)} className="btn-outline inline-flex items-center gap-1 text-sm px-3 py-2 text-[var(--danger)] hover:border-red-400/30">
            <UserX className="h-4 w-4" /> Anonimizar
          </button>
        </div>
      </CustomerProfile>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Orders with purchase chart */}
        <div className="lg:col-span-2 card-admin overflow-hidden">
          <h2 className="px-4 py-3 font-semibold border-b border-ink-200 flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-green-700" /> Pedidos ({customer.total_orders})
          </h2>

          {/* Purchase chart — simple bar visualization */}
          {purchaseData.length > 0 && (
            <div className="px-4 py-3 border-b border-ink-100">
              <p className="text-xs text-ink-500 mb-2">Historico de compras</p>
              <div className="flex items-end gap-1.5 h-24">
                {purchaseData.slice(-20).map((p, i) => {
                  const maxVal = Math.max(...purchaseData.map(d => d.value), 1);
                  const height = (p.value / maxVal) * 100;
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center justify-end group relative">
                      <div
                        className="w-full bg-green-200 hover:bg-green-500 rounded-t transition-colors min-h-[4px]"
                        style={{ height: `${Math.max(height, 4)}%` }}
                      />
                      <div className="absolute -top-8 bg-ink-950 text-white text-[10px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap">
                        {p.date}: {formatCurrency(p.value)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="overflow-x-hidden md:overflow-x-auto">
            <table className="w-full block md:table">
              <thead className="hidden md:table-header-group">
                <tr className="border-b border-ink-200 text-left text-xs font-medium text-ink-500 uppercase">
                  <th className="px-4 py-3">Pedido</th>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Itens</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="block md:table-row-group">
                {customer.orders.map(o => (
                  <tr key={o.id} className="block md:table-row mb-4 md:mb-0 border border-ink-200 md:border-0 md:border-b md:border-ink-200 rounded-lg md:rounded-none p-4 md:p-0 bg-white md:bg-transparent shadow-sm md:shadow-none hover:bg-ink-50 text-sm">
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Pedido</div>
                      <Link href={`/pedidos?search=${o.order_number}`} className="text-green-700 hover:underline font-mono text-xs text-right md:text-left">
                        {o.order_number}
                      </Link>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0 text-ink-500 text-xs">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Data</div>
                      <div className="text-right md:text-left">{new Date(o.created_at).toLocaleDateString('pt-BR')}</div>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Itens</div>
                      <div className="text-right md:text-left">{o.item_count}</div>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Status</div>
                      <StatusBadge variant={statusVariant(o.status)} showDot>
                        {statusLabels[o.status] || o.status}
                      </StatusBadge>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0 last:border-0 text-right font-semibold">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Total</div>
                      {formatCurrency(o.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* WhatsApp consent */}
        <div className="card-admin p-4">
          <h2 className="font-semibold mb-3 flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-green-700" /> Consentimento WhatsApp
          </h2>
          {customer.whatsapp_consent ? (
            <div className="space-y-2 text-sm">
              <StatusBadge variant={customer.whatsapp_consent.opted_in ? 'success' : 'danger'} showDot>
                {customer.whatsapp_consent.opted_in ? 'Opt-in confirmado' : 'Opt-out ativo'}
              </StatusBadge>
              <p className="text-ink-500 text-xs">Origem: {customer.whatsapp_consent.source || 'nao informada'}</p>
              <p className="text-ink-500 text-xs">Atualizado em {new Date(customer.whatsapp_consent.updated_at).toLocaleString('pt-BR')}</p>
              {customer.whatsapp_consent.request_id && (
                <p className="text-ink-500 text-[11px] font-mono break-all">Req: {customer.whatsapp_consent.request_id}</p>
              )}
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-green-700 hover:underline mt-1"
                >
                  <ExternalLink className="h-3 w-3" /> Abrir conversa no WhatsApp
                </a>
              )}
            </div>
          ) : (
            <p className="text-sm text-ink-500">Sem consentimento WhatsApp registrado.</p>
          )}
        </div>

        {/* Addresses */}
        <div className="card-admin p-4">
          <h2 className="font-semibold mb-3 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-green-700" /> Enderecos
          </h2>
          {customer.addresses.length === 0 ? (
            <p className="text-sm text-ink-500">Nenhum endereco registrado</p>
          ) : (
            <div className="space-y-3">
              {customer.addresses.map((a, i) => (
                <div key={i} className="bg-white rounded-lg p-3 text-sm">
                  <p className="font-medium">{a.recipient_name}</p>
                  <p className="text-ink-500 text-xs mt-0.5">{a.street}, {a.number}</p>
                  <p className="text-ink-500 text-xs">{a.neighborhood} — {a.city}/{a.state}</p>
                  <p className="text-ink-500 text-xs">CEP {a.zip_code}</p>
                  {a.recipient_phone && <p className="text-ink-500 text-xs mt-0.5">{a.recipient_phone}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Internal Notes */}
        <div className="card-admin p-4">
          <h2 className="font-semibold mb-3 flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-green-700" /> Nota Interna
          </h2>
          <textarea
            className="input-admin w-full h-24 resize-none text-sm"
            placeholder="Adicione notas internas sobre este cliente (visivel apenas para a equipe)..."
            value={noteText}
            onChange={e => setNoteText(e.target.value)}
          />
          <div className="flex justify-end mt-2">
            <button
              onClick={() => noteMutation.mutate(noteText)}
              disabled={noteMutation.isPending}
              className="inline-flex items-center gap-1.5 text-xs bg-accent text-ink-950 px-3 py-1.5 rounded-lg font-medium hover:shadow-md transition-all disabled:opacity-50"
            >
              {noteMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
              Salvar Nota
            </button>
          </div>
        </div>
      </div>

      {/* LGPD Anonymize Modal — detailed */}
      <ConfirmModal
        open={showAnonymize}
        title="Anonimizar Cliente (LGPD)"
        description={
          'Esta acao ira substituir nome, telefone e dados pessoais por "Anonimo" em TODOS os pedidos, ' +
          'carrinhos abandonados, reviews e consentimentos deste cliente.\n\n' +
          'Dados afetados:\n' +
          '- Nome e telefone em pedidos\n' +
          '- Dados de contato em carrinhos\n' +
          '- Autor de reviews\n' +
          '- Consentimentos LGPD\n\n' +
          'Esta acao e IRREVERSIVEL e registrada em auditoria para conformidade legal.'
        }
        variant="danger"
        confirmLabel="Sim, anonimizar permanentemente"
        loading={anonymizeMutation.isPending}
        onConfirm={() => anonymizeMutation.mutate()}
        onCancel={() => setShowAnonymize(false)}
      />
    </div>
  );
}
