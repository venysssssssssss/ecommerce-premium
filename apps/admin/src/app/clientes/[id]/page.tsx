'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Mail, Phone, ShoppingBag, Download, UserX, MapPin, StickyNote, Save, Loader2, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { api } from '@/lib/api';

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

const statusColors: Record<string, string> = {
  pending_payment: 'bg-[#FFF4E5] text-[#A66A00]',
  paid: 'bg-ink-100 text-ink-700',
  confirmed: 'bg-indigo-500/10 text-indigo-400',
  picking: 'bg-ink-100 text-ink-700',
  shipped: 'bg-cyan-500/10 text-cyan-400',
  delivered: 'bg-green-50 text-green-700',
  canceled: 'bg-[var(--danger-tint)] text-[var(--danger)]',
  refunded: 'bg-[#FFF4E5] text-[#A66A00]',
};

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

  // Load notes when customer data arrives
  if (customer && !noteLoaded) {
    setNoteText(customer.internal_notes || '');
    setNoteLoaded(true);
  }

  const ticketMedio = customer && customer.total_orders > 0
    ? customer.total_spent / customer.total_orders
    : 0;

  const formatCurrency = (v: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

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
    return <div className="text-center py-12 text-ink-500">Cliente não encontrado</div>;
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

      {/* Header */}
      <div className="card-admin p-6 mb-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-green-50 flex items-center justify-center">
              <span className="text-2xl font-bold text-green-700">{customer.customer_name.charAt(0).toUpperCase()}</span>
            </div>
            <div>
              <h1 className="text-2xl font-bold">{customer.customer_name}</h1>
              <div className="flex items-center gap-4 mt-1 text-sm text-ink-500">
                <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {customer.customer_email}</span>
                {customer.customer_phone && (
                  <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {customer.customer_phone}</span>
                )}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={handleExport} className="btn-outline inline-flex items-center gap-1 text-sm px-3 py-2">
              <Download className="h-4 w-4" /> Exportar
            </button>
            <button onClick={() => setShowAnonymize(true)} className="btn-outline inline-flex items-center gap-1 text-sm px-3 py-2 text-[var(--danger)] hover:border-red-400/30">
              <UserX className="h-4 w-4" /> Anonimizar
            </button>
          </div>
        </div>

        {/* Metrics */}
          <div className="grid grid-cols-5 gap-4 mt-6 pt-6 border-t border-ink-200">
          <div>
            <p className="text-xs text-ink-500 uppercase">Total Pedidos</p>
            <p className="text-2xl font-bold mt-1">{customer.total_orders}</p>
          </div>
          <div>
            <p className="text-xs text-ink-500 uppercase">Gasto Total</p>
            <p className="text-2xl font-bold mt-1 text-green-700">{formatCurrency(customer.total_spent)}</p>
          </div>
          <div>
            <p className="text-xs text-ink-500 uppercase">Ticket Médio</p>
            <p className="text-2xl font-bold mt-1 text-ink-700">{formatCurrency(ticketMedio)}</p>
          </div>
          <div>
            <p className="text-xs text-ink-500 uppercase">Primeiro Pedido</p>
            <p className="text-lg font-semibold mt-1">{new Date(customer.first_order_at).toLocaleDateString('pt-BR')}</p>
          </div>
          <div>
            <p className="text-xs text-ink-500 uppercase">Último Pedido</p>
            <p className="text-lg font-semibold mt-1">{new Date(customer.last_order_at).toLocaleDateString('pt-BR')}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Orders */}
        <div className="lg:col-span-2 card-admin overflow-hidden">
          <h2 className="px-4 py-3 font-semibold border-b border-ink-200 flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-green-700" /> Pedidos
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-ink-200 text-left text-xs font-medium text-ink-500 uppercase">
                  <th className="px-4 py-3">Pedido</th>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Itens</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {customer.orders.map(o => (
                  <tr key={o.id} className="border-b border-ink-200 hover:bg-ink-50 text-sm">
                    <td className="px-4 py-3">
                      <Link href={`/pedidos?open=${o.id}`} className="text-green-700 hover:underline font-mono text-xs">
                        {o.order_number}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-ink-500 text-xs">
                      {new Date(o.created_at).toLocaleDateString('pt-BR')}
                    </td>
                    <td className="px-4 py-3">{o.item_count}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[o.status] || 'bg-gray-500/10 text-gray-400'}`}>
                        {statusLabels[o.status] || o.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrency(o.total)}</td>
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
              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${customer.whatsapp_consent.opted_in ? 'bg-green-50 text-green-700' : 'bg-[var(--danger-tint)] text-[var(--danger)]'}`}>
                {customer.whatsapp_consent.opted_in ? 'Opt-in confirmado' : 'Opt-out ativo'}
              </span>
              <p className="text-ink-500 text-xs">Origem: {customer.whatsapp_consent.source || 'não informada'}</p>
              <p className="text-ink-500 text-xs">Atualizado em {new Date(customer.whatsapp_consent.updated_at).toLocaleString('pt-BR')}</p>
              {customer.whatsapp_consent.request_id && (
                <p className="text-ink-500 text-[11px] font-mono break-all">Req: {customer.whatsapp_consent.request_id}</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-ink-500">Sem consentimento WhatsApp registrado.</p>
          )}
        </div>

        {/* Addresses */}
        <div className="card-admin p-4">
          <h2 className="font-semibold mb-3 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-green-700" /> Endereços
          </h2>
          {customer.addresses.length === 0 ? (
            <p className="text-sm text-ink-500">Nenhum endereço registrado</p>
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
            placeholder="Adicione notas internas sobre este cliente (visível apenas para a equipe)..."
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

      {/* Anonymize Modal */}
      {showAnonymize && (
        <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50" onClick={() => setShowAnonymize(false)}>
          <div className="card-admin p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-2">Anonimizar Cliente</h2>
            <p className="text-sm text-ink-500 mb-4">
              Isso substituirá nome e telefone por &quot;Anônimo&quot; em todos os pedidos deste cliente. Esta ação é irreversível e registrada em auditoria.
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setShowAnonymize(false)} className="btn-outline px-4 py-2 rounded-lg text-sm">Cancelar</button>
              <button
                onClick={() => anonymizeMutation.mutate()}
                disabled={anonymizeMutation.isPending}
                className="bg-red-500 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-red-600"
              >
                {anonymizeMutation.isPending ? 'Anonimizando...' : 'Confirmar Anonimização'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
