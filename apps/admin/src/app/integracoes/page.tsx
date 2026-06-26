'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check, Copy, Key, Plug, Plus, Send, Trash2,
  Webhook as WebhookIcon, X, CreditCard, Mail,
  Smartphone, Loader2, Eye, RefreshCw, Clock
} from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/hooks/usePermission';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { Badge } from '@/components/ui/Badge';

interface Webhook {
  id: string;
  url: string;
  events: string[];
  is_active: boolean;
  created_at: string;
}

interface ApiKeyEntry {
  id: string;
  name: string;
  key_prefix: string;
  is_active: boolean;
  created_at: string;
  last_used_at?: string;
}

interface WebhookCreateResp {
  data: { id: string; secret: string };
}
interface ApiKeyCreateResp {
  data: { id: string; key: string; key_prefix: string };
}
interface TestResp {
  data: { status_code?: number; ok: boolean; body?: string; error?: string; latency_ms?: number };
}

const EVENT_GROUPS: Record<string, string[]> = {
  'Pedidos': ['order.created', 'order.paid', 'order.shipped', 'order.delivered', 'order.canceled'],
  'Produtos': ['product.created', 'product.updated', 'product.deleted'],
  'Estoque': ['inventory.low_stock', 'inventory.updated'],
  'Clientes': ['customer.registered', 'customer.updated'],
  'Reviews': ['review.posted', 'review.updated'],
};

function isValidUrl(value: string): boolean {
  try { const u = new URL(value); return u.protocol === 'http:' || u.protocol === 'https:'; } catch { return false; }
}

