'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Loader2, RotateCcw, Save, Smartphone, Sparkles } from 'lucide-react';
import {
  api,
  getStoreSettings,
  updateStoreSettings,
  type PaymentMethod,
  type StoreSettingsPayload,
  type StorefrontTemplate,
} from '@/lib/api';
import { createStoreSettingsFromPreset, STOREFRONT_PRESETS } from '@/lib/storefront-presets';
import { CustomDesignRequest } from '@/components/CustomDesignRequest';

interface CurrentStoreResponse {
  data: {
    id: string;
    name: string;
    slug: string;
    domain: string;
    currency: string;
    timezone: string;
    is_active: boolean;
    settings: Record<string, unknown>;
  };
}

const FONT_OPTIONS = [
  'Space Grotesk',
  'IBM Plex Sans',
  'IBM Plex Mono',
  'Anton',
  'DM Serif Display',
  'DM Sans',
  'DM Mono',
  'Geist',
  'Instrument Serif',
  'JetBrains Mono',
];

const PAYMENT_OPTIONS: PaymentMethod[] = ['pix', 'card', 'boleto'];

// Full editable color palette (all string hex tokens in ThemeTokens).
const colorTokens = [
  { key: 'paper', label: 'Fundo' },
  { key: 'paper_2', label: 'Fundo 2' },
  { key: 'card', label: 'Card' },
  { key: 'ink', label: 'Texto' },
  { key: 'ink_2', label: 'Texto 2' },
  { key: 'mute', label: 'Texto suave' },
  { key: 'accent', label: 'Acento' },
  { key: 'accent_soft', label: 'Acento suave' },
  { key: 'accent_ink', label: 'Texto s/ acento' },
  { key: 'alert', label: 'Alerta' },
] as const;

type EditableToken = (typeof colorTokens)[number]['key'];

