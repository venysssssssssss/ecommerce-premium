'use client';

import { Settings, Store, Mail, Shield, Bell, Globe, Save, Loader2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

interface StoreSettings {
  id: string;
  name: string;
  slug: string;
  domain: string;
  currency: string;
  timezone: string;
  is_active: boolean;
  settings: Record<string, unknown>;
}

export default function ConfiguracoesPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const { data, isLoading } = useQuery<{ data: StoreSettings }>({
    queryKey: ['store-settings'],
    queryFn: () => api.get('/admin/settings'),
  });

  const storeData = data?.data;

  const [storeName, setStoreName] = useState('');
  const [currency, setCurrency] = useState('BRL');
  const [timezone, setTimezone] = useState('America/Sao_Paulo');
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [whatsappNotifs, setWhatsappNotifs] = useState(false);
  const [smsNotifs, setSmsNotifs] = useState(false);
  const [telegramNotifs, setTelegramNotifs] = useState(false);

  useEffect(() => {
    if (storeData) {
      setStoreName(storeData.name);
      setCurrency(storeData.currency);
      setTimezone(storeData.timezone);
      setEmailNotifs(!!storeData.settings.email_notifications);
      setWhatsappNotifs(!!storeData.settings.whatsapp_notifications);
      setSmsNotifs(!!storeData.settings.sms_notifications);
      setTelegramNotifs(!!storeData.settings.telegram_notifications);
    }
  }, [storeData]);

  const saveMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.patch('/admin/settings', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store-settings'] });
      setSuccess('Configurações salvas!');
      setError('');
      setTimeout(() => setSuccess(''), 3000);
    },
    onError: (err: Error) => {
      setError(err.message);
      setSuccess('');
    },
  });

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    saveMutation.mutate({
      name: storeName,
      currency,
      timezone,
      email_notifications: emailNotifs,
      whatsapp_notifications: whatsappNotifs,
      sms_notifications: smsNotifs,
      telegram_notifications: telegramNotifs,
    });
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-gray-200 rounded w-48 animate-pulse" />
        <div className="h-64 bg-gray-100 rounded-lg animate-pulse" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Configurações</h1>
          <p className="text-premium-muted text-sm">Gerencie as configurações da loja</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saveMutation.isPending}
          className="inline-flex items-center gap-2 bg-gold text-surface-black px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all disabled:opacity-50"
        >
          {saveMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Salvar Alterações
        </button>
      </div>

      {success && (
        <div className="mb-4 p-3 bg-green-50 border border-green-200 text-green-700 rounded-md text-sm">
          {success}
        </div>
      )}
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">
          {error}
        </div>
      )}

      <div className="grid gap-6">
        {/* Store */}
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Store className="h-4 w-4 text-gold" /> Dados da Loja
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-premium-muted mb-1">Nome da Loja</label>
              <input
                className="input-admin w-full"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">Slug</label>
              <input className="input-admin w-full" value={storeData?.slug || ''} disabled />
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">Domínio</label>
              <input className="input-admin w-full" value={storeData?.domain || ''} disabled />
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">Moeda</label>
              <select
                className="input-admin w-full"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                <option value="BRL">BRL (R$)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">Timezone</label>
              <select
                className="input-admin w-full"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              >
                <option value="America/Sao_Paulo">America/Sao Paulo</option>
                <option value="America/New_York">America/New York</option>
                <option value="Europe/London">Europe/London</option>
              </select>
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Bell className="h-4 w-4 text-gold" /> Notificações
          </h2>
          <div className="space-y-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="accent-gold"
                  checked={emailNotifs}
                  onChange={(e) => setEmailNotifs(e.target.checked)}
                />
                <span className="text-sm text-premium-muted">Ativar notificações por Email</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="accent-gold"
                  checked={whatsappNotifs}
                  onChange={(e) => setWhatsappNotifs(e.target.checked)}
                />
                <span className="text-sm text-premium-muted">Ativar notificações por WhatsApp</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="accent-gold"
                  checked={smsNotifs}
                  onChange={(e) => setSmsNotifs(e.target.checked)}
                />
                <span className="text-sm text-premium-muted">Ativar notificações por SMS</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="accent-gold"
                  checked={telegramNotifs}
                  onChange={(e) => setTelegramNotifs(e.target.checked)}
                />
                <span className="text-sm text-premium-muted">Ativar notificações por Telegram</span>
              </label>
            </div>
        </div>

        {/* Security Placeholder */}
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Shield className="h-4 w-4 text-gold" /> Segurança
          </h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between max-w-md">
              <div>
                <p className="text-sm font-medium">Autenticação de Dois Fatores</p>
                <p className="text-xs text-premium-muted">Adicione uma camada extra de segurança</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" />
                <div className="w-11 h-6 bg-surface rounded-full peer peer-checked:bg-gold peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
              </label>
            </div>
            <div className="flex items-center justify-between max-w-md">
              <div>
                <p className="text-sm font-medium">Bloqueio por IP</p>
                <p className="text-xs text-premium-muted">Bloqueie IPs após múltiplas falhas de login</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" defaultChecked />
                <div className="w-11 h-6 bg-surface rounded-full peer peer-checked:bg-gold peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all" />
              </label>
            </div>
          </div>
        </div>

        {/* LGPD */}
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Globe className="h-4 w-4 text-gold" /> LGPD / Privacidade
          </h2>
          <div className="space-y-3">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="accent-gold" defaultChecked />
              <span className="text-sm text-premium-muted">Coleta de consentimento para cookies</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="accent-gold" defaultChecked />
              <span className="text-sm text-premium-muted">Coleta de consentimento para marketing</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="accent-gold" defaultChecked />
              <span className="text-sm text-premium-muted">Botão de exportação de dados para clientes</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="accent-gold" defaultChecked />
              <span className="text-sm text-premium-muted">Botão de exclusão de dados para clientes</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
