'use client';

import { Settings, Store, Mail, Shield, Bell, Globe, Save } from 'lucide-react';
import { useState } from 'react';

export default function ConfiguracoesPage() {
  const [store, setStore] = useState({
    store_name: 'Thuram Cell',
    store_slug: 'thuram-cell',
    store_email: 'contato@thuramcell.com.br',
    store_phone: '(11) 99999-9999',
    cnpj: '',
    whatsapp_number: '5511999999999',
  });

  const [notifications, setNotifications] = useState({
    email_provider: 'mailpit',
    whatsapp_active: false,
    sms_active: false,
    telegram_active: false,
    order_confirmation_email: true,
    order_shipped_email: true,
    order_status_whatsapp: false,
  });

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    // In production, send to API
    alert('Configurações salvas!');
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Configurações</h1>
          <p className="text-premium-muted text-sm">Gerencie as configurações da loja</p>
        </div>
        <button onClick={handleSave} className="inline-flex items-center gap-2 bg-gold text-surface-black px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all">
          <Save className="h-4 w-4" /> Salvar Alterações
        </button>
      </div>

      <div className="grid gap-6">
        {/* Store */}
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Store className="h-4 w-4 text-gold" /> Dados da Loja
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-premium-muted mb-1">Nome da Loja</label>
              <input className="input-admin w-full" value={store.store_name}
                onChange={e => setStore({ ...store, store_name: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">Slug</label>
              <input className="input-admin w-full" value={store.store_slug}
                onChange={e => setStore({ ...store, store_slug: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">Email de Contato</label>
              <input className="input-admin w-full" type="email" value={store.store_email}
                onChange={e => setStore({ ...store, store_email: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">Telefone</label>
              <input className="input-admin w-full" value={store.store_phone}
                onChange={e => setStore({ ...store, store_phone: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">CNPJ</label>
              <input className="input-admin w-full" value={store.cnpj}
                onChange={e => setStore({ ...store, store_cnpj: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">WhatsApp (55+DDD+Número)</label>
              <input className="input-admin w-full" value={store.whatsapp_number}
                onChange={e => setStore({ ...store, whatsapp_number: e.target.value })} />
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Bell className="h-4 w-4 text-gold" /> Notificações
          </h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-premium-muted mb-1">Provedor de Email</label>
              <select className="input-admin w-full max-w-xs" value={notifications.email_provider}
                onChange={e => setNotifications({ ...notifications, email_provider: e.target.value })}>
                <option value="mailpit">Mailpit (Desenvolvimento)</option>
                <option value="smtp">SMTP</option>
                <option value="sendgrid">SendGrid</option>
                <option value="aws_ses">AWS SES</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="flex items-center gap-2">
                <input type="checkbox" className="accent-gold" checked={notifications.order_confirmation_email}
                  onChange={e => setNotifications({ ...notifications, order_confirmation_email: e.target.checked })} />
                <span className="text-sm text-premium-muted">Email de confirmação de pedido</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" className="accent-gold" checked={notifications.order_shipped_email}
                  onChange={e => setNotifications({ ...notifications, order_shipped_email: e.target.checked })} />
                <span className="text-sm text-premium-muted">Email de pedido enviado</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" className="accent-gold" checked={notifications.whatsapp_active}
                  onChange={e => setNotifications({ ...notifications, whatsapp_active: e.target.checked })} />
                <span className="text-sm text-premium-muted">Ativar notificações por WhatsApp</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" className="accent-gold" checked={notifications.sms_active}
                  onChange={e => setNotifications({ ...notifications, sms_active: e.target.checked })} />
                <span className="text-sm text-premium-muted">Ativar notificações por SMS</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" className="accent-gold" checked={notifications.telegram_active}
                  onChange={e => setNotifications({ ...notifications, telegram_active: e.target.checked })} />
                <span className="text-sm text-premium-muted">Ativar notificações por Telegram</span>
              </label>
            </div>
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