/** Animated status dot */
function StatusDot({ status }: { status: 'connected' | 'disconnected' | 'error' }) {
  const colors = { connected: 'bg-green-500', disconnected: 'bg-ink-300', error: 'bg-[var(--danger)]' };
  return (
    <span className="relative flex h-2.5 w-2.5">
      <span className={`absolute inline-flex h-full w-full rounded-full ${colors[status]} ${status === 'connected' ? 'animate-ping opacity-75' : ''}`} />
      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${colors[status]}`} />
    </span>
  );
}

export default function IntegracoesPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'services' | 'webhooks' | 'keys'>('services');

  // Webhooks form
  const [showWhForm, setShowWhForm] = useState(false);
  const [whUrl, setWhUrl] = useState('');
  const [whEvents, setWhEvents] = useState<Set<string>>(new Set());

  // Keys form
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [keyName, setKeyName] = useState('');

  const [revealedSecret, setRevealedSecret] = useState<{ label: string; value: string } | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<{ type: 'webhook' | 'key'; id: string; label: string } | null>(null);

  // Provider modals + test results
  const [activeModal, setActiveModal] = useState<'stripe' | 'mercadopago' | 'email' | 'whatsapp' | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { status: 'loading' | 'success' | 'error'; message: string; details?: string }>>({});

  // Stripe
  const [stripeEnabled, setStripeEnabled] = useState(false);
  const [stripeKey, setStripeKey] = useState('');
  const [stripeKeyVisible, setStripeKeyVisible] = useState(false);
  const [stripeSim, setStripeSim] = useState(true);
  const [stripeWebhookSecret, setStripeWebhookSecret] = useState('');

  // Mercado Pago
  const [mpEnabled, setMpEnabled] = useState(false);
  const [mpToken, setMpToken] = useState('');
  const [mpTokenVisible, setMpTokenVisible] = useState(false);
  const [mpPublicKey, setMpPublicKey] = useState('');
  const [mpWebhookSecret, setMpWebhookSecret] = useState('');
  const [mpPixKey, setMpPixKey] = useState('');
  const [mpPixKeyType, setMpPixKeyType] = useState('random');

  // SMTP
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpPassVisible, setSmtpPassVisible] = useState(false);
  const [smtpFromEmail, setSmtpFromEmail] = useState('');
  const [smtpFromName, setSmtpFromName] = useState('');

  // WhatsApp
  const [waEnabled, setWaEnabled] = useState(false);
  const [waNumber, setWaNumber] = useState('');

  const settingsQuery = useQuery<{ data: any }>({
    queryKey: ['store-settings'],
    queryFn: () => api.get('/admin/settings'),
  });

  useEffect(() => {
    if (settingsQuery.data?.data?.settings) {
      const s = settingsQuery.data.data.settings;
      setStripeEnabled(!!s.card_gateway_enabled);
      setStripeKey(s.card_gateway_api_key || '');
      setStripeSim(s.simulation_mode !== false);
      setStripeWebhookSecret(s.stripe_webhook_secret || '');
      setMpEnabled(!!s.mercado_pago_enabled);
      setMpToken(s.mercado_pago_access_token || '');
      setMpPublicKey(s.mercado_pago_public_key || '');
      setMpWebhookSecret(s.mercado_pago_webhook_secret || '');
      setMpPixKey(s.pix_key || '');
      setMpPixKeyType(s.pix_key_type || 'random');
      setSmtpHost(s.smtp_host || '');
      setSmtpPort(String(s.smtp_port || '587'));
      setSmtpUser(s.smtp_user || '');
      setSmtpPass(s.smtp_password || '');
      setSmtpFromEmail(s.smtp_from_email || '');
      setSmtpFromName(s.smtp_from_name || '');
      setWaEnabled(!!s.whatsapp_enabled);
      setWaNumber(s.whatsapp_number || '');
    }
  }, [settingsQuery.data]);

  const saveSettings = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.patch('/admin/settings', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['store-settings'] });
      toast.success('Configuracao atualizada!');
      setActiveModal(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  async function handleTestConnection(type: string) {
    setTestResults(prev => ({ ...prev, [type]: { status: 'loading', message: 'Testando...' } }));
    try {
      await api.get(`/admin/settings/${type === 'stripe' ? 'payment' : type}/test`);
      setTestResults(prev => ({ ...prev, [type]: { status: 'success', message: 'Conexao estabelecida com sucesso!' } }));
    } catch (err: any) {
      setTestResults(prev => ({ ...prev, [type]: { status: 'error', message: err.message || 'Falha na conexao', details: err.message } }));
    }
  }

  function handleSaveStripe() {
    saveSettings.mutate({ card_gateway_enabled: stripeEnabled, card_gateway_api_key: stripeKey, stripe_webhook_secret: stripeWebhookSecret, simulation_mode: stripeSim });
  }
  function handleSaveMercadoPago() {
    saveSettings.mutate({ mercado_pago_enabled: mpEnabled, mercado_pago_access_token: mpToken, mercado_pago_public_key: mpPublicKey, mercado_pago_webhook_secret: mpWebhookSecret, pix_key: mpPixKey, pix_key_type: mpPixKeyType });
  }
  function handleSaveSmtp() {
    saveSettings.mutate({ smtp_host: smtpHost, smtp_port: Number(smtpPort), smtp_user: smtpUser, smtp_password: smtpPass, smtp_from_email: smtpFromEmail, smtp_from_name: smtpFromName });
  }
  function handleSaveWhatsApp() {
    saveSettings.mutate({ whatsapp_enabled: waEnabled, whatsapp_number: waNumber });
  }

  // Webhooks & Keys
  const webhooksQuery = useQuery<{ data: Webhook[] }>({
    queryKey: ['admin', 'webhooks'],
    queryFn: () => api.get('/admin/webhooks'),
    enabled: tab === 'webhooks',
  });
  const keysQuery = useQuery<{ data: ApiKeyEntry[] }>({
    queryKey: ['admin', 'api-keys'],
    queryFn: () => api.get('/admin/api-keys'),
    enabled: tab === 'keys',
  });

  const createWebhook = useMutation<WebhookCreateResp, Error, { url: string; events: string[] }>({
    mutationFn: (body) => api.post('/admin/webhooks', body),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin', 'webhooks'] });
      setShowWhForm(false); setWhUrl(''); setWhEvents(new Set());
      setRevealedSecret({ label: 'Secret do webhook', value: res.data.secret });
      toast.success('Webhook criado');
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleWebhook = useMutation<unknown, Error, { id: string; is_active: boolean }>({
    mutationFn: ({ id, is_active }) => api.patch(`/admin/webhooks/${id}`, { is_active }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'webhooks'] }),
    onError: (err) => toast.error(err.message),
  });

  const deleteWebhook = useMutation<unknown, Error, string>({
    mutationFn: (id) => api.delete(`/admin/webhooks/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'webhooks'] }); toast.success('Webhook removido'); },
    onError: (err) => toast.error(err.message),
  });

  const testWebhook = useMutation<TestResp, Error, string>({
    mutationFn: (id) => api.post(`/admin/webhooks/${id}/test`),
    onSuccess: (res) => {
      if (res.data.ok) {
        toast.success(`Webhook OK (HTTP ${res.data.status_code ?? '?'})${res.data.latency_ms ? ` — ${res.data.latency_ms}ms` : ''}`);
      } else {
        toast.error(res.data.error ? `Falha: ${res.data.error}` : `Falha (HTTP ${res.data.status_code ?? '?'})`);
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const createApiKey = useMutation<ApiKeyCreateResp, Error, { name: string }>({
    mutationFn: (body) => api.post('/admin/api-keys', body),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin', 'api-keys'] });
      setShowKeyForm(false); setKeyName('');
      setRevealedSecret({ label: 'API key', value: res.data.key });
      toast.success('Chave criada — copie agora, nao sera mostrada novamente');
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteKey = useMutation<unknown, Error, string>({
    mutationFn: (id) => api.delete(`/admin/api-keys/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'api-keys'] }); toast.success('Chave revogada'); },
    onError: (err) => toast.error(err.message),
  });

  function submitWebhook() {
    if (!whUrl.trim() || whEvents.size === 0) { toast.error('URL e ao menos 1 evento sao obrigatorios'); return; }
    if (!isValidUrl(whUrl)) { toast.error('URL invalida (use http/https)'); return; }
    createWebhook.mutate({ url: whUrl, events: Array.from(whEvents) });
  }
  function submitKey() {
    if (!keyName.trim()) { toast.error('Nome e obrigatorio'); return; }
    createApiKey.mutate({ name: keyName });
  }
  function copy(text: string) { navigator.clipboard.writeText(text).then(() => toast.success('Copiado')); }
  function confirmAndDelete() {
    if (!confirmDelete) return;
    if (confirmDelete.type === 'webhook') deleteWebhook.mutate(confirmDelete.id);
    else deleteKey.mutate(confirmDelete.id);
    setConfirmDelete(null);
  }

  const webhooks = webhooksQuery.data?.data ?? [];
  const keys = keysQuery.data?.data ?? [];

  const services = [
    {
      type: 'stripe' as const,
      icon: CreditCard, label: 'Stripe',
      enabled: stripeEnabled && !!stripeKey,
      desc: 'Processamento global de cartoes de credito/debito e gestao de assinaturas recorrentes SaaS.',
    },
    {
      type: 'mercadopago' as const,
      icon: CreditCard, label: 'Mercado Pago',
      enabled: mpEnabled && !!mpToken,
      desc: 'Integracao focada no mercado brasileiro, com Pix e boletos.',
    },
    {
      type: 'email' as const,
      icon: Mail, label: 'SMTP E-mail',
      enabled: !!smtpHost,
      desc: 'Envio de e-mails transacionais com servidor SMTP proprio.',
    },
    {
      type: 'whatsapp' as const,
      icon: Smartphone, label: 'WhatsApp',
      enabled: waEnabled && !!waNumber,
      desc: 'Notificacoes instantaneas sobre status de pedidos e carrinhos abandonados.',
    },
  ];

  return (
    <PermissionGate permission="manage_settings" fallback={<p className="text-ink-500">Sem permissao</p>}>
      <div>
        <div className="flex items-center gap-3 mb-6">
          <Plug className="h-6 w-6 text-green-700" />
          <h1 className="text-2xl font-bold">Integracoes</h1>
        </div>

        <div className="flex gap-2 mb-6 border-b border-ink-200">
          <button onClick={() => setTab('services')} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${tab === 'services' ? 'text-green-700 border-accent' : 'text-ink-500 border-transparent hover:text-ink-950'}`}>
            <Plug className="h-4 w-4 inline mr-1" /> Provedores
          </button>
          <button onClick={() => setTab('webhooks')} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${tab === 'webhooks' ? 'text-green-700 border-accent' : 'text-ink-500 border-transparent hover:text-ink-950'}`}>
            <WebhookIcon className="h-4 w-4 inline mr-1" /> Webhooks ({webhooks.length})
          </button>
          <button onClick={() => setTab('keys')} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${tab === 'keys' ? 'text-green-700 border-accent' : 'text-ink-500 border-transparent hover:text-ink-950'}`}>
            <Key className="h-4 w-4 inline mr-1" /> API Keys ({keys.length})
          </button>
        </div>

        {/* Services tab */}
        {tab === 'services' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {services.map((svc) => {
                const test = testResults[svc.type];
                return (
                  <div key={svc.type} className="card-admin p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <svc.icon className="h-6 w-6 text-green-700" />
                          <h2 className="text-base font-bold">{svc.label}</h2>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusDot status={svc.enabled ? 'connected' : 'disconnected'} />
                          <Badge variant={svc.enabled ? 'accent' : 'neutral'}>
                            {svc.enabled ? 'Conectado' : 'Desconectado'}
                          </Badge>
                        </div>
                      </div>
                      <p className="text-sm text-ink-500 mb-4">{svc.desc}</p>
                      {/* Test result inline */}
                      {test && (
                        <div className={`mb-3 p-2 rounded-lg text-xs ${
                          test.status === 'success' ? 'bg-green-50 border border-green-200 text-green-700' :
                          test.status === 'error' ? 'bg-red-50 border border-red-200 text-[var(--danger)]' :
                          'bg-ink-50 border border-ink-200 text-ink-500'
                        }`}>
                          <div className="flex items-center gap-2">
                            {test.status === 'loading' && <Loader2 className="h-3 w-3 animate-spin" />}
                            {test.message}
                          </div>
                          {test.details && (
                            <details className="mt-1">
                              <summary className="cursor-pointer text-[10px] text-ink-400">Detalhes tecnicos</summary>
                              <pre className="mt-1 text-[10px] font-mono whitespace-pre-wrap">{test.details}</pre>
                            </details>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex justify-end gap-2 mt-4">
                      {svc.type !== 'whatsapp' && (
                        <button
                          onClick={() => handleTestConnection(svc.type)}
                          disabled={test?.status === 'loading' || !svc.enabled}
                          className="px-3 py-1.5 bg-white text-xs font-semibold text-ink-500 hover:text-ink-950 rounded-lg border border-ink-200 transition-all disabled:opacity-50 flex items-center gap-1"
                        >
                          {test?.status === 'loading' ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                          Testar
                        </button>
                      )}
                      <button onClick={() => setActiveModal(svc.type as any)} className="px-4 py-1.5 bg-accent text-ink-950 text-xs font-bold rounded-lg hover:shadow-md transition-all">
                        Configurar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Config Modals — keeping existing modal patterns */}
            {activeModal === 'stripe' && (
              <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50 p-4">
                <div className="admin-dialog border border-[var(--border)] rounded-xl p-6 max-w-md shadow-2xl">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-bold text-green-700">Configurar Stripe</h3>
                    <button onClick={() => setActiveModal(null)} className="text-ink-500 hover:text-ink-950"><X className="h-5 w-5" /></button>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div><p className="text-sm font-semibold">Habilitar Stripe</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={stripeEnabled} onChange={(e) => setStripeEnabled(e.target.checked)} />
                        <div className="w-11 h-6 bg-ink-200 rounded-full peer peer-checked:bg-accent peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                      </label>
                    </div>
                    <div>
                      <label className="block text-xs text-ink-500 mb-1">Secret Key</label>
                      <div className="relative">
                        <input type={stripeKeyVisible ? 'text' : 'password'} value={stripeKey} onChange={(e) => setStripeKey(e.target.value)} placeholder="sk_live_..." className="input-admin w-full pr-10 font-mono text-xs" />
                        <button type="button" onClick={() => setStripeKeyVisible(!stripeKeyVisible)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink-400">
                          {stripeKeyVisible ? <Eye className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-ink-500 mb-1">Webhook Secret</label>
                      <input type="password" value={stripeWebhookSecret} onChange={(e) => setStripeWebhookSecret(e.target.value)} placeholder="whsec_..." className="input-admin w-full font-mono text-xs" />
                    </div>
                    <div className="flex items-center justify-between border-t border-ink-200 pt-4">
                      <div><p className="text-sm font-semibold">Modo Sandbox</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={stripeSim} onChange={(e) => setStripeSim(e.target.checked)} />
                        <div className="w-11 h-6 bg-ink-200 rounded-full peer peer-checked:bg-accent peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                      </label>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 mt-6 border-t border-ink-200 pt-4">
                    <button onClick={() => setActiveModal(null)} className="px-4 py-2 text-sm text-ink-500">Cancelar</button>
                    <button onClick={handleSaveStripe} disabled={saveSettings.isPending} className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold">
                      {saveSettings.isPending ? 'Salvando...' : 'Salvar'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Other modals follow same pattern, condensed */}
            {activeModal === 'mercadopago' && (
              <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50 p-4">
                <div className="admin-dialog border border-[var(--border)] rounded-xl p-6 max-w-md shadow-2xl">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-bold text-green-700">Configurar Mercado Pago</h3>
                    <button onClick={() => setActiveModal(null)} className="text-ink-500 hover:text-ink-950"><X className="h-5 w-5" /></button>
                  </div>
                  <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                    <div className="flex items-center justify-between">
                      <div><p className="text-sm font-semibold">Habilitar Mercado Pago</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={mpEnabled} onChange={(e) => setMpEnabled(e.target.checked)} />
                        <div className="w-11 h-6 bg-ink-200 rounded-full peer peer-checked:bg-accent peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                      </label>
                    </div>
                    <div>
                      <label className="block text-xs text-ink-500 mb-1">Access Token</label>
                      <div className="relative">
                        <input type={mpTokenVisible ? 'text' : 'password'} value={mpToken} onChange={(e) => setMpToken(e.target.value)} placeholder="APP_USR-..." className="input-admin w-full pr-10 font-mono text-xs" />
                        <button type="button" onClick={() => setMpTokenVisible(!mpTokenVisible)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink-400">
                          <Eye className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-ink-500 mb-1">Public Key</label>
                      <input type="text" value={mpPublicKey} onChange={(e) => setMpPublicKey(e.target.value)} placeholder="APP_USR-..." className="input-admin w-full font-mono text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs text-ink-500 mb-1">Webhook Secret</label>
                      <input type="password" value={mpWebhookSecret} onChange={(e) => setMpWebhookSecret(e.target.value)} className="input-admin w-full font-mono text-xs" />
                    </div>
                    <div className="border-t border-ink-200 pt-3 mt-3">
                      <p className="text-xs font-semibold text-green-700 mb-2">Dados Pix da Loja</p>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-ink-500 mb-1">Tipo</label>
                          <select value={mpPixKeyType} onChange={(e) => setMpPixKeyType(e.target.value)} className="input-admin w-full text-xs py-1.5">
                            <option value="random">Aleatoria</option>
                            <option value="cpf">CPF</option>
                            <option value="cnpj">CNPJ</option>
                            <option value="email">E-mail</option>
                            <option value="phone">Telefone</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-ink-500 mb-1">Chave</label>
                          <input type="text" value={mpPixKey} onChange={(e) => setMpPixKey(e.target.value)} placeholder="Chave Pix" className="input-admin w-full font-mono text-xs" />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 mt-6 border-t border-ink-200 pt-4">
                    <button onClick={() => setActiveModal(null)} className="px-4 py-2 text-sm text-ink-500">Cancelar</button>
                    <button onClick={handleSaveMercadoPago} disabled={saveSettings.isPending} className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold">
                      {saveSettings.isPending ? 'Salvando...' : 'Salvar'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeModal === 'email' && (
              <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50 p-4">
                <div className="admin-dialog border border-[var(--border)] rounded-xl p-6 max-w-md shadow-2xl">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-bold text-green-700">Configurar SMTP</h3>
                    <button onClick={() => setActiveModal(null)} className="text-ink-500 hover:text-ink-950"><X className="h-5 w-5" /></button>
                  </div>
                  <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="block text-xs text-ink-500 mb-1">Servidor</label>
                        <input type="text" value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} placeholder="smtp.exemplo.com" className="input-admin w-full text-xs" />
                      </div>
                      <div>
                        <label className="block text-xs text-ink-500 mb-1">Porta</label>
                        <input type="number" value={smtpPort} onChange={(e) => setSmtpPort(e.target.value)} className="input-admin w-full text-xs" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-ink-500 mb-1">Usuario</label>
                      <input type="text" value={smtpUser} onChange={(e) => setSmtpUser(e.target.value)} className="input-admin w-full text-xs" />
                    </div>
                    <div>
                      <label className="block text-xs text-ink-500 mb-1">Senha</label>
                      <div className="relative">
                        <input type={smtpPassVisible ? 'text' : 'password'} value={smtpPass} onChange={(e) => setSmtpPass(e.target.value)} className="input-admin w-full pr-10 text-xs" />
                        <button type="button" onClick={() => setSmtpPassVisible(!smtpPassVisible)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink-400">
                          <Eye className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 border-t border-ink-200 pt-3 mt-3">
                      <div>
                        <label className="block text-xs text-ink-500 mb-1">E-mail Remetente</label>
                        <input type="email" value={smtpFromEmail} onChange={(e) => setSmtpFromEmail(e.target.value)} placeholder="no-reply@loja.com" className="input-admin w-full text-xs" />
                      </div>
                      <div>
                        <label className="block text-xs text-ink-500 mb-1">Nome Remetente</label>
                        <input type="text" value={smtpFromName} onChange={(e) => setSmtpFromName(e.target.value)} placeholder="Minha Loja" className="input-admin w-full text-xs" />
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 mt-6 border-t border-ink-200 pt-4">
                    <button onClick={() => setActiveModal(null)} className="px-4 py-2 text-sm text-ink-500">Cancelar</button>
                    <button onClick={handleSaveSmtp} disabled={saveSettings.isPending} className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold">
                      {saveSettings.isPending ? 'Salvando...' : 'Salvar'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeModal === 'whatsapp' && (
              <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50 p-4">
                <div className="admin-dialog border border-[var(--border)] rounded-xl p-6 max-w-md shadow-2xl">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-bold text-green-700">Configurar WhatsApp</h3>
                    <button onClick={() => setActiveModal(null)} className="text-ink-500 hover:text-ink-950"><X className="h-5 w-5" /></button>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div><p className="text-sm font-semibold">Habilitar WhatsApp</p></div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={waEnabled} onChange={(e) => setWaEnabled(e.target.checked)} />
                        <div className="w-11 h-6 bg-ink-200 rounded-full peer peer-checked:bg-accent peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                      </label>
                    </div>
                    <div>
                      <label className="block text-xs text-ink-500 mb-1">Numero de Telefone</label>
                      <input type="text" value={waNumber} onChange={(e) => setWaNumber(e.target.value)} placeholder="5511999999999" className="input-admin w-full font-mono text-sm" />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 mt-6 border-t border-ink-200 pt-4">
                    <button onClick={() => setActiveModal(null)} className="px-4 py-2 text-sm text-ink-500">Cancelar</button>
                    <button onClick={handleSaveWhatsApp} disabled={saveSettings.isPending} className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold">
                      {saveSettings.isPending ? 'Salvando...' : 'Salvar'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Webhooks tab */}
        {tab === 'webhooks' && (
          <div>
            <div className="flex justify-end mb-4">
              <button onClick={() => setShowWhForm(true)} className="inline-flex items-center gap-2 px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold hover:shadow-md">
                <Plus className="h-4 w-4" /> Novo webhook
              </button>
            </div>

            {showWhForm && (
              <div className="card-admin p-6 mb-4">
                <h3 className="text-sm font-bold mb-4">Configurar novo webhook</h3>
                <label className="block text-xs text-ink-500 mb-1">URL do endpoint</label>
                <input type="url" value={whUrl} onChange={(e) => setWhUrl(e.target.value)} placeholder="https://exemplo.com/hook" className="input-admin w-full mb-4 text-sm" />

                {/* Grouped checkboxes */}
                <label className="block text-xs text-ink-500 mb-2">Eventos</label>
                <div className="space-y-3 mb-4">
                  {Object.entries(EVENT_GROUPS).map(([group, events]) => {
                    const allSelected = events.every(e => whEvents.has(e));
                    const someSelected = events.some(e => whEvents.has(e));
                    return (
                      <div key={group} className="p-3 rounded-lg border border-ink-200 bg-ink-50">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold text-ink-700">{group}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const next = new Set(whEvents);
                              if (allSelected) events.forEach(e => next.delete(e));
                              else events.forEach(e => next.add(e));
                              setWhEvents(next);
                            }}
                            className="text-[10px] text-green-700 hover:underline"
                          >
                            {allSelected ? 'Desmarcar todos' : 'Selecionar todos'}
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {events.map(ev => (
                            <label key={ev} className={`flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono border cursor-pointer transition-all ${
                              whEvents.has(ev) ? 'bg-accent/10 text-green-700 border-accent' : 'bg-white text-ink-500 border-ink-200 hover:border-accent/50'
                            }`}>
                              <input
                                type="checkbox"
                                className="sr-only"
                                checked={whEvents.has(ev)}
                                onChange={() => {
                                  const next = new Set(whEvents);
                                  if (next.has(ev)) next.delete(ev);
                                  else next.add(ev);
                                  setWhEvents(next);
                                }}
                              />
                              {ev}
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-end gap-2">
                  <button onClick={() => setShowWhForm(false)} className="px-3 py-1.5 text-sm text-ink-500">Cancelar</button>
                  <button onClick={submitWebhook} disabled={createWebhook.isPending} className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold disabled:opacity-50">
                    {createWebhook.isPending ? 'Criando...' : 'Criar'}
                  </button>
                </div>
              </div>
            )}

            {webhooksQuery.isLoading ? (
              <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="card-admin p-4 h-24 animate-pulse bg-ink-50" />)}</div>
            ) : webhooksQuery.isError ? (
              <div className="card-admin p-8 text-center">
                <p className="text-sm text-[var(--danger)] mb-3">{webhooksQuery.error?.message || 'Erro ao carregar'}</p>
                <button onClick={() => webhooksQuery.refetch()} className="px-3 py-1.5 text-xs bg-white border border-ink-200 rounded-lg">Tentar novamente</button>
              </div>
            ) : webhooks.length === 0 ? (
              <div className="card-admin p-12 text-center">
                <WebhookIcon className="h-10 w-10 mx-auto mb-3 text-ink-400" />
                <p className="text-ink-500 text-sm">Nenhum webhook configurado</p>
              </div>
            ) : (
              <div className="space-y-3">
                {webhooks.map((w) => (
                  <div key={w.id} className="card-admin p-4">
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-mono truncate">{w.url}</p>
                        <p className="text-xs text-ink-500 mt-1">
                          Criado {w.created_at ? new Date(w.created_at).toLocaleDateString('pt-BR') : '--'} &middot; {w.events.length} evento(s)
                        </p>
                      </div>
                      <button onClick={() => toggleWebhook.mutate({ id: w.id, is_active: !w.is_active })}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold ${w.is_active ? 'bg-green-50 text-green-700' : 'bg-ink-100 text-ink-500'}`}>
                        {w.is_active ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                        {w.is_active ? 'Ativo' : 'Pausado'}
                      </button>
                      <button onClick={() => testWebhook.mutate(w.id)} disabled={testWebhook.isPending} title="Disparar payload de teste" className="text-ink-500 hover:text-green-700 p-1">
                        <Send className="h-4 w-4" />
                      </button>
                      <button onClick={() => setConfirmDelete({ type: 'webhook', id: w.id, label: w.url })} className="text-[var(--danger)] hover:text-red-700 p-1">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {w.events.map((ev) => (
                        <span key={ev} className="px-2 py-0.5 rounded-md text-xs font-mono bg-white border border-ink-200 text-ink-500">{ev}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* API Keys tab */}
        {tab === 'keys' && (
          <div>
            <div className="flex justify-end mb-4">
              <button onClick={() => setShowKeyForm(true)} className="inline-flex items-center gap-2 px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold hover:shadow-md">
                <Plus className="h-4 w-4" /> Nova chave
              </button>
            </div>

            {showKeyForm && (
              <div className="card-admin p-6 mb-4">
                <h3 className="text-sm font-bold mb-4">Gerar nova API Key</h3>
                <label className="block text-xs text-ink-500 mb-1">Nome (identificacao)</label>
                <input type="text" value={keyName} onChange={(e) => setKeyName(e.target.value)} placeholder="Ex: Integracao Mercado Livre" className="input-admin w-full mb-4" />
                <div className="flex justify-end gap-2">
                  <button onClick={() => setShowKeyForm(false)} className="px-3 py-1.5 text-sm text-ink-500">Cancelar</button>
                  <button onClick={submitKey} disabled={createApiKey.isPending} className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold disabled:opacity-50">
                    {createApiKey.isPending ? 'Gerando...' : 'Gerar chave'}
                  </button>
                </div>
              </div>
            )}

            {keysQuery.isLoading ? (
              <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="card-admin p-4 h-20 animate-pulse bg-ink-50" />)}</div>
            ) : keysQuery.isError ? (
              <div className="card-admin p-8 text-center">
                <p className="text-sm text-[var(--danger)] mb-3">{keysQuery.error?.message || 'Erro ao carregar'}</p>
                <button onClick={() => keysQuery.refetch()} className="px-3 py-1.5 text-xs bg-white border border-ink-200 rounded-lg">Tentar novamente</button>
              </div>
            ) : keys.length === 0 ? (
              <div className="card-admin p-12 text-center">
                <Key className="h-10 w-10 mx-auto mb-3 text-ink-400" />
                <p className="text-ink-500 text-sm">Nenhuma chave criada</p>
              </div>
            ) : (
              <div className="space-y-3">
                {keys.map((k) => (
                  <div key={k.id} className="card-admin p-4">
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold">{k.name}</p>
                        <p className="text-xs text-ink-500 mt-1">
                          Criada {k.created_at ? new Date(k.created_at).toLocaleDateString('pt-BR') : '--'}
                          {k.last_used_at && ` · Ultimo uso: ${new Date(k.last_used_at).toLocaleDateString('pt-BR')}`}
                        </p>
                      </div>
                      <button
                        onClick={() => setConfirmDelete({ type: 'key', id: k.id, label: k.name })}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold bg-[var(--danger-tint)] text-[var(--danger)] hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3 w-3" /> Revogar
                      </button>
                    </div>
                    <div className="flex items-center gap-2 bg-white border border-ink-200 rounded-lg px-3 py-2">
                      <code className="text-xs font-mono text-green-700 flex-1 truncate">{k.key_prefix}{'*'.repeat(20)}</code>
                      <Badge variant={k.is_active ? 'accent' : 'neutral'}>{k.is_active ? 'ativa' : 'inativa'}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Revealed secret modal */}
        {revealedSecret && (
          <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50 p-4">
            <div className="admin-dialog border border-accent/40 rounded-xl p-6 max-w-lg">
              <h3 className="text-base font-bold mb-2 text-green-700">{revealedSecret.label}</h3>
              <p className="text-xs text-ink-500 mb-4">Esta chave aparece apenas uma vez. Copie e guarde em local seguro.</p>
              <div className="flex items-center gap-2 bg-ink-50 border border-ink-200 rounded-lg px-3 py-3 mb-4">
                <code className="text-xs font-mono text-green-700 flex-1 break-all">{revealedSecret.value}</code>
                <button onClick={() => copy(revealedSecret.value)} className="text-ink-500 hover:text-green-700 p-1"><Copy className="h-4 w-4" /></button>
              </div>
              <div className="flex justify-end">
                <button onClick={() => setRevealedSecret(null)} className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold">Ja copiei</button>
              </div>
            </div>
          </div>
        )}

        <ConfirmModal
          open={!!confirmDelete}
          title={confirmDelete?.type === 'webhook' ? 'Excluir webhook?' : 'Revogar chave?'}
          description={confirmDelete ? (confirmDelete.type === 'webhook' ? `O webhook ${confirmDelete.label} deixara de receber eventos.` : `A chave "${confirmDelete.label}" sera revogada permanentemente.`) : undefined}
          confirmLabel={confirmDelete?.type === 'webhook' ? 'Excluir' : 'Revogar'}
          variant="danger"
          onConfirm={confirmAndDelete}
          onCancel={() => setConfirmDelete(null)}
        />
      </div>
    </PermissionGate>
  );
}
