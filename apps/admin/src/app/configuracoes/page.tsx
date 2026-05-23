'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Save, Loader2, Store, CreditCard, Truck, Mail, Plug, CheckCircle, XCircle, Upload, ImageIcon, Phone, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { BillingTab } from '@/components/settings/BillingTab';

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

const TABS = [
  { key: 'store', label: 'Loja', icon: Store },
  { key: 'plano', label: 'Plano & Billing', icon: Sparkles },
  { key: 'payment', label: 'Pagamento', icon: CreditCard },
  { key: 'shipping', label: 'Frete', icon: Truck },
  { key: 'email', label: 'E-mail', icon: Mail },
  { key: 'integrations', label: 'Integrações', icon: Plug },
] as const;

type TabKey = (typeof TABS)[number]['key'];

export default function ConfiguracoesPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabKey>('store');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const { data, isLoading } = useQuery<{ data: StoreSettings }>({
    queryKey: ['store-settings'],
    queryFn: () => api.get('/admin/settings'),
  });

  const storeData = data?.data;

  // ── Form state ──
  const [storeName, setStoreName] = useState('');
  const [currency, setCurrency] = useState('BRL');
  const [timezone, setTimezone] = useState('America/Sao_Paulo');
  const [logoUrl, setLogoUrl] = useState('');
  const [faviconUrl, setFaviconUrl] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactAddress, setContactAddress] = useState('');
  const [cnpj, setCnpj] = useState('');

  // Payment
  const [pixKeyType, setPixKeyType] = useState('random');
  const [pixKey, setPixKey] = useState('');
  const [cardGatewayEnabled, setCardGatewayEnabled] = useState(false);
  const [cardGatewayApiKey, setCardGatewayApiKey] = useState('');
  const [simulationMode, setSimulationMode] = useState(true);

  // Shipping
  const [defaultShippingCost, setDefaultShippingCost] = useState('0');
  const [freeShippingMin, setFreeShippingMin] = useState('0');
  const [shippingZones, setShippingZones] = useState('');

  // Email
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [smtpFromEmail, setSmtpFromEmail] = useState('');
  const [smtpFromName, setSmtpFromName] = useState('');

  // Integrations
  const [metaPixelId, setMetaPixelId] = useState('');
  const [metaPixelEnabled, setMetaPixelEnabled] = useState(false);
  const [ga4Id, setGa4Id] = useState('');
  const [ga4Enabled, setGa4Enabled] = useState(false);

  useEffect(() => {
    if (storeData) {
      setStoreName(storeData.name);
      setCurrency(storeData.currency);
      setTimezone(storeData.timezone);
      setLogoUrl(storeData.logo_url || (storeData.settings as any)?.logo_url || '');
      setFaviconUrl(storeData.favicon_url || (storeData.settings as any)?.favicon_url || '');
      setContactEmail(storeData.contact_email || (storeData.settings as any)?.contact_email || '');
      setContactPhone(storeData.contact_phone || (storeData.settings as any)?.contact_phone || '');
      setContactAddress(storeData.contact_address || (storeData.settings as any)?.contact_address || '');
      setCnpj(storeData.cnpj || (storeData.settings as any)?.cnpj || '');
      const s = storeData.settings as Record<string, unknown>;
      // Payment
      setPixKeyType((s.pix_key_type as string) || 'random');
      setPixKey((s.pix_key as string) || '');
      setCardGatewayEnabled(!!s.card_gateway_enabled);
      setCardGatewayApiKey((s.card_gateway_api_key as string) || '');
      setSimulationMode(s.simulation_mode !== false);
      // Shipping
      setDefaultShippingCost(String(s.default_shipping_cost || '0'));
      setFreeShippingMin(String(s.free_shipping_min_total || '0'));
      setShippingZones((s.shipping_zones as string) || '');
      // Email
      setSmtpHost((s.smtp_host as string) || '');
      setSmtpPort(String(s.smtp_port || '587'));
      setSmtpUser((s.smtp_user as string) || '');
      setSmtpPass((s.smtp_password as string) || '');
      setSmtpFromEmail((s.smtp_from_email as string) || '');
      setSmtpFromName((s.smtp_from_name as string) || '');
      // Integrations
      setMetaPixelId((s.meta_pixel_id as string) || '');
      setMetaPixelEnabled(!!s.meta_pixel_enabled);
      setGa4Id((s.ga4_measurement_id as string) || '');
      setGa4Enabled(!!s.ga4_enabled);
    }
  }, [storeData]);

  function showToast(type: 'success' | 'error', message: string) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  }

  const saveMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.patch('/admin/settings', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store-settings'] });
      showToast('success', 'Configurações salvas com sucesso!');
    },
    onError: (err: Error) => showToast('error', err.message),
  });

  function handleSave() {
    saveMutation.mutate({
      name: storeName, currency, timezone,
      logo_url: logoUrl, favicon_url: faviconUrl,
      contact_email: contactEmail, contact_phone: contactPhone,
      contact_address: contactAddress, cnpj,
      pix_key_type: pixKeyType, pix_key: pixKey,
      card_gateway_enabled: cardGatewayEnabled, card_gateway_api_key: cardGatewayApiKey,
      simulation_mode: simulationMode,
      default_shipping_cost: Number(defaultShippingCost),
      free_shipping_min_total: Number(freeShippingMin),
      shipping_zones: shippingZones,
      smtp_host: smtpHost, smtp_port: Number(smtpPort),
      smtp_user: smtpUser, smtp_password: smtpPass,
      smtp_from_email: smtpFromEmail, smtp_from_name: smtpFromName,
      meta_pixel_id: metaPixelId, meta_pixel_enabled: metaPixelEnabled,
      ga4_measurement_id: ga4Id, ga4_enabled: ga4Enabled,
    });
  }

  async function testConnection(type: 'payment' | 'email') {
    try {
      await api.get(`/admin/settings/${type}/test`);
      showToast('success', `Conexão ${type === 'payment' ? 'do gateway' : 'SMTP'} OK!`);
    } catch {
      showToast('error', `Falha na conexão ${type === 'payment' ? 'do gateway' : 'SMTP'}`);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-gray-200 rounded w-48 animate-pulse" />
        <div className="h-64 bg-gray-100 rounded-lg animate-pulse" />
      </div>
    );
  }

  const inputClass = "input-admin w-full";
  const labelClass = "block text-sm text-premium-muted mb-1";

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Configurações</h1>
          <p className="text-premium-muted text-sm">Gerencie as configurações da loja</p>
        </div>
        {activeTab !== 'plano' && (
          <button
            onClick={handleSave}
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-2 bg-gold text-surface-black px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all disabled:opacity-50"
          >
            {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar Alterações
          </button>
        )}
      </div>

      {toast && (
        <div className={`mb-4 p-3 rounded-md text-sm flex items-center gap-2 ${
          toast.type === 'success' ? 'bg-green-50 border border-green-200 text-green-700' : 'bg-red-50 border border-red-200 text-red-700'
        }`}>
          {toast.type === 'success' ? <CheckCircle className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
          {toast.message}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-[#2E2E2E] overflow-x-auto">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === key
                ? 'border-gold text-gold'
                : 'border-transparent text-[#A0A0A0] hover:text-[#F5F5F5]'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab: Loja */}
      {activeTab === 'store' && (
        <>
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Store className="h-4 w-4 text-gold" /> Dados da Loja
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Nome da Loja</label>
              <input className={inputClass} value={storeName} onChange={(e) => setStoreName(e.target.value)} />
            </div>
            <div>
              <label className={labelClass}>Slug</label>
              <input className={inputClass} value={storeData?.slug || ''} disabled />
            </div>
            <div>
              <label className={labelClass}>Domínio</label>
              <input className={inputClass} value={storeData?.domain || ''} disabled />
            </div>
            <div>
              <label className={labelClass}>Moeda</label>
              <select className={inputClass} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                <option value="BRL">BRL (R$)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Timezone</label>
              <select className={inputClass} value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                <option value="America/Sao_Paulo">America/Sao Paulo</option>
                <option value="America/New_York">America/New York</option>
                <option value="Europe/London">Europe/London</option>
              </select>
            </div>
          </div>
        </div>

        {/* Logo & Branding */}
        <div className="card-admin p-6 mt-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-gold" /> Identidade Visual
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className={labelClass}>URL do Logo</label>
              <input className={inputClass} value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://cdn.loja.com/logo.png" />
              {logoUrl && (
                <div className="mt-3 p-3 bg-surface rounded-lg border border-border">
                  <img src={logoUrl} alt="Logo preview" className="max-h-16 max-w-[200px] object-contain" onError={(e) => (e.currentTarget.style.display = 'none')} />
                </div>
              )}
              <p className="text-[10px] text-premium-muted mt-1">Recomendado: PNG/SVG transparente, 400x100px</p>
            </div>
            <div>
              <label className={labelClass}>URL do Favicon</label>
              <input className={inputClass} value={faviconUrl} onChange={(e) => setFaviconUrl(e.target.value)} placeholder="https://cdn.loja.com/favicon.ico" />
              {faviconUrl && (
                <div className="mt-3 p-3 bg-surface rounded-lg border border-border inline-flex items-center gap-2">
                  <img src={faviconUrl} alt="Favicon preview" className="w-8 h-8 object-contain" onError={(e) => (e.currentTarget.style.display = 'none')} />
                  <span className="text-xs text-premium-muted">Favicon</span>
                </div>
              )}
              <p className="text-[10px] text-premium-muted mt-1">32x32px ou 64x64px, formato .ico/.png</p>
            </div>
          </div>
        </div>

        {/* Contact Info */}
        <div className="card-admin p-6 mt-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Phone className="h-4 w-4 text-gold" /> Contato da Loja
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>E-mail de Contato</label>
              <input className={inputClass} type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="contato@loja.com" />
            </div>
            <div>
              <label className={labelClass}>Telefone / WhatsApp</label>
              <input className={inputClass} value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="(11) 99999-9999" />
            </div>
            <div>
              <label className={labelClass}>CNPJ</label>
              <input className={inputClass} value={cnpj} onChange={(e) => setCnpj(e.target.value)} placeholder="00.000.000/0001-00" />
            </div>
            <div>
              <label className={labelClass}>Endereço da Loja</label>
              <input className={inputClass} value={contactAddress} onChange={(e) => setContactAddress(e.target.value)} placeholder="Rua X, 123 — São Paulo/SP" />
            </div>
          </div>
        </div>
        </>
      )}

      {/* Tab: Plano & Billing */}
      {activeTab === 'plano' && <BillingTab />}

      {/* Tab: Pagamento */}
      {activeTab === 'payment' && (
        <div className="space-y-6">
          <div className="card-admin p-6">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-gold" /> Pix
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Tipo da Chave</label>
                <select className={inputClass} value={pixKeyType} onChange={(e) => setPixKeyType(e.target.value)}>
                  <option value="random">Aleatória</option>
                  <option value="cpf">CPF</option>
                  <option value="cnpj">CNPJ</option>
                  <option value="email">E-mail</option>
                  <option value="phone">Telefone</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Chave Pix</label>
                <input className={inputClass} value={pixKey} onChange={(e) => setPixKey(e.target.value)} placeholder="Chave Pix" />
              </div>
            </div>
          </div>

          <div className="card-admin p-6">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-gold" /> Cartão de Crédito
            </h2>
            <div className="space-y-4 max-w-md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Gateway de Cartão</p>
                  <p className="text-xs text-premium-muted">Habilitar processamento por cartão</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" className="sr-only peer" checked={cardGatewayEnabled} onChange={(e) => setCardGatewayEnabled(e.target.checked)} />
                  <div className="w-11 h-6 bg-surface rounded-full peer peer-checked:bg-gold peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                </label>
              </div>
              {cardGatewayEnabled && (
                <div>
                  <label className={labelClass}>API Key</label>
                  <input className={inputClass} type="password" value={cardGatewayApiKey} onChange={(e) => setCardGatewayApiKey(e.target.value)} placeholder="sk_live_..." />
                </div>
              )}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Modo Simulação</p>
                  <p className="text-xs text-premium-muted">Pagamentos não serão processados de verdade</p>
                </div>
                <div className="flex items-center gap-2">
                  {simulationMode && <span className="text-xs px-2 py-0.5 bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 rounded-full">Modo Simulação</span>}
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" checked={simulationMode} onChange={(e) => setSimulationMode(e.target.checked)} />
                    <div className="w-11 h-6 bg-surface rounded-full peer peer-checked:bg-gold peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                  </label>
                </div>
              </div>
              {cardGatewayEnabled && (
                <button onClick={() => testConnection('payment')} className="btn-admin inline-flex items-center gap-2">
                  <Plug className="h-4 w-4" /> Testar Conexão
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Frete */}
      {activeTab === 'shipping' && (
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Truck className="h-4 w-4 text-gold" /> Configurações de Frete
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-xl">
            <div>
              <label className={labelClass}>Custo Padrão de Frete (R$)</label>
              <input className={inputClass} type="number" min="0" step="0.01" value={defaultShippingCost} onChange={(e) => setDefaultShippingCost(e.target.value)} />
            </div>
            <div>
              <label className={labelClass}>Frete Grátis a partir de (R$)</label>
              <input className={inputClass} type="number" min="0" step="0.01" value={freeShippingMin} onChange={(e) => setFreeShippingMin(e.target.value)} />
            </div>
            <div className="md:col-span-2">
              <label className={labelClass}>Zonas de Envio (JSON)</label>
              <textarea
                className={inputClass}
                rows={5}
                value={shippingZones}
                onChange={(e) => setShippingZones(e.target.value)}
                placeholder='[{"zone": "Sudeste", "states": ["SP","RJ","MG","ES"], "cost": 15, "days": 3}]'
              />
              <p className="text-xs text-premium-muted mt-1">Formato: array de objetos com zone, states, cost, days</p>
            </div>
          </div>
        </div>
      )}

      {/* Tab: E-mail */}
      {activeTab === 'email' && (
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Mail className="h-4 w-4 text-gold" /> Configuração SMTP
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-xl">
            <div>
              <label className={labelClass}>Servidor SMTP</label>
              <input className={inputClass} value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} placeholder="smtp.gmail.com" />
            </div>
            <div>
              <label className={labelClass}>Porta</label>
              <input className={inputClass} type="number" value={smtpPort} onChange={(e) => setSmtpPort(e.target.value)} />
            </div>
            <div>
              <label className={labelClass}>Usuário</label>
              <input className={inputClass} value={smtpUser} onChange={(e) => setSmtpUser(e.target.value)} placeholder="user@gmail.com" />
            </div>
            <div>
              <label className={labelClass}>Senha</label>
              <input className={inputClass} type="password" value={smtpPass} onChange={(e) => setSmtpPass(e.target.value)} />
            </div>
            <div>
              <label className={labelClass}>E-mail do Remetente</label>
              <input className={inputClass} value={smtpFromEmail} onChange={(e) => setSmtpFromEmail(e.target.value)} placeholder="no-reply@loja.com" />
            </div>
            <div>
              <label className={labelClass}>Nome do Remetente</label>
              <input className={inputClass} value={smtpFromName} onChange={(e) => setSmtpFromName(e.target.value)} placeholder="Minha Loja" />
            </div>
          </div>
          <button onClick={() => testConnection('email')} className="btn-admin inline-flex items-center gap-2 mt-4">
            <Plug className="h-4 w-4" /> Testar Conexão
          </button>
        </div>
      )}

      {/* Tab: Integrações */}
      {activeTab === 'integrations' && (
        <div className="space-y-6">
          <div className="card-admin p-6">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Plug className="h-4 w-4 text-gold" /> Meta Pixel
            </h2>
            <div className="space-y-4 max-w-md">
              <div className="flex items-center justify-between">
                <p className="text-sm">Habilitado</p>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" className="sr-only peer" checked={metaPixelEnabled} onChange={(e) => setMetaPixelEnabled(e.target.checked)} />
                  <div className="w-11 h-6 bg-surface rounded-full peer peer-checked:bg-gold peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                </label>
              </div>
              <div>
                <label className={labelClass}>Meta Pixel ID</label>
                <input className={inputClass} value={metaPixelId} onChange={(e) => setMetaPixelId(e.target.value)} placeholder="1234567890" />
              </div>
            </div>
          </div>
          <div className="card-admin p-6">
            <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Plug className="h-4 w-4 text-gold" /> Google Analytics 4
            </h2>
            <div className="space-y-4 max-w-md">
              <div className="flex items-center justify-between">
                <p className="text-sm">Habilitado</p>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" className="sr-only peer" checked={ga4Enabled} onChange={(e) => setGa4Enabled(e.target.checked)} />
                  <div className="w-11 h-6 bg-surface rounded-full peer peer-checked:bg-gold peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
                </label>
              </div>
              <div>
                <label className={labelClass}>Measurement ID</label>
                <input className={inputClass} value={ga4Id} onChange={(e) => setGa4Id(e.target.value)} placeholder="G-XXXXXXXXXX" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
