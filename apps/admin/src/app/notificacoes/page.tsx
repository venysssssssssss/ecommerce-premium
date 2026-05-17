'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bell, Mail, Smartphone, Save, RotateCcw, Eye } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/hooks/usePermission';

interface Template {
  key: string;
  label: string;
  channel: 'email' | 'push';
  enabled: boolean;
  subject: string;
  body: string;
  variables: string[];
}

const DEFAULTS: Template[] = [
  {
    key: 'order_paid',
    label: 'Pedido pago',
    channel: 'email',
    enabled: true,
    subject: 'Pagamento confirmado — Pedido #{{order_number}}',
    body: 'Olá {{customer_name}},\n\nRecebemos o pagamento do pedido #{{order_number}} no valor de {{total}}.\nEm breve enviaremos atualizações sobre o envio.\n\nObrigado pela compra!\n— Equipe Thuram Cell',
    variables: ['{{customer_name}}', '{{order_number}}', '{{total}}'],
  },
  {
    key: 'order_shipped',
    label: 'Pedido enviado',
    channel: 'email',
    enabled: true,
    subject: 'Seu pedido #{{order_number}} foi enviado',
    body: 'Olá {{customer_name}},\n\nSeu pedido #{{order_number}} foi enviado!\nCódigo de rastreio: {{tracking_code}}\n\nAcompanhe a entrega: {{tracking_url}}',
    variables: ['{{customer_name}}', '{{order_number}}', '{{tracking_code}}', '{{tracking_url}}'],
  },
  {
    key: 'order_delivered',
    label: 'Pedido entregue',
    channel: 'push',
    enabled: true,
    subject: 'Pedido entregue!',
    body: 'Olá {{customer_name}}, seu pedido #{{order_number}} foi entregue. Avalie sua compra: {{review_url}}',
    variables: ['{{customer_name}}', '{{order_number}}', '{{review_url}}'],
  },
  {
    key: 'abandoned_cart',
    label: 'Carrinho abandonado',
    channel: 'email',
    enabled: false,
    subject: 'Você esqueceu algo no carrinho 🛒',
    body: 'Olá {{customer_name}},\n\nVocê deixou {{item_count}} item(ns) no carrinho. Finalize agora e ganhe {{discount}} de desconto.\n\nVoltar ao carrinho: {{cart_url}}',
    variables: ['{{customer_name}}', '{{item_count}}', '{{discount}}', '{{cart_url}}'],
  },
  {
    key: 'low_stock',
    label: 'Estoque baixo (interno)',
    channel: 'email',
    enabled: true,
    subject: '⚠️ Estoque baixo: {{product_name}}',
    body: 'O produto {{product_name}} (SKU {{sku}}) atingiu {{current_stock}} unidades, abaixo do limite de {{threshold}}.',
    variables: ['{{product_name}}', '{{sku}}', '{{current_stock}}', '{{threshold}}'],
  },
  {
    key: 'new_review',
    label: 'Nova avaliação recebida',
    channel: 'push',
    enabled: true,
    subject: 'Nova avaliação {{rating}}★',
    body: '{{customer_name}} avaliou {{product_name}} com {{rating}}★. Responda em breve.',
    variables: ['{{customer_name}}', '{{product_name}}', '{{rating}}'],
  },
];

const STORAGE_KEY = 'thuram_admin_notification_templates';

function loadTemplates(): Template[] {
  if (typeof window === 'undefined') return DEFAULTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Template[];
    return DEFAULTS.map((d) => parsed.find((p) => p.key === d.key) || d);
  } catch {
    return DEFAULTS;
  }
}

function renderPreview(body: string): string {
  const samples: Record<string, string> = {
    '{{customer_name}}': 'Maria Silva',
    '{{order_number}}': 'TC-1042',
    '{{total}}': 'R$ 1.890,00',
    '{{tracking_code}}': 'BR123456789',
    '{{tracking_url}}': 'https://thuram.com/track/BR123456789',
    '{{review_url}}': 'https://thuram.com/review/abc',
    '{{cart_url}}': 'https://thuram.com/carrinho',
    '{{item_count}}': '2',
    '{{discount}}': '10%',
    '{{product_name}}': 'iPhone 15 Pro 256GB',
    '{{sku}}': 'IP15P-256-BLK',
    '{{current_stock}}': '3',
    '{{threshold}}': '5',
    '{{rating}}': '5',
  };
  let out = body;
  for (const [k, v] of Object.entries(samples)) out = out.split(k).join(v);
  return out;
}

