'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellRing, CheckCheck, Eye, Mail, Save, Smartphone } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/hooks/usePermission';

interface Template {
  id: string;
  event_key: string;
  channel: string;
  subject: string;
  body: string;
  is_active: boolean;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

interface NotificationsResp {
  data: Notification[];
  meta: { unread_count: number };
}

const SAMPLE_VARS: Record<string, string> = {
  '{{customer_name}}': 'Maria Silva',
  '{{order_number}}': 'TC-1042',
  '{{order_id}}': '1042',
  '{{total}}': 'R$ 1.890,00',
  '{{tracking_code}}': 'BR123456789',
  '{{product_name}}': 'iPhone 15 Pro 256GB',
  '{{quantity}}': '3',
};

function renderPreview(value: string): string {
  let out = value;
  for (const [k, v] of Object.entries(SAMPLE_VARS)) out = out.split(k).join(v);
  return out;
}

function labelForEvent(key: string): string {
  switch (key) {
    case 'order_confirmed':
      return 'Pedido confirmado';
    case 'order_shipped':
      return 'Pedido enviado';
    case 'order_delivered':
      return 'Pedido entregue';
    case 'order_paid':
      return 'Pagamento confirmado';
    case 'low_stock':
      return 'Estoque baixo (interno)';
    case 'abandoned_cart':
      return 'Carrinho abandonado';
    case 'new_review':
      return 'Nova avaliação';
    default:
      return key.replace(/_/g, ' ');
  }
}

function channelIcon(channel: string) {
  return channel === 'push' ? (
    <Smartphone className="h-3.5 w-3.5 shrink-0" />
  ) : (
    <Mail className="h-3.5 w-3.5 shrink-0" />
  );
}

export default function NotificacoesPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'templates' | 'notifications'>('templates');

  const templatesQuery = useQuery<{ data: Template[] }>({
    queryKey: ['admin', 'notification-templates'],
    queryFn: () => api.get('/admin/notification-templates'),
    enabled: tab === 'templates',
  });

  const notificationsQuery = useQuery<NotificationsResp>({
    queryKey: ['admin', 'notifications'],
    queryFn: () => api.get('/admin/notifications', { limit: 30 }),
    enabled: tab === 'notifications',
  });

  const templates = templatesQuery.data?.data ?? [];

  const [activeId, setActiveId] = useState<string | null>(null);
  useEffect(() => {
    if (!activeId && templates.length > 0) {
      setActiveId(templates[0].id);
    }
  }, [activeId, templates]);

  const active = useMemo(
    () => templates.find((t) => t.id === activeId) || templates[0],
    [templates, activeId],
  );

