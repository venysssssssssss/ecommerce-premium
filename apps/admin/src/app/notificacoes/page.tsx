'use client';

import { useEffect, useMemo, useState, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellRing, CheckCheck, Eye, Mail, Save, Smartphone, Monitor, SmartphoneIcon, Search } from 'lucide-react';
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
  '{{store_name}}': 'FastShopping Store',
};

const ALL_VARIABLES = Object.entries(SAMPLE_VARS).map(([k, v]) => ({ key: k, label: v }));

function renderPreview(value: string): string {
  let out = value;
  for (const [k, v] of Object.entries(SAMPLE_VARS)) out = out.split(k).join(v);
  return out;
}

function labelForEvent(key: string): string {
  const map: Record<string, string> = {
    order_confirmed: 'Pedido confirmado',
    order_shipped: 'Pedido enviado',
    order_delivered: 'Pedido entregue',
    order_paid: 'Pagamento confirmado',
    low_stock: 'Estoque baixo (interno)',
    abandoned_cart: 'Carrinho abandonado',
    new_review: 'Nova avaliacao',
  };
  return map[key] || key.replace(/_/g, ' ');
}

function channelIcon(channel: string) {
  return channel === 'push' ? <Smartphone className="h-3.5 w-3.5 shrink-0" /> : <Mail className="h-3.5 w-3.5 shrink-0" />;
}

/** Auto-complete on {{ variables */
function VariableAutocomplete({ value, onChange, textareaRef }: { value: string; onChange: (v: string) => void; textareaRef: React.RefObject<HTMLTextAreaElement | null> }) {
  const [show, setShow] = useState(false);
  const [search, setSearch] = useState('');
  const [cursorIdx, setCursorIdx] = useState(0);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const handler = () => {
      const cursorPos = ta.selectionStart;
      const textBefore = value.slice(0, cursorPos);
      const match = textBefore.match(/\{\{[^{}]*$/);
      if (match) {
        setSearch(match[0].slice(2));
        setCursorIdx(cursorPos);
        setShow(true);
      } else {
        setShow(false);
      }
    };
    ta.addEventListener('keyup', handler);
    return () => ta.removeEventListener('keyup', handler);
  }, [value, textareaRef]);

  const filtered = ALL_VARIABLES.filter(v => v.key.toLowerCase().includes(search.toLowerCase()));

  if (!show || filtered.length === 0) return null;

  return (
    <div className="absolute z-10 mt-1 w-64 bg-white border border-ink-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
      {filtered.map(v => (
        <button
          key={v.key}
          type="button"
          onClick={() => {
            const before = value.slice(0, cursorIdx - search.length - 2);
            const after = value.slice(cursorIdx);
            onChange(before + v.key + ' ' + after);
            setShow(false);
          }}
          className="w-full text-left px-3 py-2 text-xs hover:bg-ink-50 flex items-center gap-2"
        >
          <code className="text-green-700 font-mono shrink-0">{v.key}</code>
          <span className="text-ink-400">{v.label}</span>
        </button>
      ))}
    </div>
  );
}

/** Group notifications by date */
function groupByDate(notifications: Notification[]): { label: string; items: Notification[] }[] {
  const groups: Record<string, Notification[]> = {};
  const today = new Date().toLocaleDateString('pt-BR');
  const yesterday = new Date(Date.now() - 86400000).toLocaleDateString('pt-BR');
  const weekAgo = new Date(Date.now() - 7 * 86400000);

  notifications.forEach(n => {
    const d = new Date(n.created_at);
    const dateStr = d.toLocaleDateString('pt-BR');
    let key: string;
    if (dateStr === today) key = 'Hoje';
    else if (dateStr === yesterday) key = 'Ontem';
    else if (d >= weekAgo) key = 'Esta semana';
    else key = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
    if (!groups[key]) groups[key] = [];
    groups[key].push(n);
  });

  return Object.entries(groups).map(([label, items]) => ({ label, items }));
}

