'use client';

import { useEffect, useMemo, useState, useRef } from 'react';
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

function getLuminance(hex: string): number {
  const cleanHex = hex.replace('#', '');
  const fullHex = cleanHex.length === 3
    ? cleanHex.split('').map(char => char + char).join('')
    : cleanHex;

  const rgb = fullHex.match(/.{2}/g)!.map((h) => {
    const v = parseInt(h, 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function getContrastRatio(c1: string, c2: string): number {
  try {
    const l1 = getLuminance(c1);
    const l2 = getLuminance(c2);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  } catch (e) {
    return 1;
  }
}

export default function AparenciaPage() {
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState<StoreSettingsPayload>(() => createStoreSettingsFromPreset('hangar'));
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (iframeRef.current?.contentWindow) {
        iframeRef.current.contentWindow.postMessage(
          {
            type: 'theme-preview',
            tokens: settings.theme.tokens,
            fonts: settings.theme.fonts,
          },
          '*'
        );
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [settings.theme.tokens, settings.theme.fonts]);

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

  const [customPresets, setCustomPresets] = useState<any[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('fs_custom_presets');
      return saved ? JSON.parse(saved) : [];
    }
    return [];
  });

  const allPresets = useMemo(() => [...STOREFRONT_PRESETS, ...customPresets], [customPresets]);

  const selectedPreset = useMemo(() => {
    return allPresets.find(
      (preset) =>
        preset.template === settings.theme.template &&
        (preset.template !== 'custom' || preset.theme.tokens.paper === settings.theme.tokens.paper)
    ) ?? allPresets[0];
  }, [allPresets, settings.theme.template, settings.theme.tokens.paper]);

  const saveCustomPreset = (name: string) => {
    const nextPreset = {
      template: 'custom',
      label: name,
      vertical: 'Personalizado',
      description: 'Preset customizado salvo pelo usuário.',
      theme: { ...settings.theme, template: 'custom' },
      merch: settings.merch,
    };
    const updated = [...customPresets, nextPreset];
    setCustomPresets(updated);
    localStorage.setItem('fs_custom_presets', JSON.stringify(updated));
    setToast({ type: 'success', message: `Preset "${name}" clonado com sucesso.` });
  };

  function exportPreset() {
    const data = {
      tokens: settings.theme.tokens,
      fonts: settings.theme.fonts,
      wordmark: settings.theme.wordmark,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `theme-${settings.theme.template}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setToast({ type: 'success', message: 'Preset exportado com sucesso.' });
  }

  async function importPreset(file: File) {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (data.tokens && data.fonts) {
        setSettings((current) => ({
          ...current,
          theme: {
            ...current.theme,
            tokens: { ...current.theme.tokens, ...data.tokens },
            fonts: { ...current.theme.fonts, ...data.fonts },
            wordmark: data.wordmark || current.theme.wordmark,
          },
        }));
        setToast({ type: 'success', message: 'Preset importado com sucesso.' });
      } else {
        setToast({ type: 'error', message: 'JSON inválido: tokens ou fonts faltando.' });
      }
    } catch (e: any) {
      setToast({ type: 'error', message: 'Erro ao ler arquivo: ' + e.message });
    }
  }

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

  async function handleAssetUpload(file: File, field: 'logoUrl' | 'faviconUrl') {
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.upload<{ url: string }>('/admin/media/upload', formData);
      const url = res.url;
      setSettings((current) => ({
        ...current,
        theme: { ...current.theme, [field]: url },
      }));
      setToast({ type: 'success', message: `${field === 'logoUrl' ? 'Logo' : 'Favicon'} enviado com sucesso.` });
    } catch (error: any) {
      setToast({ type: 'error', message: error.message || 'Erro ao enviar arquivo.' });
    }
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
        {allPresets.map((preset) => {
          const active = selectedPreset?.label === preset.label;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setSettings({
                  theme: { ...preset.theme },
                  merch: { ...preset.merch },
                });
              }}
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

      <section className="card-admin p-4 flex flex-wrap gap-4 items-center justify-between">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold">Presets customizados</p>
          <span className="text-xs text-premium-muted">Salve, exporte ou importe as configurações atuais.</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              const name = prompt('Nome do preset:');
              if (name) saveCustomPreset(name);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold hover:border-gold/60"
          >
            Clonar tema atual
          </button>
          <button
            type="button"
            onClick={exportPreset}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold hover:border-gold/60"
          >
            Exportar JSON
          </button>
          <label className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold hover:border-gold/60 cursor-pointer">
            Importar JSON
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) importPreset(file);
              }}
              className="hidden"
            />
          </label>
        </div>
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

            <div className="mt-6 border-t border-border pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-premium-muted mb-3">
                Verificador de Contraste WCAG AA
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(() => {
                  const paper = settings.theme.tokens.paper;
                  const accent = settings.theme.tokens.accent;
                  const accentInk = settings.theme.tokens.accent_ink;
                  const ink = settings.theme.tokens.ink;

                  const ratioAccentPaper = getContrastRatio(accent, paper);
                  const ratioAccentInk = getContrastRatio(accent, accentInk);
                  const ratioInkPaper = getContrastRatio(ink, paper);

                  const renderBadge = (ratio: number) => {
                    const pass = ratio >= 4.5;
                    return (
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${pass ? 'bg-green-950/40 text-green-400 border border-green-800/60' : 'bg-red-950/40 text-red-400 border border-red-800/60'}`}>
                        {pass ? 'AA ✓' : 'Fail ✗'} ({ratio.toFixed(2)}:1)
                      </span>
                    );
                  };

                  return (
                    <>
                      <div className="flex items-center justify-between p-3 rounded-lg bg-[#242424] border border-border">
                        <span className="text-xs text-premium-muted">Acento vs Fundo</span>
                        {renderBadge(ratioAccentPaper)}
                      </div>
                      <div className="flex items-center justify-between p-3 rounded-lg bg-[#242424] border border-border">
                        <span className="text-xs text-premium-muted">Acento vs Texto Acento</span>
                        {renderBadge(ratioAccentInk)}
                      </div>
                      <div className="flex items-center justify-between p-3 rounded-lg bg-[#242424] border border-border">
                        <span className="text-xs text-premium-muted">Texto vs Fundo</span>
                        {renderBadge(ratioInkPaper)}
                      </div>
                    </>
                  );
                })()}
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
              <Sparkles className="h-4 w-4 text-gold" /> Identidade visual
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>Upload do Logo</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleAssetUpload(file, 'logoUrl');
                  }}
                  className="mb-2 text-xs"
                />
                {settings.theme.logoUrl && (
                  <div className="mt-2 border border-border rounded p-2 bg-[#242424] max-w-[200px]">
                    <img src={settings.theme.logoUrl} alt="Logo" className="max-h-[60px] object-contain" />
                  </div>
                )}
              </div>
              <div>
                <label className={labelClass}>Upload do Favicon</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleAssetUpload(file, 'faviconUrl');
                  }}
                  className="mb-2 text-xs"
                />
                {settings.theme.faviconUrl && (
                  <div className="mt-2 border border-border rounded p-2 bg-[#242424] max-w-[60px]">
                    <img src={settings.theme.faviconUrl} alt="Favicon" className="max-h-[30px] object-contain animate-pulse" />
                  </div>
                )}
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
            ref={iframeRef}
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
