'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, MessageCircle, RotateCcw, Save, Check, X, Eye } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { Badge } from '@/components/ui/Badge';

interface MessageTemplate {
  id: string;
  key: string;
  name: string;
  body: string;
  default_body: string;
  allowed_variables: string[];
  is_custom: boolean;
}

const SAMPLE_VARIABLES = {
  customer_name: 'Maria Silva',
  order_number: 'AS123',
  payment_link: 'https://loja.exemplo/pedido/AS123',
  pix_code: '000201PIX',
  product_name: 'iPhone 11 128GB',
  store_name: 'FastShopping Store',
};

const TEMPLATE_HIGHLIGHTS: Record<string, string> = {
  '{{customer_name}}': 'text-blue-700 bg-blue-50',
  '{{order_number}}': 'text-purple-700 bg-purple-50',
  '{{payment_link}}': 'text-green-700 bg-green-50',
  '{{pix_code}}': 'text-green-700 bg-green-50',
  '{{product_name}}': 'text-[var(--warning)] bg-[var(--warning-tint)]',
  '{{store_name}}': 'text-ink-950 bg-ink-100',
};

function renderWithHighlight(body: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /\{\{(\w+)\}\}/g;
  let lastIdx = 0;
  let match;
  while ((match = regex.exec(body)) !== null) {
    if (match.index > lastIdx) parts.push(body.slice(lastIdx, match.index));
    const cls = TEMPLATE_HIGHLIGHTS[match[0]] || 'text-green-700 bg-green-50';
    parts.push(
      <span key={match.index} className={`px-0.5 rounded font-semibold ${cls}`}>{match[0]}</span>
    );
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < body.length) parts.push(body.slice(lastIdx));
  return parts;
}

function renderPreview(body: string): string {
  let out = body;
  for (const [k, v] of Object.entries(SAMPLE_VARIABLES)) out = out.replaceAll(`{{${k}}}`, v);
  return out;
}