export default function NotificacoesPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'templates' | 'notifications'>('templates');
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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
    if (!activeId && templates.length > 0) setActiveId(templates[0].id);
  }, [activeId, templates]);

  const active = useMemo(() => templates.find((t) => t.id === activeId) || templates[0], [templates, activeId]);

  const [draft, setDraft] = useState<Template | null>(null);

  useEffect(() => {
    if (active) setDraft({ ...active });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, active?.subject, active?.body, active?.is_active]);

  const dirty = draft && active
    ? draft.subject !== active.subject || draft.body !== active.body || draft.is_active !== active.is_active
    : false;

  const saveTemplate = useMutation<unknown, Error, { id: string; subject: string; body: string; is_active: boolean }>({
    mutationFn: ({ id, ...body }) => api.patch(`/admin/notification-templates/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'notification-templates'] });
      toast.success('Template salvo');
    },
    onError: (err) => toast.error(err.message),
  });

  const markRead = useMutation<unknown, Error, string>({
    mutationFn: (id) => api.patch(`/admin/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'notifications'] }),
    onError: (err) => toast.error(err.message),
  });

  const markAllRead = useMutation<unknown, Error, void>({
    mutationFn: () => api.patch('/admin/notifications/read-all'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'notifications'] });
      toast.success('Todas marcadas como lidas');
    },
    onError: (err) => toast.error(err.message),
  });

  function handleSave() {
    if (!draft) return;
    saveTemplate.mutate({ id: draft.id, subject: draft.subject, body: draft.body, is_active: draft.is_active });
  }

  const notifications = notificationsQuery.data?.data ?? [];
  const unreadCount = notificationsQuery.data?.meta.unread_count ?? 0;
  const grouped = useMemo(() => groupByDate(notifications), [notifications]);

  return (
    <PermissionGate permission="manage_settings" fallback={<p className="text-ink-500">Sem permissao</p>}>
      <div>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Bell className="h-6 w-6 text-green-700" />
            <div>
              <h1 className="text-2xl font-bold">Notificacoes</h1>
              <p className="text-xs text-ink-500">Templates e centro de notificacoes in-app</p>
            </div>
          </div>
        </div>

        <div className="flex gap-2 mb-6 border-b border-ink-200">
          <button onClick={() => setTab('templates')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${tab === 'templates' ? 'text-green-700 border-accent' : 'text-ink-500 border-transparent hover:text-ink-950'}`}>
            Templates
          </button>
          <button onClick={() => setTab('notifications')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors inline-flex items-center gap-2 ${tab === 'notifications' ? 'text-green-700 border-accent' : 'text-ink-500 border-transparent hover:text-ink-950'}`}>
            Centro de notificacoes
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-accent text-ink-950 animate-pulse">{unreadCount}</span>
            )}
          </button>
        </div>

        {/* Templates tab */}
        {tab === 'templates' && (
          <>
            {templatesQuery.isLoading ? (
              <div className="card-admin p-12 animate-pulse h-64 bg-ink-50" />
            ) : templatesQuery.isError ? (
              <div className="card-admin p-8 text-center">
                <p className="text-sm text-[var(--danger)] mb-3">{templatesQuery.error?.message || 'Erro ao carregar'}</p>
                <button onClick={() => templatesQuery.refetch()} className="px-3 py-1.5 text-xs bg-white border border-ink-200 rounded-lg">Tentar novamente</button>
              </div>
            ) : templates.length === 0 ? (
              <div className="card-admin p-12 text-center">
                <Bell className="h-10 w-10 mx-auto mb-3 text-ink-400" />
                <p className="text-ink-500 text-sm">Nenhum template cadastrado.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <aside className="lg:col-span-3 card-admin p-3 space-y-1">
                  {templates.map((t) => (
                    <button key={t.id} onClick={() => { setActiveId(t.id); }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all flex items-center justify-between ${
                        activeId === t.id ? 'bg-green-50 text-green-700 border border-green-300' : 'hover:bg-white text-ink-500'
                      }`}>
                      <span className="flex items-center gap-2 truncate">{channelIcon(t.channel)} {labelForEvent(t.event_key)}</span>
                      <span className={`w-2 h-2 rounded-full shrink-0 ${t.is_active ? 'bg-green-500' : 'bg-ink-300'}`} />
                    </button>
                  ))}
                </aside>

                {draft && (
                  <section className="lg:col-span-9 card-admin p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className="text-base font-bold">{labelForEvent(draft.event_key)}</h2>
                        <p className="text-xs text-ink-500 font-mono">{draft.event_key} &middot; {draft.channel}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-2 text-xs text-ink-500 cursor-pointer">
                          <input type="checkbox" checked={draft.is_active} onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })} className="rounded" />
                          {draft.is_active ? 'Ativo' : 'Desativado'}
                        </label>
                        <button onClick={handleSave} disabled={!dirty || saveTemplate.isPending}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-accent text-ink-950 rounded-lg text-xs font-semibold disabled:opacity-50">
                          <Save className="h-3 w-3" /> {saveTemplate.isPending ? 'Salvando...' : 'Salvar'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="label-field">Assunto / Titulo</label>
                        <input type="text" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                          className="input-admin w-full" />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="label-field">Corpo da mensagem (HTML)</label>
                        </div>
                        <textarea
                          ref={textareaRef}
                          value={draft.body}
                          onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                          rows={12}
                          className="input-admin w-full font-mono text-xs"
                        />
                      </div>

                      {/* Variable autocomplete */}
                      <div>
                        <label className="block text-xs text-ink-500 mb-2">Variaveis disponiveis (digite {'{{'} para buscar)</label>
                        <div className="flex flex-wrap gap-1.5">
                          {ALL_VARIABLES.map((v) => (
                            <button key={v.key} onClick={() => setDraft({ ...draft, body: draft.body + ' ' + v.key })}
                              className="px-2 py-1 rounded-md text-xs font-mono bg-white border border-ink-200 text-green-700 hover:border-accent transition-all">
                              {v.key}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* HTML Preview iframe + mobile/desktop toggle */}
                    <div className="mt-6 border-t border-ink-200 pt-4">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-500">Preview do e-mail</h3>
                        <div className="flex rounded-md border border-ink-200 overflow-hidden text-[10px]">
                          <button onClick={() => setPreviewMode('desktop')}
                            className={`flex items-center gap-1 px-2.5 py-1.5 font-semibold transition-colors ${previewMode === 'desktop' ? 'bg-accent text-ink-950' : 'bg-white text-ink-500'}`}>
                            <Monitor className="h-3 w-3" /> Desktop
                          </button>
                          <button onClick={() => setPreviewMode('mobile')}
                            className={`flex items-center gap-1 px-2.5 py-1.5 font-semibold transition-colors ${previewMode === 'mobile' ? 'bg-accent text-ink-950' : 'bg-white text-ink-500'}`}>
                            <SmartphoneIcon className="h-3 w-3" /> Mobile
                          </button>
                        </div>
                      </div>
                      <div className={`border border-ink-200 rounded-lg overflow-hidden bg-white ${previewMode === 'mobile' ? 'mx-auto' : ''}`}
                           style={previewMode === 'mobile' ? { width: 375 } : undefined}>
                        <div className="bg-ink-100 px-3 py-1.5 border-b border-ink-200 flex items-center gap-1.5 text-[10px] text-ink-500">
                          <span className="w-2 h-2 rounded-full bg-[var(--danger)]" />
                          <span className="w-2 h-2 rounded-full bg-[var(--warning)]" />
                          <span className="w-2 h-2 rounded-full bg-accent" />
                          <span className="ml-2">{draft.subject}</span>
                        </div>
                        <iframe
                          srcDoc={`
                            <!DOCTYPE html>
                            <html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
                            <style>body{font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif;padding:16px;color:#0A0A0B;line-height:1.6;font-size:14px}</style>
                            </head><body>${renderPreview(draft.body)}</body></html>
                          `}
                          className="w-full border-0"
                          style={{ height: previewMode === 'mobile' ? 480 : 360 }}
                          title="Preview do e-mail"
                        />
                      </div>
                    </div>
                  </section>
                )}
              </div>
            )}
          </>
        )}

        {/* Notifications feed tab */}
        {tab === 'notifications' && (
          <div>
            <div className="flex justify-end mb-4">
              <button onClick={() => markAllRead.mutate()} disabled={unreadCount === 0 || markAllRead.isPending}
                className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-ink-200 rounded-lg text-xs text-ink-500 hover:text-ink-950 disabled:opacity-50">
                <CheckCheck className="h-3 w-3" /> Marcar todas como lidas
              </button>
            </div>

            {notificationsQuery.isLoading ? (
              <div className="space-y-2">{[0, 1, 2, 3].map(i => <div key={i} className="card-admin p-4 h-16 animate-pulse bg-ink-50" />)}</div>
            ) : notificationsQuery.isError ? (
              <div className="card-admin p-8 text-center">
                <p className="text-sm text-[var(--danger)] mb-3">{notificationsQuery.error?.message || 'Erro ao carregar'}</p>
                <button onClick={() => notificationsQuery.refetch()} className="px-3 py-1.5 text-xs bg-white border border-ink-200 rounded-lg">Tentar novamente</button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="card-admin p-12 text-center">
                <BellRing className="h-10 w-10 mx-auto mb-3 text-ink-400" />
                <p className="text-ink-500 text-sm">Nenhuma notificacao</p>
              </div>
            ) : (
              <div className="space-y-6">
                {grouped.map((group) => (
                  <div key={group.label}>
                    <p className="text-xs font-semibold text-ink-500 uppercase tracking-wider mb-2 px-1">{group.label}</p>
                    <div className="space-y-1">
                      {group.items.map((n) => (
                        <button key={n.id} onClick={() => !n.is_read && markRead.mutate(n.id)}
                          className={`w-full text-left card-admin p-4 flex items-start gap-3 transition-all hover:shadow-sm ${
                            n.is_read ? 'opacity-60' : 'ring-1 ring-green-300'
                          }`}>
                          {!n.is_read && <span className="w-2 h-2 rounded-full mt-1.5 shrink-0 bg-accent" />}
                          {n.is_read && <span className="w-2 h-2 rounded-full mt-1.5 shrink-0 bg-ink-300" />}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold">{n.title}</p>
                            <p className="text-xs text-ink-500 mt-1">{n.message}</p>
                            <p className="text-[10px] text-ink-400 mt-2">
                              {new Date(n.created_at).toLocaleString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </PermissionGate>
  );
}
