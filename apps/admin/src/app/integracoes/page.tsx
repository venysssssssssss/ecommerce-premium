'use client';

import { useEffect, useState } from 'react';
import { Plug, Plus, Trash2, Eye, EyeOff, Copy, Key, Webhook as WebhookIcon, Check, X } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { PermissionGate } from '@/hooks/usePermission';

interface Webhook {
  id: string;
  url: string;
  events: string[];
  secret: string;
  active: boolean;
  created_at: string;
}

interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  secret: string;
  scopes: string[];
  created_at: string;
  last_used?: string;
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

const SCOPE_OPTIONS = ['read:products', 'write:products', 'read:orders', 'write:orders', 'read:customers', 'read:analytics'];

const WEBHOOKS_KEY = 'thuram_admin_webhooks';
const KEYS_KEY = 'thuram_admin_apikeys';

function genId() {
  return 'wh_' + Math.random().toString(36).slice(2, 12);
}
function genSecret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function loadWebhooks(): Webhook[] {
  if (typeof window === 'undefined') return [];
  try { return JSON.parse(localStorage.getItem(WEBHOOKS_KEY) || '[]'); } catch { return []; }
}
function saveWebhooks(list: Webhook[]) {
  localStorage.setItem(WEBHOOKS_KEY, JSON.stringify(list));
}
function loadKeys(): ApiKey[] {
  if (typeof window === 'undefined') return [];
  try { return JSON.parse(localStorage.getItem(KEYS_KEY) || '[]'); } catch { return []; }
}
function saveKeys(list: ApiKey[]) {
  localStorage.setItem(KEYS_KEY, JSON.stringify(list));
}