/** WhatsApp mockup component */
function WhatsAppMockup({ message, sampleName }: { message: string; sampleName?: string }) {
  return (
    <div className="mx-auto w-full max-w-[320px] rounded-3xl border-4 border-ink-800 bg-[#0D1418] overflow-hidden shadow-xl">
      {/* Header bar */}
      <div className="bg-[#075E54] px-4 py-3 flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-green-500 flex items-center justify-center text-white font-bold text-sm">
          {sampleName?.charAt(0) || 'L'}
        </div>
        <div className="flex-1">
          <p className="text-white text-sm font-medium">FastShopping</p>
          <p className="text-green-300 text-[10px]">online</p>
        </div>
      </div>
      {/* Chat area */}
      <div className="p-4 min-h-[280px]" style={{ backgroundImage: 'linear-gradient(rgba(0,0,0,0.02) 1px, transparent 1px)', backgroundSize: '100% 20px', backgroundColor: '#E5DDD5' }}>
        <div className="bg-[#DCF8C6] rounded-lg rounded-tr-sm px-3 py-2 max-w-[85%] ml-auto shadow-sm">
          <p className="text-[13px] text-ink-950 whitespace-pre-wrap leading-relaxed">{message}</p>
          <p className="text-[9px] text-ink-400 text-right mt-1">
            {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
      </div>
      {/* Input bar */}
      <div className="bg-[#075E54]/10 px-3 py-2 flex items-center gap-2">
        <div className="flex-1 h-8 rounded-full bg-white/20" />
        <div className="w-8 h-8 rounded-full bg-green-500" />
      </div>
    </div>
  );
}

export default function MessageTemplatesPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const [activeKey, setActiveKey] = useState('');
  const [draft, setDraft] = useState('');
  const [preview, setPreview] = useState('');
  const [showDiff, setShowDiff] = useState(false);

  const templatesQuery = useQuery<{ data: MessageTemplate[] }>({
    queryKey: ['admin', 'message-templates'],
    queryFn: () => api.get('/admin/message-templates'),
  });

  const templates = templatesQuery.data?.data || [];
  const active = useMemo(
    () => templates.find((t) => t.key === activeKey) || templates[0],
    [activeKey, templates]
  );

  useEffect(() => {
    if (!activeKey && templates[0]) setActiveKey(templates[0].key);
  }, [activeKey, templates]);

  useEffect(() => {
    if (active) setDraft(active.body);
  }, [active]);

  const renderPreviewMutation = useMutation({
    mutationFn: (key: string) =>
      api.post<{ data: { message: string } }>(`/admin/message-templates/${key}/render`, { variables: SAMPLE_VARIABLES }),
    onSuccess: (response) => setPreview(response.data.message),
    onError: (error: Error) => toast.error(error.message),
  });

  useEffect(() => {
    if (active?.key) renderPreviewMutation.mutate(active.key);
  }, [active?.key]);

  const saveTemplate = useMutation({
    mutationFn: () => api.patch(`/admin/message-templates/${active?.key}`, { body: draft }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'message-templates'] });
      toast.success('Template salvo.');
      if (active?.key) renderPreviewMutation.mutate(active.key);
      setShowDiff(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const restoreTemplate = useMutation({
    mutationFn: () => api.post(`/admin/message-templates/${active?.key}/restore`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'message-templates'] });
      toast.success('Template restaurado para o padrao.');
      setShowDiff(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  async function copyPreview() {
    await navigator.clipboard.writeText(preview || renderPreview(draft));
    toast.success('Mensagem copiada.');
  }

  function waMe(message: string) {
    return `https://wa.me/5511999999999?text=${encodeURIComponent(message)}`;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Mensagens comerciais</h1>
        <p className="text-sm text-ink-500">Edite modelos prontos para WhatsApp sem deixar variaveis quebradas.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Template list */}
        <aside className="card-admin p-3">
          <p className="text-[10px] uppercase tracking-wider text-ink-500 px-2 mb-2 font-semibold">Templates</p>
          {templatesQuery.isLoading && <p className="p-3 text-sm text-ink-500">Carregando...</p>}
          {templates.map((template) => (
            <button
              key={template.key}
              type="button"
              onClick={() => {
                setActiveKey(template.key);
                setShowDiff(false);
              }}
              className={`mb-1 block w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                active?.key === template.key ? 'bg-green-50 text-green-700' : 'hover:bg-white'
              }`}
            >
              <span className="block font-medium">{template.name}</span>
              <span className="text-xs text-ink-500">{template.is_custom ? 'Customizado' : 'Padrao'}</span>
            </button>
          ))}
        </aside>

        {/* Editor area */}
        {active && (
          <section className="card-admin p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{active.name}</h2>
                <p className="text-xs text-ink-500 mt-0.5">
                  Variaveis: {active.allowed_variables.map((name) => (
                    <code key={name} className="px-1 py-0.5 rounded bg-ink-50 text-green-700 text-[10px] font-mono mr-1">{'{{' + name + '}}'}</code>
                  ))}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowDiff(true)}
                  disabled={draft === active.body}
                  className="rounded-lg border border-ink-200 px-3 py-2 text-sm hover:border-accent/50 disabled:opacity-50"
                >
                  <Eye className="mr-1 inline h-4 w-4" /> Ver diffs
                </button>
                <button
                  type="button"
                  onClick={() => restoreTemplate.mutate()}
                  className="rounded-lg border border-ink-200 px-3 py-2 text-sm hover:border-accent/50"
                >
                  <RotateCcw className="mr-1 inline h-4 w-4" /> Restaurar
                </button>
                <button
                  type="button"
                  onClick={() => saveTemplate.mutate()}
                  className="bg-accent text-ink-950 rounded-lg px-3 py-2 text-sm font-semibold hover:shadow-md disabled:opacity-50"
                  disabled={saveTemplate.isPending}
                >
                  <Save className="mr-1 inline h-4 w-4" /> Salvar
                </button>
              </div>
            </div>

            {/* Restore diff modal */}
            {showDiff && (
              <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50 p-4">
                <div className="bg-white border border-ink-200 rounded-xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto shadow-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold">Alteracoes antes de restaurar</h3>
                    <Badge variant="warning">{active.is_custom ? 'Customizado' : 'Padrao'}</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/10 text-[var(--danger)]">ATUAL</span>
                      </div>
                      <pre className="whitespace-pre-wrap text-xs font-mono bg-red-500/[0.04] rounded-lg p-3 border border-red-200">{draft}</pre>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-500/10 text-green-700">PADRAO</span>
                      </div>
                      <pre className="whitespace-pre-wrap text-xs font-mono bg-green-500/[0.04] rounded-lg p-3 border border-green-200">{active.default_body}</pre>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 mt-4">
                    <button onClick={() => setShowDiff(false)} className="px-4 py-2 text-sm text-ink-500">Cancelar</button>
                    <button
                      onClick={() => restoreTemplate.mutate()}
                      className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold"
                    >
                      Restaurar para o padrao
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Split view: editor left, WhatsApp mockup right */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Editor */}
              <div>
                <label className="label-field">Editor</label>
                <textarea
                  className="input-admin min-h-[300px] w-full font-mono text-xs leading-relaxed"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={() => active?.key && renderPreviewMutation.mutate(active.key)}
                />
                {/* Syntax highlight view */}
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs text-ink-500 hover:text-ink-950">Visualizacao com highlight</summary>
                  <div className="mt-2 p-3 rounded-lg border border-ink-200 bg-white text-xs font-mono min-h-[100px] whitespace-pre-wrap">
                    {renderWithHighlight(draft)}
                  </div>
                </details>
              </div>

              {/* WhatsApp mockup preview */}
              <div>
                <label className="label-field">Preview WhatsApp</label>
                <WhatsAppMockup
                  message={preview || renderPreview(draft) || 'Digite uma mensagem no editor...'}
                  sampleName="FastShopping"
                />
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={copyPreview}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-ink-200 text-xs font-semibold hover:border-accent/50">
                    <Copy className="h-3.5 w-3.5" /> Copiar mensagem
                  </button>
                  <a href={waMe(preview || renderPreview(draft))} target="_blank" rel="noopener noreferrer"
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-accent text-ink-950 text-xs font-semibold hover:shadow-md">
                    <MessageCircle className="h-3.5 w-3.5" /> Abrir WhatsApp
                  </a>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