  const [draft, setDraft] = useState<Template | null>(null);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    if (active) setDraft({ ...active });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, active?.subject, active?.body, active?.is_active]);

  const dirty =
    draft && active
      ? draft.subject !== active.subject ||
        draft.body !== active.body ||
        draft.is_active !== active.is_active
      : false;

  const saveTemplate = useMutation<
    unknown,
    Error,
    { id: string; subject: string; body: string; is_active: boolean }
  >({
    mutationFn: ({ id, ...body }) => api.patch(`/admin/notification-templates/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'notification-templates'] });
      toast.success('Template salvo');
    },
    onError: (err) => toast.error(err.message),
  });

  const markRead = useMutation<unknown, Error, string>({
    mutationFn: (id) => api.patch(`/admin/notifications/${id}/read`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'notifications'] });
    },
    onError: (err) => toast.error(err.message),
  });

  const markAllRead = useMutation<unknown, Error, void>({
    mutationFn: () => api.patch('/admin/notifications/read-all'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'notifications'] });
      toast.success('Notificações marcadas como lidas');
    },
    onError: (err) => toast.error(err.message),
  });

  function handleSave() {
    if (!draft) return;
    saveTemplate.mutate({
      id: draft.id,
      subject: draft.subject,
      body: draft.body,
      is_active: draft.is_active,
    });
  }

  const notifications = notificationsQuery.data?.data ?? [];
  const unreadCount = notificationsQuery.data?.meta.unread_count ?? 0;

  return (
    <PermissionGate
      permission="manage_settings"
      fallback={<p className="text-[#A0A0A0]">Sem permissão</p>}
    >
      <div>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Bell className="h-6 w-6 text-gold" />
            <div>
              <h1 className="text-2xl font-bold">Notificações</h1>
              <p className="text-xs text-[#A0A0A0]">
                Templates de e-mail/push e centro de notificações in-app
              </p>
            </div>
          </div>
        </div>

        <div className="flex gap-2 mb-6 border-b border-[#2E2E2E]">
          <button
            onClick={() => setTab('templates')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${
              tab === 'templates'
                ? 'text-gold border-gold'
                : 'text-[#A0A0A0] border-transparent hover:text-[#F5F5F5]'
            }`}
          >
            Templates
          </button>
          <button
            onClick={() => setTab('notifications')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors inline-flex items-center gap-2 ${
              tab === 'notifications'
                ? 'text-gold border-gold'
                : 'text-[#A0A0A0] border-transparent hover:text-[#F5F5F5]'
            }`}
          >
            Centro de notificações
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-gold text-[#0A0A0A]">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        {tab === 'templates' && (
          <>
            {templatesQuery.isLoading ? (
              <div className="card-admin p-12 animate-pulse h-64 bg-[#141414]" />
            ) : templatesQuery.isError ? (
              <div className="card-admin p-8 text-center">
                <p className="text-sm text-red-400 mb-3">
                  {templatesQuery.error?.message || 'Erro ao carregar templates'}
                </p>
                <button
                  onClick={() => templatesQuery.refetch()}
                  className="px-3 py-1.5 text-xs bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg hover:border-gold"
                >
                  Tentar novamente
                </button>
              </div>
            ) : templates.length === 0 ? (
              <div className="card-admin p-12 text-center">
                <Bell className="h-10 w-10 mx-auto mb-3 text-[#A0A0A0]" />
                <p className="text-[#A0A0A0] text-sm">
                  Nenhum template cadastrado para esta loja.
                </p>
                <p className="text-[10px] text-[#A0A0A0] mt-2">
                  Os templates padrão são criados automaticamente quando o seed roda.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <aside
                  className="lg:col-span-3 card-admin p-3 space-y-1"
                  data-testid="template-list"
                >
                  {templates.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        setActiveId(t.id);
                        setPreview(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all flex items-center justify-between ${
                        activeId === t.id
                          ? 'bg-gold/10 text-gold border border-gold/30'
                          : 'hover:bg-[#1A1A1A] text-[#A0A0A0]'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        {channelIcon(t.channel)}
                        {labelForEvent(t.event_key)}
                      </span>
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          t.is_active ? 'bg-emerald-400' : 'bg-gray-500'
                        }`}
                      />
                    </button>
                  ))}
                </aside>

                {draft && (
                  <section className="lg:col-span-9 card-admin p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className="text-base font-bold">
                          {labelForEvent(draft.event_key)}
                        </h2>
                        <p className="text-xs text-[#A0A0A0] font-mono">
                          {draft.event_key} • {draft.channel}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-2 text-xs text-[#A0A0A0] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.is_active}
                            onChange={(e) =>
                              setDraft({ ...draft, is_active: e.target.checked })
                            }
                            className="rounded"
                          />
                          {draft.is_active ? 'Ativo' : 'Desativado'}
                        </label>
                        <button
                          onClick={handleSave}
                          disabled={!dirty || saveTemplate.isPending}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-gold text-[#0A0A0A] rounded-lg text-xs font-semibold disabled:opacity-50"
                        >
                          <Save className="h-3 w-3" />{' '}
                          {saveTemplate.isPending ? 'Salvando…' : 'Salvar'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs text-[#A0A0A0] mb-1">
                          Assunto / Título
                        </label>
                        <input
                          type="text"
                          value={draft.subject}
                          onChange={(e) =>
                            setDraft({ ...draft, subject: e.target.value })
                          }
                          className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-sm focus:border-gold focus:outline-none"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs text-[#A0A0A0]">
                            Corpo da mensagem
                          </label>
                          <button
                            onClick={() => setPreview((p) => !p)}
                            className="text-xs text-gold hover:underline flex items-center gap-1"
                          >
                            <Eye className="h-3 w-3" /> {preview ? 'Editar' : 'Pré-visualizar'}
                          </button>
                        </div>
                        {preview ? (
                          <div
                            data-testid="template-preview"
                            className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-4 py-3 text-sm whitespace-pre-wrap min-h-[200px]"
                          >
                            <div className="text-xs text-[#A0A0A0] mb-2 pb-2 border-b border-[#2E2E2E]">
                              {renderPreview(draft.subject)}
                            </div>
                            {renderPreview(draft.body)}
                          </div>
                        ) : (
                          <textarea
                            value={draft.body}
                            onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                            rows={10}
                            className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-sm font-mono focus:border-gold focus:outline-none"
                          />
                        )}
                      </div>

                      <div>
                        <label className="block text-xs text-[#A0A0A0] mb-2">
                          Variáveis disponíveis (clique para inserir)
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {Object.keys(SAMPLE_VARS).map((v) => (
                            <button
                              key={v}
                              onClick={() =>
                                setDraft({ ...draft, body: draft.body + ' ' + v })
                              }
                              className="px-2 py-1 rounded-md text-xs font-mono bg-[#1A1A1A] border border-[#2E2E2E] text-gold hover:border-gold transition-all"
                            >
                              {v}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </section>
                )}
              </div>
            )}
          </>
        )}

        {tab === 'notifications' && (
          <div>
            <div className="flex justify-end mb-4">
              <button
                onClick={() => markAllRead.mutate()}
                disabled={unreadCount === 0 || markAllRead.isPending}
                className="inline-flex items-center gap-2 px-3 py-2 bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg text-xs text-[#A0A0A0] hover:text-[#F5F5F5] disabled:opacity-50"
              >
                <CheckCheck className="h-3 w-3" /> Marcar todas como lidas
              </button>
            </div>

            {notificationsQuery.isLoading ? (
              <div className="space-y-2">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="card-admin p-4 h-16 animate-pulse bg-[#141414]"
                  />
                ))}
              </div>
            ) : notificationsQuery.isError ? (
              <div className="card-admin p-8 text-center">
                <p className="text-sm text-red-400 mb-3">
                  {notificationsQuery.error?.message || 'Erro ao carregar notificações'}
                </p>
                <button
                  onClick={() => notificationsQuery.refetch()}
                  className="px-3 py-1.5 text-xs bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg hover:border-gold"
                >
                  Tentar novamente
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="card-admin p-12 text-center">
                <BellRing className="h-10 w-10 mx-auto mb-3 text-[#A0A0A0]" />
                <p className="text-[#A0A0A0] text-sm">Nenhuma notificação</p>
              </div>
            ) : (
              <div className="space-y-2">
                {notifications.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => !n.is_read && markRead.mutate(n.id)}
                    data-testid={`notification-${n.id}`}
                    className={`w-full text-left card-admin p-4 flex items-start gap-3 transition-all ${
                      n.is_read ? 'opacity-60' : 'border-gold/30'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                        n.is_read ? 'bg-gray-500' : 'bg-gold'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold">{n.title}</p>
                      <p className="text-xs text-[#A0A0A0] mt-1">{n.message}</p>
                      <p className="text-[10px] text-[#A0A0A0] mt-2">
                        {n.created_at
                          ? new Date(n.created_at).toLocaleString('pt-BR')
                          : '—'}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </PermissionGate>
  );
}