export default function IntegracoesPage() {
  const toast = useToast();
  const [tab, setTab] = useState<'webhooks' | 'keys'>('webhooks');

  // Webhooks state
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [showWhForm, setShowWhForm] = useState(false);
  const [whUrl, setWhUrl] = useState('');
  const [whEvents, setWhEvents] = useState<Set<string>>(new Set());
  const [revealSecret, setRevealSecret] = useState<Record<string, boolean>>({});

  // API Keys state
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [showKeyForm, setShowKeyForm] = useState(false);
  const [keyName, setKeyName] = useState('');
  const [keyScopes, setKeyScopes] = useState<Set<string>>(new Set());
  const [revealKey, setRevealKey] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setWebhooks(loadWebhooks());
    setKeys(loadKeys());
  }, []);

  function addWebhook() {
    if (!whUrl.trim() || whEvents.size === 0) { toast.error('URL e ao menos 1 evento são obrigatórios'); return; }
    try { new URL(whUrl); } catch { toast.error('URL inválida'); return; }
    const next: Webhook = {
      id: genId(),
      url: whUrl,
      events: Array.from(whEvents),
      secret: genSecret(),
      active: true,
      created_at: new Date().toISOString(),
    };
    const list = [next, ...webhooks];
    setWebhooks(list); saveWebhooks(list);
    setShowWhForm(false); setWhUrl(''); setWhEvents(new Set());
    toast.success('Webhook criado');
  }

  function toggleWebhook(id: string) {
    const list = webhooks.map((w) => (w.id === id ? { ...w, active: !w.active } : w));
    setWebhooks(list); saveWebhooks(list);
  }

  function deleteWebhook(id: string) {
    if (!confirm('Excluir webhook?')) return;
    const list = webhooks.filter((w) => w.id !== id);
    setWebhooks(list); saveWebhooks(list);
    toast.success('Webhook removido');
  }

  function addKey() {
    if (!keyName.trim() || keyScopes.size === 0) { toast.error('Nome e ao menos 1 escopo'); return; }
    const secret = 'thk_live_' + genSecret();
    const next: ApiKey = {
      id: 'key_' + genSecret().slice(0, 10),
      name: keyName,
      prefix: secret.slice(0, 14),
      secret,
      scopes: Array.from(keyScopes),
      created_at: new Date().toISOString(),
    };
    const list = [next, ...keys];
    setKeys(list); saveKeys(list);
    setShowKeyForm(false); setKeyName(''); setKeyScopes(new Set());
    setRevealKey((r) => ({ ...r, [next.id]: true }));
    toast.success('Chave criada — copie agora, não será mostrada novamente');
  }

  function revokeKey(id: string) {
    if (!confirm('Revogar chave? Aplicações que a usam perderão acesso.')) return;
    const list = keys.filter((k) => k.id !== id);
    setKeys(list); saveKeys(list);
    toast.success('Chave revogada');
  }

  function copy(text: string) {
    navigator.clipboard.writeText(text).then(() => toast.success('Copiado'));
  }

  return (
    <PermissionGate permission="manage_settings" fallback={<p className="text-[#A0A0A0]">Sem permissão</p>}>
      <div>
        <div className="flex items-center gap-3 mb-6">
          <Plug className="h-6 w-6 text-gold" />
          <h1 className="text-2xl font-bold">Integrações</h1>
        </div>

        <div className="flex gap-2 mb-6 border-b border-[#2E2E2E]">
          <button
            onClick={() => setTab('webhooks')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${tab === 'webhooks' ? 'text-gold border-gold' : 'text-[#A0A0A0] border-transparent hover:text-[#F5F5F5]'}`}
          >
            <WebhookIcon className="h-4 w-4 inline mr-1" /> Webhooks ({webhooks.length})
          </button>
          <button
            onClick={() => setTab('keys')}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${tab === 'keys' ? 'text-gold border-gold' : 'text-[#A0A0A0] border-transparent hover:text-[#F5F5F5]'}`}
          >
            <Key className="h-4 w-4 inline mr-1" /> API Keys ({keys.length})
          </button>
        </div>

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
                        onClick={() => {
                          const n = new Set(whEvents);
                          if (active) n.delete(ev); else n.add(ev);
                          setWhEvents(n);
                        }}
                        className={`px-2 py-1 rounded-md text-xs font-mono border transition-all ${active ? 'bg-gold text-[#0A0A0A] border-gold' : 'bg-[#1A1A1A] text-[#A0A0A0] border-[#2E2E2E]'}`}
                      >
                        {ev}
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-end gap-2">
                  <button onClick={() => setShowWhForm(false)} className="px-3 py-1.5 text-sm text-[#A0A0A0] hover:text-[#F5F5F5]">Cancelar</button>
                  <button onClick={addWebhook} className="px-4 py-2 bg-gold text-[#0A0A0A] rounded-lg text-sm font-semibold">Criar</button>
                </div>
              </div>
            )}

            {webhooks.length === 0 ? (
              <div className="card-admin p-12 text-center">
                <WebhookIcon className="h-10 w-10 mx-auto mb-3 text-[#A0A0A0]" />
                <p className="text-[#A0A0A0] text-sm">Nenhum webhook configurado</p>
              </div>
            ) : (
              <div className="space-y-3">
                {webhooks.map((w) => (
                  <div key={w.id} className="card-admin p-4">
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-mono truncate">{w.url}</p>
                        <p className="text-xs text-[#A0A0A0] mt-1">
                          Criado {new Date(w.created_at).toLocaleDateString('pt-BR')} • {w.events.length} evento(s)
                        </p>
                      </div>
                      <button
                        onClick={() => toggleWebhook(w.id)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold ${w.active ? 'bg-emerald-500/10 text-emerald-400' : 'bg-gray-500/10 text-gray-400'}`}
                      >
                        {w.active ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                        {w.active ? 'Ativo' : 'Pausado'}
                      </button>
                      <button onClick={() => deleteWebhook(w.id)} className="text-red-400 hover:text-red-300 p-1">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1 mb-3">
                      {w.events.map((ev) => (
                        <span key={ev} className="px-2 py-0.5 rounded-md text-xs font-mono bg-[#1A1A1A] border border-[#2E2E2E] text-[#A0A0A0]">{ev}</span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2">
                      <Key className="h-3 w-3 text-[#A0A0A0]" />
                      <span className="text-xs text-[#A0A0A0]">Secret:</span>
                      <code className="text-xs font-mono text-gold flex-1 truncate">
                        {revealSecret[w.id] ? w.secret : '•'.repeat(20)}
                      </code>
                      <button onClick={() => setRevealSecret((r) => ({ ...r, [w.id]: !r[w.id] }))} className="text-[#A0A0A0] hover:text-[#F5F5F5]">
                        {revealSecret[w.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      </button>
                      <button onClick={() => copy(w.secret)} className="text-[#A0A0A0] hover:text-gold">
                        <Copy className="h-3 w-3" />
                      </button>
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
                <label className="block text-xs text-[#A0A0A0] mb-1">Nome (identificação)</label>
                <input
                  type="text"
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  placeholder="Ex: Integração Mercado Livre"
                  className="w-full bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2 text-sm mb-4 focus:border-gold focus:outline-none"
                />
                <label className="block text-xs text-[#A0A0A0] mb-2">Escopos</label>
                <div className="flex flex-wrap gap-2 mb-4">
                  {SCOPE_OPTIONS.map((sc) => {
                    const active = keyScopes.has(sc);
                    return (
                      <button
                        key={sc}
                        onClick={() => {
                          const n = new Set(keyScopes);
                          if (active) n.delete(sc); else n.add(sc);
                          setKeyScopes(n);
                        }}
                        className={`px-2 py-1 rounded-md text-xs font-mono border transition-all ${active ? 'bg-gold text-[#0A0A0A] border-gold' : 'bg-[#1A1A1A] text-[#A0A0A0] border-[#2E2E2E]'}`}
                      >
                        {sc}
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-end gap-2">
                  <button onClick={() => setShowKeyForm(false)} className="px-3 py-1.5 text-sm text-[#A0A0A0] hover:text-[#F5F5F5]">Cancelar</button>
                  <button onClick={addKey} className="px-4 py-2 bg-gold text-[#0A0A0A] rounded-lg text-sm font-semibold">Gerar chave</button>
                </div>
              </div>
            )}

            {keys.length === 0 ? (
              <div className="card-admin p-12 text-center">
                <Key className="h-10 w-10 mx-auto mb-3 text-[#A0A0A0]" />
                <p className="text-[#A0A0A0] text-sm">Nenhuma chave criada</p>
              </div>
            ) : (
              <div className="space-y-3">
                {keys.map((k) => (
                  <div key={k.id} className="card-admin p-4">
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold">{k.name}</p>
                        <p className="text-xs text-[#A0A0A0] mt-1">
                          Criada {new Date(k.created_at).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                      <button onClick={() => revokeKey(k.id)} className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold bg-red-500/10 text-red-400 hover:bg-red-500/20">
                        <Trash2 className="h-3 w-3" /> Revogar
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1 mb-3">
                      {k.scopes.map((sc) => (
                        <span key={sc} className="px-2 py-0.5 rounded-md text-xs font-mono bg-[#1A1A1A] border border-[#2E2E2E] text-[#A0A0A0]">{sc}</span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg px-3 py-2">
                      <code className="text-xs font-mono text-gold flex-1 truncate">
                        {revealKey[k.id] ? k.secret : `${k.prefix}${'•'.repeat(20)}`}
                      </code>
                      <button onClick={() => setRevealKey((r) => ({ ...r, [k.id]: !r[k.id] }))} className="text-[#A0A0A0] hover:text-[#F5F5F5]">
                        {revealKey[k.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      </button>
                      <button onClick={() => copy(k.secret)} className="text-[#A0A0A0] hover:text-gold">
                        <Copy className="h-3 w-3" />
                      </button>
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
