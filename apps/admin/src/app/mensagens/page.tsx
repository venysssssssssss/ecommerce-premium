'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, MessageCircle, RotateCcw, Save } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';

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
  store_name: 'Thuram Cell Store',
};

function waMe(message: string) {
  return `https://wa.me/5511999999999?text=${encodeURIComponent(message)}`;
}

export default function MessageTemplatesPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const [activeKey, setActiveKey] = useState('');
  const [draft, setDraft] = useState('');
  const [preview, setPreview] = useState('');

  const templatesQuery = useQuery<{ data: MessageTemplate[] }>({
    queryKey: ['admin', 'message-templates'],
    queryFn: () => api.get('/admin/message-templates'),
  });

  const templates = templatesQuery.data?.data || [];
  const active = useMemo(
    () => templates.find((template) => template.key === activeKey) || templates[0],
    [activeKey, templates]
  );

  useEffect(() => {
    if (!activeKey && templates[0]) setActiveKey(templates[0].key);
  }, [activeKey, templates]);

  useEffect(() => {
    if (active) setDraft(active.body);
  }, [active]);

  const renderPreview = useMutation({
    mutationFn: (key: string) =>
      api.post<{ data: { message: string } }>(`/admin/message-templates/${key}/render`, {
        variables: SAMPLE_VARIABLES,
      }),
    onSuccess: (response) => setPreview(response.data.message),
    onError: (error: Error) => toast.error(error.message),
  });

  useEffect(() => {
    if (active?.key) renderPreview.mutate(active.key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.key]);

  const saveTemplate = useMutation({
    mutationFn: () => api.patch(`/admin/message-templates/${active?.key}`, { body: draft }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'message-templates'] });
      toast.success('Template salvo.');
      if (active?.key) renderPreview.mutate(active.key);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const restoreTemplate = useMutation({
    mutationFn: () => api.post(`/admin/message-templates/${active?.key}/restore`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'message-templates'] });
      toast.success('Template restaurado.');
    },
    onError: (error: Error) => toast.error(error.message),
  });

  async function copyPreview() {
    await navigator.clipboard.writeText(preview);
    toast.success('Mensagem copiada.');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Mensagens comerciais</h1>
        <p className="text-sm text-premium-muted">Edite modelos prontos para WhatsApp sem deixar variáveis quebradas.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="card-admin p-3">
          {templatesQuery.isLoading && <p className="p-3 text-sm text-premium-muted">Carregando...</p>}
          {templates.map((template) => (
            <button
              key={template.key}
              type="button"
              onClick={() => setActiveKey(template.key)}
              className={`mb-1 block w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                active?.key === template.key ? 'bg-gold/10 text-gold' : 'hover:bg-surface'
              }`}
            >
              <span className="block font-medium">{template.name}</span>
              <span className="text-xs text-premium-muted">{template.is_custom ? 'Customizado' : 'Padrão'}</span>
            </button>
          ))}
        </aside>

        {active && (
          <section className="card-admin p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{active.name}</h2>
                <p className="text-xs text-premium-muted">Variáveis permitidas: {active.allowed_variables.map((name) => `{{${name}}}`).join(', ')}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => restoreTemplate.mutate()} className="rounded-lg border border-border px-3 py-2 text-sm hover:border-gold/50">
                  <RotateCcw className="mr-1 inline h-4 w-4" /> Restaurar
                </button>
                <button type="button" onClick={() => saveTemplate.mutate()} className="btn-gold px-3 py-2 text-sm" disabled={saveTemplate.isPending}>
                  <Save className="mr-1 inline h-4 w-4" /> Salvar
                </button>
              </div>
            </div>

            <textarea
              className="input-admin min-h-52 w-full font-mono text-sm"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={() => active?.key && renderPreview.mutate(active.key)}
            />

            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-border bg-surface p-4">
                <h3 className="mb-2 text-sm font-semibold">Preview com dados exemplo</h3>
                <p className="whitespace-pre-wrap text-sm text-premium-muted">{preview || 'Clique fora do editor para atualizar.'}</p>
              </div>
              <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
                <button type="button" onClick={copyPreview} className="flex w-full items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm hover:border-gold/50">
                  <Copy className="h-4 w-4" /> Copiar preview
                </button>
                <a href={waMe(preview)} target="_blank" rel="noopener noreferrer" className="btn-gold flex w-full items-center justify-center gap-2 px-4 py-2">
                  <MessageCircle className="h-4 w-4" /> Abrir WhatsApp
                </a>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