function parseCategories(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizePaymentPriority(value: string): PaymentMethod[] {
  const items = value
    .split(',')
    .map((item) => item.trim())
    .filter((item): item is PaymentMethod => PAYMENT_OPTIONS.includes(item as PaymentMethod));
  return Array.from(new Set(items.length ? items : PAYMENT_OPTIONS));
}

export default function AparenciaPage() {
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState<StoreSettingsPayload>(() => createStoreSettingsFromPreset('hangar'));
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [previewKey, setPreviewKey] = useState(0);

  const currentStoreQuery = useQuery<CurrentStoreResponse>({
    queryKey: ['current-store-settings'],
    queryFn: () => api.get('/admin/settings'),
  });

  const storeId = currentStoreQuery.data?.data.id;
  const storeSlug = currentStoreQuery.data?.data.slug;

  const appearanceQuery = useQuery({
    queryKey: ['store-appearance-settings', storeId],
    queryFn: () => getStoreSettings(storeId as string),
    enabled: Boolean(storeId),
  });

  useEffect(() => {
    const loaded = appearanceQuery.data?.data.settings;
    if (loaded) {
      setSettings(loaded);
    }
  }, [appearanceQuery.data]);

  const selectedPreset = useMemo(
    () => STOREFRONT_PRESETS.find((preset) => preset.template === settings.theme.template),
    [settings.theme.template],
  );

  const saveMutation = useMutation({
    mutationFn: () => updateStoreSettings(storeId as string, settings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store-appearance-settings', storeId] });
      setPreviewKey((k) => k + 1); // reload preview iframe with saved theme
      setToast({ type: 'success', message: 'Aparência salva com sucesso.' });
    },
    onError: (error: Error) => setToast({ type: 'error', message: error.message }),
  });

  function selectTemplate(template: StorefrontTemplate) {
    const next = createStoreSettingsFromPreset(template);
    setSettings((current) => ({
      ...next,
      theme: {
        ...next.theme,
        wordmark: current.theme.wordmark || next.theme.wordmark,
      },
      merch: {
        ...next.merch,
        whatsapp: current.merch.whatsapp,
      },
    }));
  }

  function updateToken(key: EditableToken, value: string) {
    setSettings((current) => ({
      ...current,
      theme: {
        ...current.theme,
        tokens: { ...current.theme.tokens, [key]: value },
      },
    }));
  }

  function updateNumberToken(key: 'radius' | 'paper_chroma', value: number) {
    setSettings((current) => ({
      ...current,
      theme: {
        ...current.theme,
        tokens: { ...current.theme.tokens, [key]: value },
      },
    }));
  }

  function resetToTemplate() {
    selectTemplate(settings.theme.template as StorefrontTemplate);
    setToast({ type: 'success', message: 'Tokens restaurados para o padrão do template.' });
  }

  if (currentStoreQuery.isLoading || appearanceQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded bg-gray-200" />
        <div className="h-80 animate-pulse rounded-xl bg-gray-100" />
      </div>
    );
  }

  const storefrontUrl = process.env.NEXT_PUBLIC_STOREFRONT_URL || 'http://localhost:3000';
  const previewUrl = `${storefrontUrl}?store=${storeSlug ?? ''}&preview=1`;
  const inputClass = 'input-admin w-full';
  const labelClass = 'block text-sm text-premium-muted mb-1';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-gold">Storefront</p>
          <h1 className="text-2xl font-bold">Aparência</h1>
          <p className="text-sm text-premium-muted">
            Escolha um template raiz e ajuste tokens, merchandising e preview por tenant.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={resetToTemplate}
            disabled={!storeId || saveMutation.isPending}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-semibold transition-all hover:border-gold/60 disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" />
            Resetar template
          </button>
          <button
            onClick={() => saveMutation.mutate()}
            disabled={!storeId || saveMutation.isPending}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-surface-black transition-all hover:shadow-gold disabled:opacity-50"
          >
            {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`rounded-md border p-3 text-sm ${
            toast.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {toast.message}
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        {STOREFRONT_PRESETS.map((preset) => {
          const active = settings.theme.template === preset.template;
          return (
            <button
              key={preset.template}
              type="button"
              onClick={() => selectTemplate(preset.template)}
              className={`rounded-2xl border p-4 text-left transition-all ${
                active ? 'border-gold bg-gold/10 shadow-gold' : 'border-border bg-surface hover:border-gold/60'
              }`}
            >
              <div className="mb-4 flex gap-2">
                {(['paper', 'ink', 'accent'] as const).map((key) => (
                  <span
                    key={key}
                    className="h-7 w-7 rounded-full border border-white/20"
                    style={{ backgroundColor: preset.theme.tokens[key] }}
                  />
                ))}
              </div>
              <p className="text-sm font-semibold">{preset.label}</p>
              <p className="text-xs text-gold">{preset.vertical}</p>
              <p className="mt-2 text-xs text-premium-muted">{preset.description}</p>
            </button>
          );
        })}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-6">
          <section className="card-admin p-6">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-gold" /> Tokens e tipografia
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {colorTokens.map(({ key, label }) => (
                <div key={key}>
                  <label className={labelClass}>{label}</label>
                  <div className="flex gap-2">
                    <input
                      aria-label={label}
                      type="color"
                      className="h-10 w-12 rounded border border-border bg-surface"
                      value={settings.theme.tokens[key]}
                      onChange={(event) => updateToken(key, event.target.value)}
                    />
                    <input
                      className={inputClass}
                      value={settings.theme.tokens[key]}
                      onChange={(event) => updateToken(key, event.target.value)}
                    />
                  </div>
                </div>
              ))}
              <div>
                <label className={labelClass}>Fonte display</label>
                <select
                  className={inputClass}
                  value={settings.theme.fonts.display}
                  onChange={(event) =>
                    setSettings((current) => ({
                      ...current,
                      theme: {
                        ...current.theme,
                        fonts: { ...current.theme.fonts, display: event.target.value },
                      },
                    }))
                  }
                >
                  {FONT_OPTIONS.map((font) => (
                    <option key={font} value={font}>{font}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Fonte body</label>
                <select
                  className={inputClass}
                  value={settings.theme.fonts.body}
                  onChange={(event) =>
                    setSettings((current) => ({
                      ...current,
                      theme: {
                        ...current.theme,
                        fonts: { ...current.theme.fonts, body: event.target.value },
                      },
                    }))
                  }
                >
                  {FONT_OPTIONS.map((font) => (
                    <option key={font} value={font}>{font}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Wordmark</label>
                <textarea
                  className={inputClass}
                  rows={2}
                  value={settings.theme.wordmark}
                  onChange={(event) =>
                    setSettings((current) => ({
                      ...current,
                      theme: { ...current.theme, wordmark: event.target.value },
                    }))
                  }
                />
              </div>
            </div>
          </section>

          <section className="card-admin p-6">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-gold" /> Layout e textura
            </h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <label className={labelClass}>
                  Border radius: <span className="text-gold">{settings.theme.tokens.radius}px</span>
                </label>
                <input
                  aria-label="Border radius"
                  type="range"
                  min={0}
                  max={28}
                  step={1}
                  value={settings.theme.tokens.radius}
                  onChange={(event) => updateNumberToken('radius', Number(event.target.value))}
                  className="w-full accent-gold"
                />
              </div>
              <div>
                <label className={labelClass}>
                  Intensidade da textura: <span className="text-gold">{settings.theme.tokens.paper_chroma.toFixed(2)}</span>
                </label>
                <input
                  aria-label="Intensidade da textura"
                  type="range"
                  min={0}
                  max={0.12}
                  step={0.01}
                  value={settings.theme.tokens.paper_chroma}
                  onChange={(event) => updateNumberToken('paper_chroma', Number(event.target.value))}
                  className="w-full accent-gold"
                />
              </div>
            </div>
          </section>

          <section className="card-admin p-6">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <Smartphone className="h-4 w-4 text-gold" /> Merchandising
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>Categorias em destaque</label>
                <input
                  className={inputClass}
                  value={settings.merch.featured_categories.join(', ')}
                  onChange={(event) =>
                    setSettings((current) => ({
                      ...current,
                      merch: { ...current.merch, featured_categories: parseCategories(event.target.value) },
                    }))
                  }
                  placeholder="celulares, ofertas"
                />
              </div>
              <div>
                <label className={labelClass}>Proof module</label>
                <select
                  className={inputClass}
                  value={settings.merch.proof_module}
                  onChange={(event) =>
                    setSettings((current) => ({
                      ...current,
                      merch: { ...current.merch, proof_module: event.target.value as StoreSettingsPayload['merch']['proof_module'] },
                    }))
                  }
                >
                  <option value="battery">battery</option>
                  <option value="material">material</option>
                  <option value="ingredient">ingredient</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Urgency rule</label>
                <select
                  className={inputClass}
                  value={settings.merch.urgency_rule}
                  onChange={(event) =>
                    setSettings((current) => ({
                      ...current,
                      merch: { ...current.merch, urgency_rule: event.target.value as StoreSettingsPayload['merch']['urgency_rule'] },
                    }))
                  }
                >
                  <option value="stock">stock</option>
                  <option value="pickup">pickup</option>
                  <option value="edition">edition</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Payment priority</label>
                <input
                  className={inputClass}
                  value={settings.merch.payment_priority.join(', ')}
                  onChange={(event) =>
                    setSettings((current) => ({
                      ...current,
                      merch: { ...current.merch, payment_priority: normalizePaymentPriority(event.target.value) },
                    }))
                  }
                />
                <p className="mt-1 text-[10px] text-premium-muted">Use: pix, card, boleto.</p>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border p-4">
                <div>
                  <p className="text-sm font-medium">WhatsApp ativo</p>
                  <p className="text-xs text-premium-muted">Exibe CTA de conversa na storefront.</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.merch.whatsapp.enabled}
                  onChange={(event) =>
                    setSettings((current) => ({
                      ...current,
                      merch: {
                        ...current.merch,
                        whatsapp: { ...current.merch.whatsapp, enabled: event.target.checked },
                      },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelClass}>Número WhatsApp</label>
                <input
                  className={inputClass}
                  value={settings.merch.whatsapp.number}
                  onChange={(event) =>
                    setSettings((current) => ({
                      ...current,
                      merch: {
                        ...current.merch,
                        whatsapp: { ...current.merch.whatsapp, number: event.target.value },
                      },
                    }))
                  }
                  placeholder="+5511999999999"
                />
              </div>
            </div>
          </section>

          <CustomDesignRequest />
        </div>

        <aside className="card-admin overflow-hidden">
          <div className="flex items-center justify-between border-b border-border p-4">
            <div>
              <p className="text-sm font-semibold">Preview</p>
              <p className="text-xs text-premium-muted">{selectedPreset?.label ?? 'Template'} · {storeSlug}</p>
            </div>
            <Eye className="h-4 w-4 text-gold" />
          </div>
          <iframe
            key={previewKey}
            title="Preview da storefront"
            src={previewUrl}
            className="h-[720px] w-full bg-white"
          />
        </aside>
      </div>
    </div>
  );
}
