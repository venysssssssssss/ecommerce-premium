'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Copy,
  Key,
  Plug,
  Plus,
  Send,
  Trash2,
  Webhook as WebhookIcon,
  X,
  CreditCard,
  Mail,
  Smartphone,
  CheckCircle,
  XCircle,
  Loader2,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/hooks/usePermission';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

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
}

interface WebhookCreateResp {
  data: { id: string; secret: string };
}
interface ApiKeyCreateResp {
  data: { id: string; key: string; key_prefix: string };
}
interface TestResp {
  data: { status_code?: number; ok: boolean; error?: string };
}

const EVENT_OPTIONS = [
  'order.created',
  'order.paid',
  'order.shipped',
  'order.delivered',
  'order.canceled',
  'product.created',
  'product.updated',
  'review.posted',
  'customer.registered',
];

function isValidUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export default function IntegracoesPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<'services' | 'webhooks' | 'keys'>('services');

  const [showWhForm, setShowWhForm] = useState(false);
  const [whUrl, setWhUrl] = useState('');
  const [whEvents, setWhEvents] = useState<Set<string>>(new Set());

  const [showKeyForm, setShowKeyForm] = useState(false);
  const [keyName, setKeyName] = useState('');

  const [revealedSecret, setRevealedSecret] = useState<{ label: string; value: string } | null>(
    null,
  );

  const [confirmDelete, setConfirmDelete] = useState<
    { type: 'webhook' | 'key'; id: string; label: string } | null
  >(null);

  // --- Provider Integrations (Services) ---
  const [activeModal, setActiveModal] = useState<'stripe' | 'mercadopago' | 'email' | 'whatsapp' | null>(null);
  const [testingConnection, setTestingConnection] = useState<string | null>(null);

  // Stripe form state
  const [stripeEnabled, setStripeEnabled] = useState(false);
  const [stripeKey, setStripeKey] = useState('');
  const [stripeSim, setStripeSim] = useState(true);

  // Mercado Pago form state
  const [mpEnabled, setMpEnabled] = useState(false);
  const [mpToken, setMpToken] = useState('');
  const [mpPublicKey, setMpPublicKey] = useState('');
  const [mpPixKey, setMpPixKey] = useState('');
  const [mpPixKeyType, setMpPixKeyType] = useState('random');

  // SMTP form state
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpFromEmail, setSmtpFromEmail] = useState('');
  const [smtpFromName, setSmtpFromName] = useState('');

  // WhatsApp form state
  const [waEnabled, setWaEnabled] = useState(false);
  const [waNumber, setWaNumber] = useState('');

  const settingsQuery = useQuery<{ data: any }>({
    queryKey: ['store-settings'],
    queryFn: () => api.get('/admin/settings'),
  });

  const settings = settingsQuery.data?.data?.settings ?? {};

  useEffect(() => {
    if (settingsQuery.data?.data?.settings) {
      const s = settingsQuery.data.data.settings;
      setStripeEnabled(!!s.card_gateway_enabled);
      setStripeKey(s.card_gateway_api_key || '');
      setStripeSim(s.simulation_mode !== false);

      setMpEnabled(!!s.mercado_pago_enabled);
      setMpToken(s.mercado_pago_access_token || '');
      setMpPublicKey(s.mercado_pago_public_key || '');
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
      toast.success('Configuração atualizada com sucesso!');
      setActiveModal(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  async function handleTestConnection(type: 'payment' | 'mercadopago' | 'email') {
    setTestingConnection(type);
    try {
      await api.get(`/admin/settings/${type}/test`);
      toast.success('Conexão estabelecida com sucesso!');
    } catch (err: any) {
      toast.error(err.message || 'Falha na conexão');
    } finally {
      setTestingConnection(null);
    }
  }

  function handleSaveStripe() {
    saveSettings.mutate({
      card_gateway_enabled: stripeEnabled,
      card_gateway_api_key: stripeKey,
      simulation_mode: stripeSim,
    });
  }

  function handleSaveMercadoPago() {
    saveSettings.mutate({
      mercado_pago_enabled: mpEnabled,
      mercado_pago_access_token: mpToken,
      mercado_pago_public_key: mpPublicKey,
      pix_key: mpPixKey,
      pix_key_type: mpPixKeyType,
    });
  }

  function handleSaveSmtp() {
    saveSettings.mutate({
      smtp_host: smtpHost,
      smtp_port: Number(smtpPort),
      smtp_user: smtpUser,
      smtp_password: smtpPass,
      smtp_from_email: smtpFromEmail,
      smtp_from_name: smtpFromName,
    });
  }

  function handleSaveWhatsApp() {
    saveSettings.mutate({
      whatsapp_enabled: waEnabled,
      whatsapp_number: waNumber,
    });
  }

  // --- Webhooks & Keys ---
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

  const createWebhook = useMutation<
    WebhookCreateResp,
    Error,
    { url: string; events: string[] }
  >({
    mutationFn: (body) => api.post('/admin/webhooks', body),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin', 'webhooks'] });
      setShowWhForm(false);
      setWhUrl('');
      setWhEvents(new Set());
      setRevealedSecret({ label: 'Secret do webhook', value: res.data.secret });
      toast.success('Webhook criado');
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleWebhook = useMutation<unknown, Error, { id: string; is_active: boolean }>({
    mutationFn: ({ id, is_active }) =>
      api.patch(`/admin/webhooks/${id}`, { is_active }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'webhooks'] });
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteWebhook = useMutation<unknown, Error, string>({
    mutationFn: (id) => api.delete(`/admin/webhooks/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'webhooks'] });
      toast.success('Webhook removido');
    },
    onError: (err) => toast.error(err.message),
  });

  const testWebhook = useMutation<TestResp, Error, string>({
    mutationFn: (id) => api.post(`/admin/webhooks/${id}/test`),
    onSuccess: (res) => {
      if (res.data.ok) {
        toast.success(`Webhook OK (HTTP ${res.data.status_code ?? '?'})`);
      } else {
        toast.error(
          res.data.error
            ? `Falha: ${res.data.error}`
            : `Falha (HTTP ${res.data.status_code ?? '?'})`,
        );
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const createApiKey = useMutation<ApiKeyCreateResp, Error, { name: string }>({
    mutationFn: (body) => api.post('/admin/api-keys', body),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin', 'api-keys'] });
      setShowKeyForm(false);
      setKeyName('');
      setRevealedSecret({ label: 'API key', value: res.data.key });
      toast.success('Chave criada — copie agora, não será mostrada novamente');
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteKey = useMutation<unknown, Error, string>({
    mutationFn: (id) => api.delete(`/admin/api-keys/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'api-keys'] });
      toast.success('Chave revogada');
    },
    onError: (err) => toast.error(err.message),
  });

  function submitWebhook() {
    if (!whUrl.trim() || whEvents.size === 0) {
      toast.error('URL e ao menos 1 evento são obrigatórios');
      return;
    }
    if (!isValidUrl(whUrl)) {
      toast.error('URL inválida (use http/https)');
      return;
    }
    createWebhook.mutate({ url: whUrl, events: Array.from(whEvents) });
  }

  function submitKey() {
    if (!keyName.trim()) {
      toast.error('Nome é obrigatório');
      return;
    }
    createApiKey.mutate({ name: keyName });
  }

  function copy(text: string) {
    navigator.clipboard.writeText(text).then(() => toast.success('Copiado'));
  }

  function confirmAndDelete() {
    if (!confirmDelete) return;
    if (confirmDelete.type === 'webhook') {
      deleteWebhook.mutate(confirmDelete.id);
    } else {
      deleteKey.mutate(confirmDelete.id);
    }
    setConfirmDelete(null);
  }

  const webhooks = webhooksQuery.data?.data ?? [];
  const keys = keysQuery.data?.data ?? [];

  return (
    <PermissionGate
      permission="manage_settings"
      fallback={<p className="text-[#A0A0A0]">Sem permissão</p>}
    >
      <div>
        <div className="flex items-center gap-3 mb-6">
          <Plug className="h-6 w-6 text-gold" />
          <h1 className="text-2xl font-bold">Integrações</h1>
        </div>

        <div className="flex gap-2 mb-6 border-b border-[#2E2E2E]">
          <button
            onClick={() => setTab('services')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${
              tab === 'services'
                ? 'text-gold border-gold'
                : 'text-[#A0A0A0] border-transparent hover:text-[#F5F5F5]'
            }`}
          >
            <Plug className="h-4 w-4 inline mr-1" /> Provedores
          </button>
          <button
            onClick={() => setTab('webhooks')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${
              tab === 'webhooks'
                ? 'text-gold border-gold'
                : 'text-[#A0A0A0] border-transparent hover:text-[#F5F5F5]'
            }`}
          >
            <WebhookIcon className="h-4 w-4 inline mr-1" /> Webhooks ({webhooks.length})
          </button>
          <button
            onClick={() => setTab('keys')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${
              tab === 'keys'
                ? 'text-gold border-gold'
                : 'text-[#A0A0A0] border-transparent hover:text-[#F5F5F5]'
            }`}
          >
            <Key className="h-4 w-4 inline mr-1" /> API Keys ({keys.length})
          </button>
        </div>

        {tab === 'services' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              {/* Card: Stripe */}
              <div className="card-admin p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <CreditCard className="h-6 w-6 text-gold" />
                      <h2 className="text-base font-bold">Stripe</h2>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      stripeEnabled && stripeKey
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                    }`}>
                      {stripeEnabled && stripeKey ? 'Conectado' : 'Desconectado'}
                    </span>
                  </div>
                  <p className="text-sm text-[#A0A0A0] mb-4">
                    Processamento global de cartões de crédito/débito e gestão de assinaturas recorrentes SaaS.
                  </p>
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button
                    onClick={() => handleTestConnection('payment')}
                    disabled={testingConnection !== null || !stripeKey}
                    className="px-3 py-1.5 bg-[#1E1E1E] text-xs font-semibold text-[#A0A0A0] hover:text-[#F5F5F5] rounded-lg border border-[#2E2E2E] transition-all disabled:opacity-50"
                  >
                    {testingConnection === 'payment' ? 'Testando...' : 'Testar conexão'}
                  </button>
                  <button
                    onClick={() => setActiveModal('stripe')}
                    className="px-4 py-1.5 bg-gold text-[#0A0A0A] text-xs font-bold rounded-lg hover:shadow-gold transition-all"
                  >
                    Configurar
                  </button>
                </div>
              </div>

              {/* Card: Mercado Pago */}
              <div className="card-admin p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <CreditCard className="h-6 w-6 text-gold" />
                      <h2 className="text-base font-bold">Mercado Pago</h2>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      mpEnabled && mpToken
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                    }`}>
                      {mpEnabled && mpToken ? 'Conectado' : 'Desconectado'}
                    </span>
                  </div>
                  <p className="text-sm text-[#A0A0A0] mb-4">
                    Integração focada no mercado brasileiro, com suporte completo para Pix com QR code e boletos bancários.
                  </p>
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button
                    onClick={() => handleTestConnection('mercadopago')}
                    disabled={testingConnection !== null || !mpToken}
                    className="px-3 py-1.5 bg-[#1E1E1E] text-xs font-semibold text-[#A0A0A0] hover:text-[#F5F5F5] rounded-lg border border-[#2E2E2E] transition-all disabled:opacity-50"
                  >
                    {testingConnection === 'mercadopago' ? 'Testando...' : 'Testar conexão'}
                  </button>
                  <button
                    onClick={() => setActiveModal('mercadopago')}
                    className="px-4 py-1.5 bg-gold text-[#0A0A0A] text-xs font-bold rounded-lg hover:shadow-gold transition-all"
                  >
                    Configurar
                  </button>
                </div>
              </div>

              {/* Card: SMTP E-mail */}
              <div className="card-admin p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <Mail className="h-6 w-6 text-gold" />
                      <h2 className="text-base font-bold">SMTP E-mail</h2>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      smtpHost
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                    }`}>
                      {smtpHost ? 'Conectado' : 'Desconectado'}
                    </span>
                  </div>
                  <p className="text-sm text-[#A0A0A0] mb-4">
                    Configuração de servidor SMTP próprio para envio de e-mails transacionais (pedido criado, pago, etc.).
                  </p>
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button
                    onClick={() => handleTestConnection('email')}
                    disabled={testingConnection !== null || !smtpHost}
                    className="px-3 py-1.5 bg-[#1E1E1E] text-xs font-semibold text-[#A0A0A0] hover:text-[#F5F5F5] rounded-lg border border-[#2E2E2E] transition-all disabled:opacity-50"
                  >
                    {testingConnection === 'email' ? 'Testando...' : 'Testar conexão'}
                  </button>
                  <button
                    onClick={() => setActiveModal('email')}
                    className="px-4 py-1.5 bg-gold text-[#0A0A0A] text-xs font-bold rounded-lg hover:shadow-gold transition-all"
                  >
                    Configurar
                  </button>
                </div>
              </div>

              {/* Card: WhatsApp */}
              <div className="card-admin p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <Smartphone className="h-6 w-6 text-gold" />
                      <h2 className="text-base font-bold">WhatsApp</h2>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      waEnabled && waNumber
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-neutral-800 text-neutral-400 border-neutral-700'
                    }`}>
                      {waEnabled && waNumber ? 'Conectado' : 'Desconectado'}
                    </span>
                  </div>
                  <p className="text-sm text-[#A0A0A0] mb-4">
                    Notificações instantâneas no celular dos clientes sobre status de pedidos e carrinhos abandonados.
                  </p>
                </div>
                <div className="flex justify-end gap-2 mt-4">
                  <button
                    onClick={() => setActiveModal('whatsapp')}
                    className="px-4 py-1.5 bg-gold text-[#0A0A0A] text-xs font-bold rounded-lg hover:shadow-gold transition-all"
                  >
                    Configurar
                  </button>
                </div>
              </div>
            </div>

            {/* Config Modals */}
            {activeModal === 'stripe' && (
              <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" role="dialog">
                <div className="bg-[#141414] border border-[#2E2E2E] rounded-xl p-6 w-full max-w-md shadow-2xl">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-bold text-gold">Configurar Stripe</h3>
                    <button onClick={() => setActiveModal(null)} className="text-[#A0A0A0] hover:text-[#F5F5F5]">
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-[#F5F5F5]">Habilitar Stripe</p>
                        <p className="text-xs text-[#A0A0A0]">Processar pagamentos com cartão</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={stripeEnabled} onChange={(e) => setStripeEnabled(e.target.checked)} />
                        <div className="w-11 h-6 bg-[#2A2A2A] rounded-full peer peer-checked:bg-gold peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-[#0A0A0A] after:rounded-full after:h-5 after:w-5 after:transition-all border border-[#2E2E2E]" />
                      </label>
                    </div>
                    <div>
                      <label className="block text-xs text-[#A0A0A0] mb-1">Stripe Secret Key</label>
                      <input
                        type="password"
                        value={stripeKey}
                        onChange={(e) => setStripeKey(e.target.value)}
                        placeholder="sk_live_..."
                        className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-sm text-[#F5F5F5] focus:border-gold focus:outline-none font-mono"
                      />
                    </div>
                    <div className="flex items-center justify-between border-t border-[#2E2E2E] pt-4">
                      <div>
                        <p className="text-sm font-semibold text-[#F5F5F5]">Modo Simulação</p>
                        <p className="text-xs text-[#A0A0A0]">Transações de teste fictícias</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={stripeSim} onChange={(e) => setStripeSim(e.target.checked)} />
                        <div className="w-11 h-6 bg-[#2A2A2A] rounded-full peer peer-checked:bg-gold peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-[#0A0A0A] after:rounded-full after:h-5 after:w-5 after:transition-all border border-[#2E2E2E]" />
                      </label>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 mt-6 border-t border-[#2E2E2E] pt-4">
                    <button onClick={() => setActiveModal(null)} className="px-4 py-2 text-sm text-[#A0A0A0] hover:text-[#F5F5F5]">
                      Cancelar
                    </button>
                    <button
                      onClick={handleSaveStripe}
                      disabled={saveSettings.isPending}
                      className="px-4 py-2 bg-gold text-[#0A0A0A] rounded-lg text-sm font-semibold hover:shadow-gold transition-all"
                    >
                      {saveSettings.isPending ? 'Salvando...' : 'Salvar'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeModal === 'mercadopago' && (
              <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" role="dialog">
                <div className="bg-[#141414] border border-[#2E2E2E] rounded-xl p-6 w-full max-w-md shadow-2xl">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-bold text-gold">Configurar Mercado Pago</h3>
                    <button onClick={() => setActiveModal(null)} className="text-[#A0A0A0] hover:text-[#F5F5F5]">
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-[#F5F5F5]">Habilitar Mercado Pago</p>
                        <p className="text-xs text-[#A0A0A0]">Processar Pix e boletos</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={mpEnabled} onChange={(e) => setMpEnabled(e.target.checked)} />
                        <div className="w-11 h-6 bg-[#2A2A2A] rounded-full peer peer-checked:bg-gold peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-[#0A0A0A] after:rounded-full after:h-5 after:w-5 after:transition-all border border-[#2E2E2E]" />
                      </label>
                    </div>
                    <div>
                      <label className="block text-xs text-[#A0A0A0] mb-1">Access Token</label>
                      <input
                        type="password"
                        value={mpToken}
                        onChange={(e) => setMpToken(e.target.value)}
                        placeholder="APP_USR-..."
                        className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-sm text-[#F5F5F5] focus:border-gold focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#A0A0A0] mb-1">Public Key</label>
                      <input
                        type="text"
                        value={mpPublicKey}
                        onChange={(e) => setMpPublicKey(e.target.value)}
                        placeholder="APP_USR-..."
                        className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-sm text-[#F5F5F5] focus:border-gold focus:outline-none font-mono"
                      />
                    </div>
                    <div className="border-t border-[#2E2E2E] pt-3 mt-3">
                      <p className="text-xs font-semibold text-gold mb-2">Dados Pix da Loja</p>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-[#A0A0A0] mb-1">Tipo da Chave</label>
                          <select
                            value={mpPixKeyType}
                            onChange={(e) => setMpPixKeyType(e.target.value)}
                            className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-2 py-2 text-xs text-[#F5F5F5] focus:border-gold focus:outline-none"
                          >
                            <option value="random">Aleatória</option>
                            <option value="cpf">CPF</option>
                            <option value="cnpj">CNPJ</option>
                            <option value="email">E-mail</option>
                            <option value="phone">Telefone</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] text-[#A0A0A0] mb-1">Chave Pix</label>
                          <input
                            type="text"
                            value={mpPixKey}
                            onChange={(e) => setMpPixKey(e.target.value)}
                            placeholder="Sua chave Pix"
                            className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-2 py-2 text-xs text-[#F5F5F5] focus:border-gold focus:outline-none font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 mt-6 border-t border-[#2E2E2E] pt-4">
                    <button onClick={() => setActiveModal(null)} className="px-4 py-2 text-sm text-[#A0A0A0] hover:text-[#F5F5F5]">
                      Cancelar
                    </button>
                    <button
                      onClick={handleSaveMercadoPago}
                      disabled={saveSettings.isPending}
                      className="px-4 py-2 bg-gold text-[#0A0A0A] rounded-lg text-sm font-semibold hover:shadow-gold transition-all"
                    >
                      {saveSettings.isPending ? 'Salvando...' : 'Salvar'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeModal === 'email' && (
              <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" role="dialog">
                <div className="bg-[#141414] border border-[#2E2E2E] rounded-xl p-6 w-full max-w-md shadow-2xl">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-bold text-gold">Configurar SMTP E-mail</h3>
                    <button onClick={() => setActiveModal(null)} className="text-[#A0A0A0] hover:text-[#F5F5F5]">
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="block text-xs text-[#A0A0A0] mb-1">Servidor SMTP</label>
                        <input
                          type="text"
                          value={smtpHost}
                          onChange={(e) => setSmtpHost(e.target.value)}
                          placeholder="smtp.exemplo.com"
                          className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-xs text-[#F5F5F5] focus:border-gold focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#A0A0A0] mb-1">Porta</label>
                        <input
                          type="number"
                          value={smtpPort}
                          onChange={(e) => setSmtpPort(e.target.value)}
                          placeholder="587"
                          className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-xs text-[#F5F5F5] focus:border-gold focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-[#A0A0A0] mb-1">Usuário / E-mail</label>
                      <input
                        type="text"
                        value={smtpUser}
                        onChange={(e) => setSmtpUser(e.target.value)}
                        placeholder="usuario@exemplo.com"
                        className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-xs text-[#F5F5F5] focus:border-gold focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#A0A0A0] mb-1">Senha</label>
                      <input
                        type="password"
                        value={smtpPass}
                        onChange={(e) => setSmtpPass(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-xs text-[#F5F5F5] focus:border-gold focus:outline-none font-mono"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2 border-t border-[#2E2E2E] pt-3 mt-3">
                      <div>
                        <label className="block text-xs text-[#A0A0A0] mb-1">E-mail Remetente</label>
                        <input
                          type="email"
                          value={smtpFromEmail}
                          onChange={(e) => setSmtpFromEmail(e.target.value)}
                          placeholder="no-reply@loja.com"
                          className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-2 py-2 text-xs text-[#F5F5F5] focus:border-gold focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#A0A0A0] mb-1">Nome Remetente</label>
                        <input
                          type="text"
                          value={smtpFromName}
                          onChange={(e) => setSmtpFromName(e.target.value)}
                          placeholder="Minha Loja"
                          className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-2 py-2 text-xs text-[#F5F5F5] focus:border-gold focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 mt-6 border-t border-[#2E2E2E] pt-4">
                    <button onClick={() => setActiveModal(null)} className="px-4 py-2 text-sm text-[#A0A0A0] hover:text-[#F5F5F5]">
                      Cancelar
                    </button>
                    <button
                      onClick={handleSaveSmtp}
                      disabled={saveSettings.isPending}
                      className="px-4 py-2 bg-gold text-[#0A0A0A] rounded-lg text-sm font-semibold hover:shadow-gold transition-all"
                    >
                      {saveSettings.isPending ? 'Salvando...' : 'Salvar'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeModal === 'whatsapp' && (
              <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" role="dialog">
                <div className="bg-[#141414] border border-[#2E2E2E] rounded-xl p-6 w-full max-w-md shadow-2xl">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-bold text-gold">Configurar WhatsApp</h3>
                    <button onClick={() => setActiveModal(null)} className="text-[#A0A0A0] hover:text-[#F5F5F5]">
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-[#F5F5F5]">Habilitar WhatsApp</p>
                        <p className="text-xs text-[#A0A0A0]">Disparar mensagens de carrinho e status</p>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={waEnabled} onChange={(e) => setWaEnabled(e.target.checked)} />
                        <div className="w-11 h-6 bg-[#2A2A2A] rounded-full peer peer-checked:bg-gold peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-[#0A0A0A] after:rounded-full after:h-5 after:w-5 after:transition-all border border-[#2E2E2E]" />
                      </label>
                    </div>
                    <div>
                      <label className="block text-xs text-[#A0A0A0] mb-1">Número de Telefone</label>
                      <input
                        type="text"
                        value={waNumber}
                        onChange={(e) => setWaNumber(e.target.value)}
                        placeholder="5511999999999"
                        className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-sm text-[#F5F5F5] focus:border-gold focus:outline-none font-mono"
                      />
                      <p className="text-[10px] text-[#A0A0A0] mt-1">Insira com código do país (DDI) e código de área (DDD). Ex: 5511999999999</p>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 mt-6 border-t border-[#2E2E2E] pt-4">
                    <button onClick={() => setActiveModal(null)} className="px-4 py-2 text-sm text-[#A0A0A0] hover:text-[#F5F5F5]">
                      Cancelar
                    </button>
                    <button
                      onClick={handleSaveWhatsApp}
                      disabled={saveSettings.isPending}
                      className="px-4 py-2 bg-gold text-[#0A0A0A] rounded-lg text-sm font-semibold hover:shadow-gold transition-all"
                    >
                      {saveSettings.isPending ? 'Salvando...' : 'Salvar'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'webhooks' && (
          <div>
            <div className="flex justify-end mb-4">
              <button
                onClick={() => setShowWhForm(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-gold text-[#0A0A0A] rounded-lg text-sm font-semibold hover:shadow-gold transition-all"
              >
                <Plus className="h-4 w-4" /> Novo webhook
              </button>
            </div>

            {showWhForm && (
              <div className="card-admin p-6 mb-4">
                <h3 className="text-sm font-bold mb-4">Configurar novo webhook</h3>
                <label className="block text-xs text-[#A0A0A0] mb-1">URL do endpoint</label>
                <input
                  type="url"
                  value={whUrl}
                  onChange={(e) => setWhUrl(e.target.value)}
                  placeholder="https://exemplo.com/hook"
                  className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-sm mb-4 focus:border-gold focus:outline-none"
                />
                <label className="block text-xs text-[#A0A0A0] mb-2">Eventos</label>
                <div className="flex flex-wrap gap-2 mb-4">
                  {EVENT_OPTIONS.map((ev) => {
                    const active = whEvents.has(ev);
                    return (
                      <button
                        key={ev}
                        type="button"
                        onClick={() => {
                          const n = new Set(whEvents);
                          if (active) n.delete(ev);
                          else n.add(ev);
                          setWhEvents(n);
                        }}
                        className={`px-2 py-1 rounded-md text-xs font-mono border transition-all ${
                          active
                            ? 'bg-gold text-[#0A0A0A] border-gold'
                            : 'bg-[#1A1A1A] text-[#A0A0A0] border-[#2E2E2E]'
                        }`}
                      >
                        {ev}
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setShowWhForm(false)}
                    className="px-3 py-1.5 text-sm text-[#A0A0A0] hover:text-[#F5F5F5]"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={submitWebhook}
                    disabled={createWebhook.isPending}
                    className="px-4 py-2 bg-gold text-[#0A0A0A] rounded-lg text-sm font-semibold disabled:opacity-50"
                  >
                    {createWebhook.isPending ? 'Criando…' : 'Criar'}
                  </button>
                </div>
              </div>
            )}

            {webhooksQuery.isLoading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="card-admin p-4 h-24 animate-pulse bg-[#141414]"
                  />
                ))}
              </div>
            ) : webhooksQuery.isError ? (
              <div className="card-admin p-8 text-center">
                <p className="text-sm text-red-400 mb-3">
                  {webhooksQuery.error?.message || 'Erro ao carregar webhooks'}
                </p>
                <button
                  onClick={() => webhooksQuery.refetch()}
                  className="px-3 py-1.5 text-xs bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg hover:border-gold"
                >
                  Tentar novamente
                </button>
              </div>
            ) : webhooks.length === 0 ? (
              <div className="card-admin p-12 text-center">
                <WebhookIcon className="h-10 w-10 mx-auto mb-3 text-[#A0A0A0]" />
                <p className="text-[#A0A0A0] text-sm">Nenhum webhook configurado</p>
              </div>
            ) : (
              <div className="space-y-3">
                {webhooks.map((w) => (
                  <div key={w.id} className="card-admin p-4" data-testid={`webhook-${w.id}`}>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-mono truncate">{w.url}</p>
                        <p className="text-xs text-[#A0A0A0] mt-1">
                          Criado{' '}
                          {w.created_at
                            ? new Date(w.created_at).toLocaleDateString('pt-BR')
                            : '—'}{' '}
                          • {w.events.length} evento(s)
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          toggleWebhook.mutate({ id: w.id, is_active: !w.is_active })
                        }
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold ${
                          w.is_active
                            ? 'bg-emerald-500/10 text-emerald-400'
                            : 'bg-gray-500/10 text-gray-400'
                        }`}
                      >
                        {w.is_active ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <X className="h-3 w-3" />
                        )}
                        {w.is_active ? 'Ativo' : 'Pausado'}
                      </button>
                      <button
                        onClick={() => testWebhook.mutate(w.id)}
                        disabled={testWebhook.isPending}
                        title="Disparar payload de teste"
                        className="text-[#A0A0A0] hover:text-gold p-1 disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() =>
                          setConfirmDelete({ type: 'webhook', id: w.id, label: w.url })
                        }
                        className="text-red-400 hover:text-red-300 p-1"
                        aria-label="Excluir webhook"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {w.events.map((ev) => (
                        <span
                          key={ev}
                          className="px-2 py-0.5 rounded-md text-xs font-mono bg-[#1A1A1A] border border-[#2E2E2E] text-[#A0A0A0]"
                        >
                          {ev}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'keys' && (
          <div>
            <div className="flex justify-end mb-4">
              <button
                onClick={() => setShowKeyForm(true)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-gold text-[#0A0A0A] rounded-lg text-sm font-semibold hover:shadow-gold transition-all"
              >
                <Plus className="h-4 w-4" /> Nova chave
              </button>
            </div>

            {showKeyForm && (
              <div className="card-admin p-6 mb-4">
                <h3 className="text-sm font-bold mb-4">Gerar nova API Key</h3>
                <label className="block text-xs text-[#A0A0A0] mb-1">
                  Nome (identificação)
                </label>
                <input
                  type="text"
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  placeholder="Ex: Integração Mercado Livre"
                  className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-sm mb-4 focus:border-gold focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setShowKeyForm(false)}
                    className="px-3 py-1.5 text-sm text-[#A0A0A0] hover:text-[#F5F5F5]"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={submitKey}
                    disabled={createApiKey.isPending}
                    className="px-4 py-2 bg-gold text-[#0A0A0A] rounded-lg text-sm font-semibold disabled:opacity-50"
                  >
                    {createApiKey.isPending ? 'Gerando…' : 'Gerar chave'}
                  </button>
                </div>
              </div>
            )}

            {keysQuery.isLoading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="card-admin p-4 h-20 animate-pulse bg-[#141414]"
                  />
                ))}
              </div>
            ) : keysQuery.isError ? (
              <div className="card-admin p-8 text-center">
                <p className="text-sm text-red-400 mb-3">
                  {keysQuery.error?.message || 'Erro ao carregar chaves'}
                </p>
                <button
                  onClick={() => keysQuery.refetch()}
                  className="px-3 py-1.5 text-xs bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg hover:border-gold"
                >
                  Tentar novamente
                </button>
              </div>
            ) : keys.length === 0 ? (
              <div className="card-admin p-12 text-center">
                <Key className="h-10 w-10 mx-auto mb-3 text-[#A0A0A0]" />
                <p className="text-[#A0A0A0] text-sm">Nenhuma chave criada</p>
              </div>
            ) : (
              <div className="space-y-3">
                {keys.map((k) => (
                  <div key={k.id} className="card-admin p-4" data-testid={`apikey-${k.id}`}>
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold">{k.name}</p>
                        <p className="text-xs text-[#A0A0A0] mt-1">
                          Criada{' '}
                          {k.created_at
                            ? new Date(k.created_at).toLocaleDateString('pt-BR')
                            : '—'}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          setConfirmDelete({ type: 'key', id: k.id, label: k.name })
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold bg-red-500/10 text-red-400 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3 w-3" /> Revogar
                      </button>
                    </div>
                    <div className="flex items-center gap-2 bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2">
                      <code className="text-xs font-mono text-gold flex-1 truncate">
                        {k.key_prefix}
                        {'•'.repeat(20)}
                      </code>
                      <span className="text-[10px] uppercase tracking-wide text-[#A0A0A0]">
                        {k.is_active ? 'ativa' : 'inativa'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {revealedSecret && (
          <div
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            role="dialog"
            aria-modal="true"
            data-testid="reveal-secret-modal"
          >
            <div className="bg-[#1A1A1A] border border-gold/40 rounded-xl p-6 w-full max-w-lg">
              <h3 className="text-base font-bold mb-2 text-gold">{revealedSecret.label}</h3>
              <p className="text-xs text-[#A0A0A0] mb-4">
                Esta chave aparece apenas uma vez. Copie e guarde em local seguro.
              </p>
              <div className="flex items-center gap-2 bg-[#0A0A0A] border border-[#2E2E2E] rounded-lg px-3 py-3 mb-4">
                <code className="text-xs font-mono text-gold flex-1 break-all">
                  {revealedSecret.value}
                </code>
                <button
                  onClick={() => copy(revealedSecret.value)}
                  className="text-[#A0A0A0] hover:text-gold p-1"
                  aria-label="Copiar"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
              <div className="flex justify-end">
                <button
                  onClick={() => setRevealedSecret(null)}
                  className="px-4 py-2 bg-gold text-[#0A0A0A] rounded-lg text-sm font-semibold"
                >
                  Já copiei
                </button>
              </div>
            </div>
          </div>
        )}

        <ConfirmModal
          open={!!confirmDelete}
          title={confirmDelete?.type === 'webhook' ? 'Excluir webhook?' : 'Revogar chave?'}
          description={
            confirmDelete
              ? confirmDelete.type === 'webhook'
                ? `O webhook ${confirmDelete.label} deixará de receber eventos.`
                : `A chave "${confirmDelete.label}" será revogada. Aplicações que a usam perderão acesso.`
              : undefined
          }
          confirmLabel={confirmDelete?.type === 'webhook' ? 'Excluir' : 'Revogar'}
          variant="danger"
          onConfirm={confirmAndDelete}
          onCancel={() => setConfirmDelete(null)}
        />
      </div>
    </PermissionGate>
  );
}