export default function NotificacoesPage() {
  const toast = useToast();
  const [templates, setTemplates] = useState<Template[]>(DEFAULTS);
  const [activeKey, setActiveKey] = useState<string>(DEFAULTS[0].key);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    setTemplates(loadTemplates());
  }, []);

  const active = useMemo(() => templates.find((t) => t.key === activeKey) || templates[0], [templates, activeKey]);

  function patch(p: Partial<Template>) {
    setTemplates((list) => list.map((t) => (t.key === activeKey ? { ...t, ...p } : t)));
    setDirty(true);
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
    setDirty(false);
    toast.success('Templates salvos');
  }

  function reset() {
    if (!confirm('Restaurar todos os templates ao padrão?')) return;
    setTemplates(DEFAULTS);
    localStorage.removeItem(STORAGE_KEY);
    setDirty(false);
    toast.success('Templates restaurados');
  }

  function insertVar(v: string) {
    patch({ body: (active.body || '') + ' ' + v });
  }

  return (
    <PermissionGate permission="manage_settings" fallback={<p className="text-[#A0A0A0]">Sem permissão</p>}>
      <div>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Bell className="h-6 w-6 text-gold" />
            <div>
              <h1 className="text-2xl font-bold">Notificações</h1>
              <p className="text-xs text-[#A0A0A0]">Templates de e-mail e push usados pelo sistema</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={reset}
              className="inline-flex items-center gap-1 px-3 py-2 bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg text-xs text-[#A0A0A0] hover:text-[#F5F5F5]"
            >
              <RotateCcw className="h-3 w-3" /> Padrão
            </button>
            <button
              onClick={save}
              disabled={!dirty}
              className="inline-flex items-center gap-1 px-3 py-2 bg-gold text-[#0A0A0A] rounded-lg text-xs font-semibold disabled:opacity-50"
            >
              <Save className="h-3 w-3" /> Salvar
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <aside className="lg:col-span-3 card-admin p-3 space-y-1">
            {templates.map((t) => (
              <button
                key={t.key}
                onClick={() => { setActiveKey(t.key); setPreview(false); }}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all flex items-center justify-between ${activeKey === t.key ? 'bg-gold/10 text-gold border border-gold/30' : 'hover:bg-[#1A1A1A] text-[#A0A0A0]'}`}
              >
                <span className="flex items-center gap-2 truncate">
                  {t.channel === 'email' ? <Mail className="h-3.5 w-3.5 shrink-0" /> : <Smartphone className="h-3.5 w-3.5 shrink-0" />}
                  {t.label}
                </span>
                <span className={`w-2 h-2 rounded-full shrink-0 ${t.enabled ? 'bg-emerald-400' : 'bg-gray-500'}`} />
              </button>
            ))}
          </aside>

          <section className="lg:col-span-9 card-admin p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold">{active.label}</h2>
                <p className="text-xs text-[#A0A0A0] font-mono">{active.key} • {active.channel}</p>
              </div>
              <label className="flex items-center gap-2 text-xs text-[#A0A0A0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={active.enabled}
                  onChange={(e) => patch({ enabled: e.target.checked })}
                  className="rounded"
                />
                {active.enabled ? 'Ativo' : 'Desativado'}
              </label>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#A0A0A0] mb-1">Canal</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => patch({ channel: 'email' })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${active.channel === 'email' ? 'bg-gold text-[#0A0A0A] border-gold' : 'bg-[#1A1A1A] text-[#A0A0A0] border-[#2E2E2E]'}`}
                  >
                    <Mail className="h-3 w-3 inline mr-1" /> E-mail
                  </button>
                  <button
                    onClick={() => patch({ channel: 'push' })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${active.channel === 'push' ? 'bg-gold text-[#0A0A0A] border-gold' : 'bg-[#1A1A1A] text-[#A0A0A0] border-[#2E2E2E]'}`}
                  >
                    <Smartphone className="h-3 w-3 inline mr-1" /> Push
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#A0A0A0] mb-1">Assunto / Título</label>
                <input
                  type="text"
                  value={active.subject}
                  onChange={(e) => patch({ subject: e.target.value })}
                  className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-sm focus:border-gold focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs text-[#A0A0A0]">Corpo da mensagem</label>
                  <button
                    onClick={() => setPreview((p) => !p)}
                    className="text-xs text-gold hover:underline flex items-center gap-1"
                  >
                    <Eye className="h-3 w-3" /> {preview ? 'Editar' : 'Pré-visualizar'}
                  </button>
                </div>
                {preview ? (
                  <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-4 py-3 text-sm whitespace-pre-wrap min-h-[200px]">
                    <div className="text-xs text-[#A0A0A0] mb-2 pb-2 border-b border-[#2E2E2E]">{renderPreview(active.subject)}</div>
                    {renderPreview(active.body)}
                  </div>
                ) : (
                  <textarea
                    value={active.body}
                    onChange={(e) => patch({ body: e.target.value })}
                    rows={10}
                    className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-sm font-mono focus:border-gold focus:outline-none"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs text-[#A0A0A0] mb-2">Variáveis disponíveis (clique para inserir)</label>
                <div className="flex flex-wrap gap-1.5">
                  {active.variables.map((v) => (
                    <button
                      key={v}
                      onClick={() => insertVar(v)}
                      className="px-2 py-1 rounded-md text-xs font-mono bg-[#1A1A1A] border border-[#2E2E2E] text-gold hover:border-gold transition-all"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </PermissionGate>
  );
}
