'use client';

import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Save, Loader2, Store, CreditCard, Truck, Mail,
  CheckCircle, XCircle, Eye, EyeOff, Upload, AlertTriangle,
  ImageIcon, Phone, RefreshCw, Search
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { BillingTab } from '@/components/settings/BillingTab';
import { TabsNav } from '@/components/ui/TabsNav';
import { Badge } from '@/components/ui/Badge';

interface StoreSettings {
  id: string;
  name: string;
  slug: string;
  domain: string;
  currency: string;
  timezone: string;
  is_active: boolean;
  settings: Record<string, unknown>;
  logo_url?: string;
  favicon_url?: string;
  contact_email?: string;
  contact_phone?: string;
  contact_address?: string;
  cnpj?: string;
}

const TIMEZONES = [
  'America/Sao_Paulo', 'America/Manaus', 'America/Cuiaba', 'America/Fortaleza',
  'America/New_York', 'America/Chicago', 'America/Los_Angeles',
  'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Asia/Tokyo', 'Asia/Shanghai',
];

const TABS = [
  { key: 'store', label: 'Loja', icon: Store },
  { key: 'plano', label: 'Plano & Billing', icon: CreditCard },
  { key: 'payment', label: 'Pagamento', icon: CreditCard },
  { key: 'shipping', label: 'Frete', icon: Truck },
  { key: 'email', label: 'E-mail', icon: Mail },
] as const;

type TabKey = (typeof TABS)[number]['key'];

function cnPJMask(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

export default function ConfiguracoesPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [activeTab, setActiveTab] = useState<TabKey>('store');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && ['store', 'plano', 'payment', 'shipping', 'email'].includes(tab)) {
      setActiveTab(tab as TabKey);
    }
  }, [searchParams]);

  function handleTabChange(key: TabKey) {
    setActiveTab(key);
    const params = new URLSearchParams(window.location.search);
    params.set('tab', key);
    router.replace(`/configuracoes?${params.toString()}`, { scroll: false });
    window.dispatchEvent(new CustomEvent('thuram-settings-tab-change', { detail: { tab: key } }));
  }

  // Transfer ownership states
  const [transferTargetId, setTransferTargetId] = useState('');
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  const storeSlug = typeof window !== 'undefined' ? localStorage.getItem('fastshopping_admin_store_slug') : null;
  const activeStore = user?.stores?.find(s => s.slug === storeSlug) || user?.stores?.[0];
  const tenantId = activeStore?.tenant_id;

  const { data: usersData } = useQuery<{ data: Array<{ id: string; name: string; email: string; role: string }> }>({
    queryKey: ['tenant-users'],
    queryFn: () => api.get('/admin/users'),
    enabled: !!user && user.role === 'owner',
  });

  const transferMutation = useMutation({
    mutationFn: (body: { new_owner_id: string }) =>
      api.post(`/admin/tenants/${tenantId}/transfer-ownership`, body),
    onSuccess: (res: any) => {
      setIsTransferModalOpen(false);
      showToast('success', res.data?.message || 'E-mail de confirmação de transferência enviado.');
    },
    onError: (err: any) => {
      setIsTransferModalOpen(false);
      showToast('error', err.message || 'Falha ao iniciar transferência.');
    },
  });

  const confirmMutation = useMutation({
    mutationFn: (body: { token: string }) =>
      api.post(`/admin/tenants/${tenantId}/confirm-transfer`, body),
    onSuccess: (res: any) => {
      showToast('success', 'Propriedade transferida com sucesso! Redirecionando...');
      setTimeout(() => {
        localStorage.removeItem('fastshopping_admin_token');
        localStorage.removeItem('fastshopping_admin_refresh_token');
        localStorage.removeItem('fastshopping_admin_user');
        window.location.href = '/admin/login';
      }, 2000);
    },
    onError: (err: any) => {
      showToast('error', err.message || 'Falha ao confirmar transferência de propriedade.');
    },
  });

  const confirmToken = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('confirm_transfer_token') : null;

  function handleInitiateTransfer() {
    if (!transferTargetId) return;
    transferMutation.mutate({ new_owner_id: transferTargetId });
  }

  function handleConfirmTransfer() {
    if (!confirmToken) return;
    confirmMutation.mutate({ token: confirmToken });
  }

  const { data, isLoading } = useQuery<{ data: StoreSettings }>({
    queryKey: ['store-settings'],
    queryFn: () => api.get('/admin/settings'),
  });

  const storeData = data?.data;

  // Form state
  const [storeName, setStoreName] = useState('');
  const [currency, setCurrency] = useState('BRL');
  const [timezone, setTimezone] = useState('America/Sao_Paulo');
  const [timezoneSearch, setTimezoneSearch] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [faviconUrl, setFaviconUrl] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactAddress, setContactAddress] = useState('');
  const [cnpj, setCnpj] = useState('');

  // Payment
  const [pixKeyType, setPixKeyType] = useState('random');
  const [pixKey, setPixKey] = useState('');
  const [pixKeyVisible, setPixKeyVisible] = useState(false);
  const [cardGatewayEnabled, setCardGatewayEnabled] = useState(false);
  const [cardGatewayApiKey, setCardGatewayApiKey] = useState('');
  const [apiKeyVisible, setApiKeyVisible] = useState(false);
  const [simulationMode, setSimulationMode] = useState(true);
  const [connectionTest, setConnectionTest] = useState<{ status: 'idle' | 'loading' | 'success' | 'error'; message: string }>({ status: 'idle', message: '' });

  // Shipping
  const [defaultShippingCost, setDefaultShippingCost] = useState('0');
  const [freeShippingMin, setFreeShippingMin] = useState('0');
  const [shippingZones, setShippingZones] = useState<Array<{ zone: string; states: string[]; cost: number; days: number }>>([]);

  // Email
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpPassVisible, setSmtpPassVisible] = useState(false);
  const [smtpFromEmail, setSmtpFromEmail] = useState('');
  const [smtpFromName, setSmtpFromName] = useState('');
  const [smtpTest, setSmtpTest] = useState<{ status: 'idle' | 'loading' | 'success' | 'error'; message: string }>({ status: 'idle', message: '' });

  useEffect(() => {
    if (storeData) {
      setStoreName(storeData.name || '');
      setCurrency(storeData.currency || 'BRL');
      setTimezone(storeData.timezone || 'America/Sao_Paulo');
      setLogoUrl(storeData.logo_url || (storeData.settings as any)?.logo_url || '');
      setFaviconUrl(storeData.favicon_url || (storeData.settings as any)?.favicon_url || '');
      setContactEmail(storeData.contact_email || (storeData.settings as any)?.contact_email || '');
      setContactPhone(storeData.contact_phone || (storeData.settings as any)?.contact_phone || '');
      setContactAddress(storeData.contact_address || (storeData.settings as any)?.contact_address || '');
      setCnpj(storeData.cnpj || (storeData.settings as any)?.cnpj || '');
      const s = storeData.settings as Record<string, unknown>;
      setPixKeyType((s.pix_key_type as string) || 'random');
      setPixKey((s.pix_key as string) || '');
      setCardGatewayEnabled(!!s.card_gateway_enabled);
      setCardGatewayApiKey((s.card_gateway_api_key as string) || '');
      setSimulationMode(s.simulation_mode !== false);
      setDefaultShippingCost(String(s.default_shipping_cost || '0'));
      setFreeShippingMin(String(s.free_shipping_min_total || '0'));
      try {
        const zones = s.shipping_zones as string;
        if (zones) setShippingZones(JSON.parse(zones) || []);
        else setShippingZones([]);
      } catch { setShippingZones([]); }
      setSmtpHost((s.smtp_host as string) || '');
      setSmtpPort(String(s.smtp_port || '587'));
      setSmtpUser((s.smtp_user as string) || '');
      setSmtpPass((s.smtp_password as string) || '');
      setSmtpFromEmail((s.smtp_from_email as string) || '');
      setSmtpFromName((s.smtp_from_name as string) || '');
      setDirty(false);
    }
  }, [storeData]);

  function markDirty() { setDirty(true); }

  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  }

  const saveMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.patch('/admin/settings', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store-settings'] });
      setDirty(false);
      showToast('success', 'Configuracoes salvas com sucesso!');
    },
    onError: (err: Error) => showToast('error', err.message),
  });

  function handleSave() {
    saveMutation.mutate({
      name: storeName, currency, timezone,
      logo_url: logoUrl, favicon_url: faviconUrl,
      contact_email: contactEmail, contact_phone: contactPhone,
      contact_address: contactAddress, cnpj: cnpj.replace(/\D/g, ''),
      pix_key_type: pixKeyType, pix_key: pixKey,
      card_gateway_enabled: cardGatewayEnabled, card_gateway_api_key: cardGatewayApiKey,
      simulation_mode: simulationMode,
      default_shipping_cost: Number(defaultShippingCost),
      free_shipping_min_total: Number(freeShippingMin),
      shipping_zones: JSON.stringify(shippingZones),
      smtp_host: smtpHost, smtp_port: Number(smtpPort),
      smtp_user: smtpUser, smtp_password: smtpPass,
      smtp_from_email: smtpFromEmail, smtp_from_name: smtpFromName,
    });
  }

  async function testConnection(type: 'payment' | 'email') {
    if (type === 'payment') {
      setConnectionTest({ status: 'loading', message: 'Testando conexao...' });
    } else {
      setSmtpTest({ status: 'loading', message: 'Testando conexao SMTP...' });
    }
    try {
      const res = await api.get<{ data: { ok: boolean; message?: string } }>(`/admin/settings/${type}/test`);
      if (type === 'payment') {
        setConnectionTest({ status: 'success', message: res.data?.message || 'Conexao estabelecida com sucesso!' });
      } else {
        setSmtpTest({ status: 'success', message: res.data?.message || 'Conexao SMTP OK!' });
      }
    } catch (err: any) {
      const msg = err.message || 'Falha na conexao';
      if (type === 'payment') {
        setConnectionTest({ status: 'error', message: msg });
      } else {
        setSmtpTest({ status: 'error', message: msg });
      }
    }
  }

  async function handleLogoUpload(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.upload<{ url: string }>('/admin/media/upload', formData);
      setLogoUrl(res.url);
      markDirty();
      showToast('success', 'Logo enviado com sucesso');
    } catch (err: any) {
      showToast('error', err.message || 'Erro ao enviar logo');
    }
  }

  async function handleFaviconUpload(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.upload<{ url: string }>('/admin/media/upload', formData);
      setFaviconUrl(res.url);
      markDirty();
      showToast('success', 'Favicon enviado com sucesso');
    } catch (err: any) {
      showToast('error', err.message || 'Erro ao enviar favicon');
    }
  }

  // Shipping zone editing
  function addShippingZone() {
    setShippingZones([...shippingZones, { zone: '', states: [], cost: 0, days: 3 }]);
    markDirty();
  }

  function updateShippingZone(idx: number, field: string, value: any) {
    const updated = [...shippingZones];
    (updated[idx] as any)[field] = value;
    setShippingZones(updated);
    markDirty();
  }

  function removeShippingZone(idx: number) {
    setShippingZones(shippingZones.filter((_, i) => i !== idx));
    markDirty();
  }

  // Timezone search filter
  const filteredTimezones = timezoneSearch
    ? TIMEZONES.filter(t => t.toLowerCase().includes(timezoneSearch.toLowerCase()))
    : TIMEZONES;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-ink-100 rounded w-48 animate-pulse" />
        <div className="h-64 bg-ink-50 rounded-lg animate-pulse" />
      </div>
    );
  }

  const inputClass = "input-admin w-full";
  const labelClass = "block text-sm text-ink-500 mb-1";

  return (
    <div>
      {confirmToken && tenantId && (
        <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 text-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-red-700 flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4" /> Confirmar Transferência de Propriedade Pendente
            </h3>
            <p className="text-xs text-red-600 mt-1">
              Você acessou a página através de um link de confirmação. Clique no botão ao lado para concluir a transferência de propriedade deste inquilino. Esta ação é definitiva e imediata.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                window.location.replace('/configuracoes');
              }}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-white border border-red-200 text-red-700 hover:bg-red-50"
            >
              Cancelar
            </button>
            <button
              onClick={handleConfirmTransfer}
              disabled={confirmMutation.isPending}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
            >
              {confirmMutation.isPending ? 'Confirmando...' : 'Confirmar e Transferir'}
            </button>
          </div>
        </div>
      )}

      {/* Header with save button */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Configuracoes</h1>
          <p className="text-ink-500 text-sm">Gerencie as configuracoes da loja</p>
        </div>
        {activeTab !== 'plano' && (
          <button
            onClick={handleSave}
            disabled={saveMutation.isPending}
            data-tour="settings-save-button"
            className={`inline-flex items-center gap-2 bg-accent text-ink-950 px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-md transition-all disabled:opacity-50 relative ${dirty ? 'ring-2 ring-accent/50' : ''}`}
          >
            {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar Alteracoes
            {dirty && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[var(--warning)] rounded-full animate-pulse" />}
          </button>
        )}
      </div>

      {toast && (
        <div className={`mb-4 p-3 rounded-md text-sm flex items-center gap-2 animate-fadeIn ${
          toast.type === 'success' ? 'bg-green-50 border border-green-200 text-green-700' : 'bg-red-50 border border-red-200 text-red-700'
        }`}>
          {toast.type === 'success' ? <CheckCircle className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
          {toast.message}
        </div>
      )}

      {/* Sticky tabs */}
      <div className="sticky top-0 z-30 bg-white pb-2">
        <TabsNav
          tabs={TABS.map(t => ({ ...t, key: t.key, label: t.label }))}
          activeTab={activeTab}
          onTabChange={(key) => handleTabChange(key as TabKey)}
        />
      </div>

      {/* Unsaved changes indicator */}
      {dirty && activeTab !== 'plano' && (
        <div className="mb-4 flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--warning-tint)] border border-[var(--warning)]/20 text-sm text-[var(--warning)] animate-fadeIn">
          <AlertTriangle className="h-4 w-4" />
          Alteracoes nao salvas. Salve antes de navegar para outra pagina.
        </div>
      )}

      {/* Tab: Loja */}
      {activeTab === 'store' && (
        <div className="space-y-6">
          <div className="card-admin p-6">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Store className="h-4 w-4 text-green-700" /> Dados da Loja
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Nome da Loja</label>
                <input className={inputClass} value={storeName} onChange={(e) => { setStoreName(e.target.value); markDirty(); }} />
              </div>
              <div>
                <label className={labelClass}>Slug</label>
                <input className={inputClass} value={storeData?.slug || ''} disabled />
              </div>
              <div>
                <label className={labelClass}>Dominio</label>
                <input className={inputClass} value={storeData?.domain || ''} disabled />
              </div>
              <div>
                <label className={labelClass}>Moeda</label>
                <select className={inputClass} value={currency} onChange={(e) => { setCurrency(e.target.value); markDirty(); }}>
                  <option value="BRL">BRL (R$)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (Euro)</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Timezone</label>
                <div className="relative">
                  <Search className="input-leading-icon" />
                  <input
                    className={inputClass + ' has-leading-icon'}
                    value={timezoneSearch}
                    onChange={(e) => setTimezoneSearch(e.target.value)}
                    placeholder="Buscar timezone..."
                  />
                </div>
                <select
                  className={inputClass + ' mt-1'}
                  size={1}
                  value={timezone}
                  onChange={(e) => { setTimezone(e.target.value); markDirty(); }}
                >
                  {filteredTimezones.map(tz => (
                    <option key={tz} value={tz}>{tz}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Logo & Branding */}
          <div className="card-admin p-6">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-green-700" /> Identidade Visual
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className={labelClass}>Logo</label>
                <div className="flex items-center gap-3 mb-3">
                  {logoUrl ? (
                    <div className="w-16 h-16 rounded-full border-2 border-ink-200 bg-white flex items-center justify-center overflow-hidden">
                      <img src={logoUrl} alt="Logo preview" className="max-w-full max-h-full object-contain" onError={(e) => (e.currentTarget.style.display = 'none')} />
                    </div>
                  ) : (
                    <div className="w-16 h-16 rounded-full border-2 border-dashed border-ink-300 bg-ink-50 flex items-center justify-center">
                      <Upload className="h-5 w-5 text-ink-400" />
                    </div>
                  )}
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-ink-200 hover:border-accent transition-colors"
                    >
                      Upload Logo
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) handleLogoUpload(f); }}
                    />
                    <input
                      className={inputClass + ' text-xs'}
                      value={logoUrl}
                      onChange={(e) => { setLogoUrl(e.target.value); markDirty(); }}
                      placeholder="https://..."
                    />
                  </div>
                </div>
                <p className="text-[10px] text-ink-500">Recomendado: PNG/SVG transparente, 400x100px</p>
              </div>
              <div>
                <label className={labelClass}>Favicon</label>
                <div className="flex items-center gap-3 mb-3">
                  {faviconUrl ? (
                    <div className="w-12 h-12 rounded-lg border-2 border-ink-200 bg-white flex items-center justify-center overflow-hidden">
                      <img src={faviconUrl} alt="Favicon preview" className="w-8 h-8 object-contain" onError={(e) => (e.currentTarget.style.display = 'none')} />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-lg border-2 border-dashed border-ink-300 bg-ink-50 flex items-center justify-center">
                      <Upload className="h-4 w-4 text-ink-400" />
                    </div>
                  )}
                  <div className="flex flex-col gap-2">
                    <label className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-ink-200 hover:border-accent transition-colors cursor-pointer">
                      Upload Favicon
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFaviconUpload(f); }}
                      />
                    </label>
                    <input
                      className={inputClass + ' text-xs'}
                      value={faviconUrl}
                      onChange={(e) => { setFaviconUrl(e.target.value); markDirty(); }}
                      placeholder="https://..."
                    />
                  </div>
                </div>
                <p className="text-[10px] text-ink-500">32x32px ou 64x64px, formato .ico/.png</p>
              </div>
            </div>
          </div>

          {/* Contact Info */}
          <div className="card-admin p-6">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Phone className="h-4 w-4 text-green-700" /> Contato da Loja
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>E-mail de Contato</label>
                <input className={inputClass} type="email" value={contactEmail} onChange={(e) => { setContactEmail(e.target.value); markDirty(); }} placeholder="contato@loja.com" />
              </div>
              <div>
                <label className={labelClass}>Telefone / WhatsApp</label>
                <input className={inputClass} value={contactPhone} onChange={(e) => { setContactPhone(e.target.value); markDirty(); }} placeholder="(11) 99999-9999" />
              </div>
              <div>
                <label className={labelClass}>CNPJ</label>
                <input
                  className={inputClass}
                  value={cnpj}
                  onChange={(e) => { setCnpj(cnPJMask(e.target.value)); markDirty(); }}
                  placeholder="00.000.000/0001-00"
                  maxLength={18}
                />
                <p className="text-[10px] text-ink-500 mt-1">Formato: XX.XXX.XXX/XXXX-XX</p>
              </div>
              <div>
                <label className={labelClass}>Endereco da Loja</label>
                <input className={inputClass} value={contactAddress} onChange={(e) => { setContactAddress(e.target.value); markDirty(); }} placeholder="Rua X, 123 -- Sao Paulo/SP" />
              </div>
            </div>
          </div>

          {/* Transfer Ownership Section */}
          {user?.role === 'owner' && tenantId && (
            <div className="card-admin p-6 border-[var(--danger)]/30 bg-[var(--danger-tint)]/10">
              <h2 className="text-sm font-semibold mb-2 flex items-center gap-2 text-[var(--danger)]">
                <AlertTriangle className="h-4 w-4" /> Transferir Propriedade
              </h2>
              <p className="text-xs text-ink-500 mb-4">
                Transfira a propriedade desta conta/inquilino para outro membro da equipe. Esta ação é irreversível e removerá seus privilégios de proprietário.
              </p>
              
              <div className="max-w-md space-y-3">
                <div>
                  <label className={labelClass}>Selecionar Novo Proprietário</label>
                  <select
                    className={inputClass}
                    value={transferTargetId}
                    onChange={(e) => setTransferTargetId(e.target.value)}
                  >
                    <option value="">Selecione um membro...</option>
                    {usersData?.data
                      ?.filter((u: any) => u.id !== user.id)
                      .map((u: any) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.email}) - {u.role}
                        </option>
                      ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => setIsTransferModalOpen(true)}
                  disabled={!transferTargetId || transferMutation.isPending}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-40 transition-opacity"
                >
                  {transferMutation.isPending ? 'Enviando...' : 'Transferir Propriedade'}
                </button>
              </div>

              {/* Confirmation Modal */}
              {isTransferModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                  <div className="bg-white dark:bg-ink-950 rounded-xl max-w-md w-full p-6 shadow-xl space-y-4">
                    <h3 className="text-base font-bold text-red-700 flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5" /> Confirmar Transferência
                    </h3>
                    <p className="text-sm text-ink-600 dark:text-ink-300">
                      Você está prestes a iniciar a transferência de propriedade para{' '}
                      <strong>
                        {usersData?.data?.find((u: any) => u.id === transferTargetId)?.name}
                      </strong>.
                    </p>
                    <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/30 rounded-lg text-xs text-red-700 dark:text-red-400 font-medium">
                      ATENÇÃO: Um e-mail de confirmação será enviado para o seu e-mail ({user.email}). 
                      A transferência só será concluída após você clicar no link de confirmação do e-mail.
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsTransferModalOpen(false)}
                        className="px-3 py-2 text-xs font-semibold rounded-lg bg-ink-100 dark:bg-ink-900 text-ink-700 dark:text-ink-300 hover:bg-ink-200"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={handleInitiateTransfer}
                        className="px-3 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-750"
                      >
                        Enviar E-mail
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tab: Plano & Billing */}
      {activeTab === 'plano' && <BillingTab />}

      {/* Tab: Pagamento */}
      {activeTab === 'payment' && (
        <div className="space-y-6">
          {/* Sandbox banner */}
          {simulationMode && (
            <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-[var(--warning-tint)] border border-[var(--warning)]/20 text-sm text-[var(--warning)]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Modo sandbox ativo. As transacoes NAO serao processadas de verdade. Desative antes de ir para producao.</span>
            </div>
          )}

          <div className="card-admin p-6" data-tour="payment-pix">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-green-700" /> Pix
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Tipo da Chave</label>
                <select className={inputClass} value={pixKeyType} onChange={(e) => { setPixKeyType(e.target.value); markDirty(); }}>
                  <option value="random">Aleatoria</option>
                  <option value="cpf">CPF</option>
                  <option value="cnpj">CNPJ</option>
                  <option value="email">E-mail</option>
                  <option value="phone">Telefone</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Chave Pix</label>
                <div className="relative">
                  <input
                    className={inputClass + ' pr-10 font-mono'}
                    type={pixKeyVisible ? 'text' : 'password'}
                    value={pixKey}
                    onChange={(e) => { setPixKey(e.target.value); markDirty(); }}
                    placeholder="Chave Pix"
                  />
                  <button
                    type="button"
                    onClick={() => setPixKeyVisible(!pixKeyVisible)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink-400 hover:text-ink-950"
                    aria-label={pixKeyVisible ? 'Ocultar chave' : 'Revelar chave'}
                  >
                    {pixKeyVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="card-admin p-6" data-tour="payment-gateway">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-green-700" /> Cartao de Credito
            </h2>
            <div className="space-y-4 max-w-md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Gateway de Cartao</p>
                  <p className="text-xs text-ink-500">Habilitar processamento por cartao</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" className="sr-only peer" checked={cardGatewayEnabled} onChange={(e) => { setCardGatewayEnabled(e.target.checked); markDirty(); }} />
                  <div className="w-11 h-6 bg-ink-200 rounded-full peer peer-checked:bg-accent peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                </label>
              </div>
              {cardGatewayEnabled && (
                <div>
                  <label className={labelClass}>API Key</label>
                  <div className="relative">
                    <input
                      className={inputClass + ' pr-10 font-mono'}
                      type={apiKeyVisible ? 'text' : 'password'}
                      value={cardGatewayApiKey}
                      onChange={(e) => { setCardGatewayApiKey(e.target.value); markDirty(); }}
                      placeholder="sk_live_..."
                    />
                    <button
                      type="button"
                      onClick={() => setApiKeyVisible(!apiKeyVisible)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink-400 hover:text-ink-950"
                      aria-label={apiKeyVisible ? 'Ocultar chave' : 'Revelar chave'}
                    >
                      {apiKeyVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Modo Sandbox</p>
                  <p className="text-xs text-ink-500">Transacoes de teste</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={simulationMode ? 'warning' : 'accent'}>
                    {simulationMode ? 'Sandbox' : 'Producao'}
                  </Badge>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" checked={simulationMode} onChange={(e) => { setSimulationMode(e.target.checked); markDirty(); }} />
                    <div className="w-11 h-6 bg-ink-200 rounded-full peer peer-checked:bg-accent peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                  </label>
                </div>
              </div>

              {/* Test connection inline feedback */}
              {cardGatewayEnabled && (
                <div>
                  <button
                    onClick={() => testConnection('payment')}
                    disabled={connectionTest.status === 'loading'}
                    data-tour="payment-test"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-white border border-ink-200 hover:border-accent disabled:opacity-50 transition-colors"
                  >
                    {connectionTest.status === 'loading' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    Testar Conexao
                  </button>
                  {connectionTest.status !== 'idle' && (
                    <div className={`mt-2 text-xs flex items-center gap-2 p-2 rounded-lg ${
                      connectionTest.status === 'success' ? 'bg-green-50 text-green-700 border border-green-200' :
                      connectionTest.status === 'error' ? 'bg-red-50 text-[var(--danger)] border border-red-200' :
                      'bg-ink-50 text-ink-500 border border-ink-200'
                    }`}>
                      {connectionTest.status === 'success' ? <CheckCircle className="h-3.5 w-3.5" /> :
                       connectionTest.status === 'error' ? <XCircle className="h-3.5 w-3.5" /> :
                       <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {connectionTest.message}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Frete */}
      {activeTab === 'shipping' && (
        <div className="space-y-6">
          <div className="card-admin p-6">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Truck className="h-4 w-4 text-green-700" /> Configuracoes de Frete
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-xl">
              <div>
                <label className={labelClass}>Custo Padrao de Frete (R$)</label>
                <input className={inputClass} type="number" min="0" step="0.01" value={defaultShippingCost} onChange={(e) => { setDefaultShippingCost(e.target.value); markDirty(); }} />
              </div>
              <div>
                <label className={labelClass}>Frete Gratis a partir de (R$)</label>
                <input className={inputClass} type="number" min="0" step="0.01" value={freeShippingMin} onChange={(e) => { setFreeShippingMin(e.target.value); markDirty(); }} />
                {Number(freeShippingMin) > 0 && (
                  <div className="mt-2 p-3 rounded-lg bg-green-50 border border-green-200 text-sm text-green-700 flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 shrink-0" />
                    Frete gratis acima de {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(freeShippingMin))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Editable zones table */}
          <div className="card-admin p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Truck className="h-4 w-4 text-green-700" /> Zonas de Envio
              </h2>
              <button
                onClick={addShippingZone}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-accent text-ink-950 hover:shadow-md transition-all"
              >
                + Nova Zona
              </button>
            </div>

            {shippingZones.length === 0 ? (
              <div className="text-center py-8 text-ink-400">
                <Truck className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="text-sm">Nenhuma zona de envio configurada</p>
                <p className="text-xs mt-1">Adicione zonas para definir custos de frete por regiao</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-ink-200 text-left">
                      <th className="py-2 px-3 text-xs font-medium text-ink-500 uppercase">Zona</th>
                      <th className="py-2 px-3 text-xs font-medium text-ink-500 uppercase">Estados</th>
                      <th className="py-2 px-3 text-xs font-medium text-ink-500 uppercase">Custo (R$)</th>
                      <th className="py-2 px-3 text-xs font-medium text-ink-500 uppercase">Prazo (dias)</th>
                      <th className="py-2 px-3 text-xs font-medium text-ink-500 uppercase w-12"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {shippingZones.map((zone, idx) => (
                      <tr key={idx} className="border-b border-ink-200 hover:bg-ink-50">
                        <td className="py-2 px-3">
                          <input
                            className="input-admin text-xs py-1.5"
                            value={zone.zone}
                            onChange={(e) => updateShippingZone(idx, 'zone', e.target.value)}
                            placeholder="Ex: Sudeste"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            className="input-admin text-xs py-1.5"
                            value={zone.states.join(', ')}
                            onChange={(e) => updateShippingZone(idx, 'states', e.target.value.split(',').map(s => s.trim()).filter(Boolean))}
                            placeholder="SP, RJ, MG"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            className="input-admin text-xs py-1.5 w-24"
                            type="number"
                            min="0"
                            step="0.01"
                            value={zone.cost}
                            onChange={(e) => updateShippingZone(idx, 'cost', Number(e.target.value))}
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            className="input-admin text-xs py-1.5 w-20"
                            type="number"
                            min="1"
                            value={zone.days}
                            onChange={(e) => updateShippingZone(idx, 'days', Number(e.target.value))}
                          />
                        </td>
                        <td className="py-2 px-3">
                          <button
                            onClick={() => removeShippingZone(idx)}
                            className="p-1.5 rounded-lg text-ink-400 hover:text-[var(--danger)] hover:bg-[var(--danger-tint)]"
                            aria-label="Remover zona"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: E-mail */}
      {activeTab === 'email' && (
        <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr),minmax(280px,340px)]">
          <div className="card-admin min-w-0 overflow-hidden" data-tour="smtp-settings-panel">
            <div className="border-b border-ink-200 px-4 py-3 sm:px-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Mail className="h-4 w-4 text-green-700" /> Configuracao SMTP
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-ink-500">
                Conecte o servidor de e-mail da loja para pedidos, convites e notificacoes automaticas.
              </p>
            </div>

            <div className="space-y-5 p-4 sm:p-5">
              <section className="min-w-0" data-tour="smtp-server">
                <div className="mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">Servidor</h3>
                  <p className="mt-1 text-xs text-ink-400">Use os dados fornecidos pelo provedor SMTP.</p>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr),140px]">
                  <div className="min-w-0">
                    <label className={labelClass}>Servidor SMTP</label>
                    <input className={inputClass} value={smtpHost} onChange={(e) => { setSmtpHost(e.target.value); markDirty(); }} placeholder="smtp.gmail.com" />
                  </div>
                  <div className="min-w-0">
                    <label className={labelClass}>Porta</label>
                    <input className={inputClass} type="number" value={smtpPort} onChange={(e) => { setSmtpPort(e.target.value); markDirty(); }} />
                  </div>
                </div>
              </section>

              <section className="min-w-0" data-tour="smtp-credentials">
                <div className="mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">Credenciais</h3>
                  <p className="mt-1 text-xs text-ink-400">Para Gmail e Workspace, use senha de app em vez da senha normal.</p>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="min-w-0">
                    <label className={labelClass}>Usuario</label>
                    <input className={inputClass} value={smtpUser} onChange={(e) => { setSmtpUser(e.target.value); markDirty(); }} placeholder="user@gmail.com" />
                  </div>
                  <div className="min-w-0">
                    <label className={labelClass}>Senha</label>
                    <div className="relative">
                      <input
                        className={inputClass + ' pr-10'}
                        type={smtpPassVisible ? 'text' : 'password'}
                        value={smtpPass}
                        onChange={(e) => { setSmtpPass(e.target.value); markDirty(); }}
                        placeholder="****"
                      />
                      <button
                        type="button"
                        onClick={() => setSmtpPassVisible(!smtpPassVisible)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-ink-400 hover:text-ink-950"
                        aria-label={smtpPassVisible ? 'Ocultar senha' : 'Revelar senha'}
                      >
                        {smtpPassVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              <section className="min-w-0" data-tour="smtp-sender">
                <div className="mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-ink-500">Remetente</h3>
                  <p className="mt-1 text-xs text-ink-400">Configure como a loja aparece na caixa de entrada do cliente.</p>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="min-w-0">
                    <label className={labelClass}>E-mail do Remetente</label>
                    <input className={inputClass} value={smtpFromEmail} onChange={(e) => { setSmtpFromEmail(e.target.value); markDirty(); }} placeholder="no-reply@loja.com" />
                  </div>
                  <div className="min-w-0">
                    <label className={labelClass}>Nome do Remetente</label>
                    <input className={inputClass} value={smtpFromName} onChange={(e) => { setSmtpFromName(e.target.value); markDirty(); }} placeholder="Minha Loja" />
                  </div>
                </div>
              </section>

              <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-ink-200 bg-ink-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-900">Teste a conexao depois de salvar</p>
                  <p className="mt-1 text-xs text-ink-500">O teste usa as credenciais gravadas no banco da loja.</p>
                </div>
                <button
                  onClick={() => testConnection('email')}
                  disabled={smtpTest.status === 'loading'}
                  data-tour="smtp-test-button"
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-2 text-sm font-semibold transition-colors hover:border-accent disabled:opacity-50 sm:w-auto sm:shrink-0"
                >
                  {smtpTest.status === 'loading' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Testar Conexao
                </button>
              </div>

              {smtpTest.status !== 'idle' && (
                <div className={`text-xs flex items-start gap-2 p-3 rounded-lg ${
                  smtpTest.status === 'success' ? 'bg-green-50 text-green-700 border border-green-200' :
                  smtpTest.status === 'error' ? 'bg-red-50 text-[var(--danger)] border border-red-200' :
                  'bg-ink-50 text-ink-500 border border-ink-200'
                }`}>
                  {smtpTest.status === 'success' ? <CheckCircle className="h-4 w-4 shrink-0" /> :
                   smtpTest.status === 'error' ? <XCircle className="h-4 w-4 shrink-0" /> :
                   <Loader2 className="h-4 w-4 shrink-0 animate-spin" />}
                  <div className="min-w-0">
                    <p>{smtpTest.message}</p>
                    {smtpTest.status === 'success' && (
                      <p className="mt-1 text-[10px] text-ink-400">Um e-mail de teste sera enviado para {smtpFromEmail || 'o endereco configurado'}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          <aside className="card-admin min-w-0 h-fit p-4 sm:p-5" data-tour="smtp-template-preview">
            <p className="text-xs font-semibold text-ink-500 mb-3 uppercase tracking-wider">Preview do e-mail</p>
            <div className="rounded-lg border border-ink-200 bg-white p-4 text-sm shadow-sm">
              <p className="break-words border-b border-ink-200 pb-3 text-xs leading-5 text-ink-400">
                <strong>De:</strong> {smtpFromName || 'Loja'} &lt;{smtpFromEmail || 'no-reply@loja.com'}&gt;<br />
                <strong>Assunto:</strong> Seu pedido #1234 foi confirmado
              </p>
              <div className="space-y-2 pt-3 text-ink-700">
                <p>Ola, <strong>{'{{customer_name}}'}</strong>!</p>
                <p>Seu pedido <strong>{'#{{order_number}}'}</strong> foi confirmado e esta sendo preparado.</p>
                <p className="break-words text-xs text-ink-400">Enviado via {smtpHost || 'smtp.exemplo.com'}:{smtpPort || '587'}</p>
              </div>
            </div>
            {!smtpHost && (
              <p className="mt-3 rounded-lg bg-ink-50 p-3 text-xs leading-5 text-ink-500">
                Preencha o servidor SMTP para ativar o envio real pela loja. Enquanto isso, o ambiente local usa Mailpit.
              </p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
