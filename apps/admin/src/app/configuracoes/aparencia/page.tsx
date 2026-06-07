'use client';

import { useEffect, useMemo, useState, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Eye, Loader2, RotateCcw, Save, Smartphone, Sparkles,
  Palette, Type, Monitor, Trash2, AlertTriangle
} from 'lucide-react';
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
import { Badge } from '@/components/ui/Badge';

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
  'Inter',
  'Montserrat',
  'Playfair Display',
];

const PAYMENT_OPTIONS: PaymentMethod[] = ['pix', 'card', 'boleto'];

// Template screenshot color previews
function TemplateSwatch({ colors, label }: { colors: string[]; label: string }) {
  return (
    <div className="flex gap-1 items-center">
      <div className="flex -space-x-1">
        {colors.map((c, i) => (
          <div key={i} className="w-5 h-5 rounded-full border-2 border-white shadow-sm" style={{ backgroundColor: c }} />
        ))}
      </div>
      <span className="text-[10px] text-ink-500 ml-1">{label}</span>
    </div>
  );
}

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
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

function normalizePaymentPriority(value: string): PaymentMethod[] {
  const items = value.split(',').map((item) => item.trim()).filter((item): item is PaymentMethod => PAYMENT_OPTIONS.includes(item as PaymentMethod));
  return Array.from(new Set(items.length ? items : PAYMENT_OPTIONS));
}

function getLuminance(hex: string): number {
  const cleanHex = hex.replace('#', '');
  const fullHex = cleanHex.length === 3 ? cleanHex.split('').map(char => char + char).join('') : cleanHex;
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
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  } catch { return 1; }
}

function contrastBadge(ratio: number): { label: string; variant: 'accent' | 'warning' | 'danger'; pass: boolean } {
  if (ratio >= 7) return { label: `AAA ${ratio.toFixed(1)}:1`, variant: 'accent', pass: true };
  if (ratio >= 4.5) return { label: `AA ${ratio.toFixed(1)}:1`, variant: 'accent', pass: true };
  if (ratio >= 3) return { label: `Falha ${ratio.toFixed(1)}:1`, variant: 'warning', pass: false };
  return { label: `Falha ${ratio.toFixed(1)}:1`, variant: 'danger', pass: false };
}

/** Font preview component that loads Google Font lazily */
function FontPreview({ fontFamily, sample }: { fontFamily: string; sample: string }) {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const linkId = `font-preview-${fontFamily.replace(/\s/g, '-')}`;
    if (!document.getElementById(linkId)) {
      const link = document.createElement('link');
      link.id = linkId;
      link.href = `https://fonts.googleapis.com/css2?family=${fontFamily.replace(/\s/g, '+')}:wght@400;700&display=swap`;
      link.rel = 'stylesheet';
      document.head.appendChild(link);
      link.onload = () => setLoaded(true);
    } else {
      setLoaded(true);
    }
  }, [fontFamily]);

  return (
    <div className="border border-ink-200 rounded-lg p-3 bg-white">
      <p className="text-[10px] text-ink-400 mb-1 uppercase tracking-wider">{fontFamily}</p>
      <p style={{ fontFamily: loaded ? `'${fontFamily}', sans-serif` : undefined }} className="text-sm font-medium">
        {sample}
      </p>
    </div>
  );
}

export default function AparenciaPage() {
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState<StoreSettingsPayload>(() => createStoreSettingsFromPreset('hangar'));
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const [showDiff, setShowDiff] = useState(false);
  const [originalSettings, setOriginalSettings] = useState<StoreSettingsPayload | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [fontHover, setFontHover] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (iframeRef.current?.contentWindow) {
        iframeRef.current.contentWindow.postMessage({
          type: 'theme-preview',
          tokens: settings.theme.tokens,
          fonts: settings.theme.fonts,
        }, '*');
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
      if (!originalSettings) setOriginalSettings(JSON.parse(JSON.stringify(loaded)));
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

  const hasChanges = useMemo(() => {
    if (!originalSettings) return false;
    return JSON.stringify(originalSettings.theme.tokens) !== JSON.stringify(settings.theme.tokens) ||
           JSON.stringify(originalSettings.theme.fonts) !== JSON.stringify(settings.theme.fonts) ||
           JSON.stringify(originalSettings.merch) !== JSON.stringify(settings.merch);
  }, [settings, originalSettings]);

  const saveCustomPreset = (name: string) => {
    const nextPreset = {
      template: 'custom',
      label: name,
      vertical: 'Personalizado',
      description: 'Preset customizado salvo pelo usuario.',
      theme: { ...settings.theme, template: 'custom' },
      merch: settings.merch,
    };
    setCustomPresets([...customPresets, nextPreset]);
    localStorage.setItem('fs_custom_presets', JSON.stringify([...customPresets, nextPreset]));
    setToast({ type: 'success', message: `Preset "${name}" clonado com sucesso.` });
  };

  function exportPreset() {
    const data = { tokens: settings.theme.tokens, fonts: settings.theme.fonts, wordmark: settings.theme.wordmark };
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
          theme: { ...current.theme, tokens: { ...current.theme.tokens, ...data.tokens }, fonts: { ...current.theme.fonts, ...data.fonts }, wordmark: data.wordmark || current.theme.wordmark },
        }));
        setToast({ type: 'success', message: 'Preset importado com sucesso.' });
      } else {
        setToast({ type: 'error', message: 'JSON invalido: tokens ou fonts faltando.' });
      }
    } catch (e: any) {
      setToast({ type: 'error', message: 'Erro ao ler arquivo: ' + e.message });
    }
  }

  const saveMutation = useMutation({
    mutationFn: () => updateStoreSettings(storeId as string, settings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['store-appearance-settings', storeId] });
      setPreviewKey((k) => k + 1);
      setOriginalSettings(JSON.parse(JSON.stringify(settings)));
      setShowDiff(false);
      setToast({ type: 'success', message: 'Aparencia salva com sucesso.' });
    },
    onError: (error: Error) => setToast({ type: 'error', message: error.message }),
  });

  function selectTemplate(template: StorefrontTemplate) {
    const next = createStoreSettingsFromPreset(template);
    setSettings((current) => ({
      ...next,
      theme: { ...next.theme, wordmark: current.theme.wordmark || next.theme.wordmark },
      merch: { ...next.merch, whatsapp: current.merch.whatsapp },
    }));
  }

  function updateToken(key: EditableToken, value: string) {
    setSettings((current) => ({ ...current, theme: { ...current.theme, tokens: { ...current.theme.tokens, [key]: value } } }));
  }

  function updateNumberToken(key: 'radius' | 'paper_chroma', value: number) {
    setSettings((current) => ({ ...current, theme: { ...current.theme, tokens: { ...current.theme.tokens, [key]: value } } }));
  }

  function resetToTemplate() {
    selectTemplate(settings.theme.template as StorefrontTemplate);
    setToast({ type: 'success', message: 'Tokens restaurados para o padrao do template.' });
  }

  function discardChanges() {
    if (originalSettings) {
      setSettings(JSON.parse(JSON.stringify(originalSettings)));
      setToast({ type: 'success', message: 'Alteracoes descartadas.' });
      setShowDiff(false);
    }
  }

  async function handleAssetUpload(file: File, field: 'logoUrl' | 'faviconUrl') {
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.upload<{ url: string }>('/admin/media/upload', formData);
      setSettings((current) => ({ ...current, theme: { ...current.theme, [field]: res.url } }));
      setToast({ type: 'success', message: `${field === 'logoUrl' ? 'Logo' : 'Favicon'} enviado.` });
    } catch (error: any) {
      setToast({ type: 'error', message: error.message || 'Erro ao enviar arquivo.' });
    }
  }

  if (currentStoreQuery.isLoading || appearanceQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded bg-ink-100" />
        <div className="h-80 animate-pulse rounded-xl bg-ink-50" />
      </div>
    );
  }

  const storefrontUrl = process.env.NEXT_PUBLIC_STOREFRONT_URL || 'http://localhost:3000';
  const previewUrl = `${storefrontUrl}?store=${storeSlug ?? ''}&preview=1`;
  const inputClass = 'input-admin w-full';
  const labelClass = 'block text-sm text-ink-500 mb-1';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-green-700">Storefront</p>
          <h1 className="text-2xl font-bold">Aparencia</h1>
          <p className="text-sm text-ink-500">
            Escolha um template raiz e ajuste tokens, merchandising e preview por tenant.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Discard button */}
          {hasChanges && (
            <button
              onClick={discardChanges}
              disabled={!storeId || saveMutation.isPending}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--danger)]/30 px-4 py-2 text-sm font-semibold text-[var(--danger)] hover:bg-[var(--danger-tint)] transition-all disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" /> Descartar alteracoes
            </button>
          )}
          <button
            onClick={resetToTemplate}
            disabled={!storeId || saveMutation.isPending}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-ink-200 px-4 py-2 text-sm font-semibold transition-all hover:border-accent/60 disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" /> Resetar template
          </button>
          <button
            onClick={() => setShowDiff(true)}
            disabled={!hasChanges}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-ink-200 px-4 py-2 text-sm font-semibold hover:border-accent/60 disabled:opacity-50 transition-all"
          >
            <Eye className="h-4 w-4" /> Ver diffs
          </button>
          <button
            onClick={() => saveMutation.mutate()}
            disabled={!storeId || saveMutation.isPending || !hasChanges}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-ink-950 transition-all hover:shadow-md disabled:opacity-50"
          >
            {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar
          </button>
        </div>
      </div>

      {toast && (
        <div className={`rounded-md border p-3 text-sm animate-fadeIn ${
          toast.type === 'success' ? 'border-green-200 bg-green-50 text-green-700' : 'border-red-200 bg-red-50 text-red-700'
        }`}>
          {toast.message}
        </div>
      )}

      {/* Visual Diff Modal */}
      {showDiff && originalSettings && (
        <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-ink-200 rounded-xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">Diferencas antes de salvar</h3>
              <div className="flex items-center gap-2">
                <button onClick={discardChanges} className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--danger)]/30 text-[var(--danger)] hover:bg-[var(--danger-tint)]">
                  Descartar
                </button>
                <button onClick={() => saveMutation.mutate()} className="px-4 py-1.5 text-xs font-bold rounded-lg bg-accent text-ink-950 hover:shadow-md">
                  Confirmar e salvar
                </button>
              </div>
            </div>
            <div className="space-y-4">
              {Object.entries(originalSettings.theme.tokens).map(([key, origVal]) => {
                const newVal = (settings.theme.tokens as any)[key];
                const changed = origVal !== newVal;
                if (!changed) return null;
                return (
                  <div key={key} className="p-3 rounded-lg border border-ink-200">
                    <p className="text-[10px] font-semibold uppercase text-ink-500 mb-2">{key}</p>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded border border-ink-200" style={{ backgroundColor: String(origVal) }} />
                        <code className="text-[var(--danger)]">{String(origVal)}</code>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded border border-accent" style={{ backgroundColor: String(newVal) }} />
                        <code className="text-green-700">{String(newVal)}</code>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Template selector cards */}
      <section>
        <p className="eyebrow mb-3">Templates</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {allPresets.map((preset) => {
            const active = selectedPreset?.label === preset.label;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setSettings({ theme: { ...preset.theme }, merch: { ...preset.merch } });
                }}
                className={`rounded-2xl border-2 p-4 text-left transition-all hover:shadow-md ${
                  active ? 'border-accent bg-green-50/70 shadow-md ring-1 ring-accent/30' : 'border-ink-200 bg-white hover:border-accent/60'
                }`}
              >
                {/* Template screenshot mockup */}
                <div className="mb-3 rounded-lg overflow-hidden border border-ink-200/50" style={{ background: preset.theme.tokens.paper }}>
                  <div className="h-20 flex flex-col gap-1 p-2">
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: preset.theme.tokens.accent }} />
                      <div className="h-1.5 rounded w-1/3" style={{ backgroundColor: preset.theme.tokens.ink, opacity: 0.6 }} />
                    </div>
                    <div className="h-1.5 rounded w-2/3" style={{ backgroundColor: preset.theme.tokens.ink, opacity: 0.3 }} />
                    <div className="h-1.5 rounded w-1/2" style={{ backgroundColor: preset.theme.tokens.ink, opacity: 0.2 }} />
                    <div className="mt-1 flex gap-1">
                      <div className="h-8 rounded flex-1" style={{ backgroundColor: preset.theme.tokens.card, border: `1px solid ${preset.theme.tokens.paper_2}` }} />
                      <div className="h-8 rounded flex-1" style={{ backgroundColor: preset.theme.tokens.card, border: `1px solid ${preset.theme.tokens.paper_2}` }} />
                    </div>
                  </div>
                </div>
                <TemplateSwatch colors={[preset.theme.tokens.paper, preset.theme.tokens.accent, preset.theme.tokens.ink]} label="" />
                <p className="mt-2 text-sm font-semibold">{preset.label}</p>
                <p className="text-xs text-green-700">{preset.vertical}</p>
                <p className="mt-1 text-[10px] text-ink-500 leading-tight">{preset.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Presets toolbar */}
      <section className="card-admin p-4 flex flex-wrap gap-4 items-center justify-between">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold">Presets customizados</p>
          <span className="text-xs text-ink-500">Salve, exporte ou importe as configuracoes atuais.</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => { const name = prompt('Nome do preset:'); if (name) saveCustomPreset(name); }}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-2 text-sm font-semibold hover:border-accent/60"
          >
            Clonar tema atual
          </button>
          <button type="button" onClick={exportPreset} className="inline-flex items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-2 text-sm font-semibold hover:border-accent/60">
            Exportar JSON
          </button>
          <label className="inline-flex items-center justify-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-2 text-sm font-semibold hover:border-accent/60 cursor-pointer">
            Importar JSON
            <input type="file" accept=".json" onChange={(e) => { const f = e.target.files?.[0]; if (f) importPreset(f); }} className="hidden" />
          </label>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-6">
          {/* Color Editor with contrast badges */}
          <section className="card-admin p-6">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <Palette className="h-4 w-4 text-green-700" /> Tokens e tipografia
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {colorTokens.map(({ key, label }) => (
                <div key={key}>
                  <label className={labelClass}>{label}</label>
                  <div className="flex gap-2">
                    <input
                      aria-label={label}
                      type="color"
                      className="h-10 w-12 rounded border border-ink-200 bg-white cursor-pointer"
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
                  onMouseEnter={() => setFontHover(settings.theme.fonts.display)}
                  onChange={(event) =>
                    setSettings((current) => ({ ...current, theme: { ...current.theme, fonts: { ...current.theme.fonts, display: event.target.value } } }))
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
                  onMouseEnter={() => setFontHover(settings.theme.fonts.body)}
                  onChange={(event) =>
                    setSettings((current) => ({ ...current, theme: { ...current.theme, fonts: { ...current.theme.fonts, body: event.target.value } } }))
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
                  onChange={(event) => setSettings((current) => ({ ...current, theme: { ...current.theme, wordmark: event.target.value } }))}
                />
              </div>
            </div>

            {/* Font live preview */}
            {fontHover && (
              <div className="mt-4 border-t border-ink-200 pt-4">
                <p className="text-[10px] uppercase tracking-wider text-ink-500 mb-2 font-semibold">Preview da fonte</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FontPreview fontFamily={fontHover} sample="A rapida raposa marrom pula sobre o cao preguicoso." />
                  <FontPreview fontFamily={fontHover} sample="1234567890 !@#$% &*()?+" />
                </div>
              </div>
            )}

            {/* Contrast checker with badges */}
            <div className="mt-6 border-t border-ink-200 pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-500 mb-3">
                Verificador de Contraste WCAG
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(() => {
                  const paper = settings.theme.tokens.paper;
                  const accent = settings.theme.tokens.accent;
                  const accentInk = settings.theme.tokens.accent_ink;
                  const ink = settings.theme.tokens.ink;

                  const pairs = [
                    { label: 'Acento vs Fundo', ratio: getContrastRatio(accent, paper) },
                    { label: 'Acento vs Texto Acento', ratio: getContrastRatio(accent, accentInk) },
                    { label: 'Texto vs Fundo', ratio: getContrastRatio(ink, paper) },
                  ];

                  return pairs.map(({ label, ratio }) => {
                    const badge = contrastBadge(ratio);
                    return (
                      <div key={label} className={`flex items-center justify-between p-3 rounded-lg border ${
                        badge.pass ? 'bg-green-50/30 border-green-200' : 'bg-[var(--warning-tint)]/30 border-[var(--warning)]/20'
                      }`}>
                        <span className="text-xs text-ink-500">{label}</span>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </section>

          {/* Layout & texture */}
          <section className="card-admin p-6">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <Monitor className="h-4 w-4 text-green-700" /> Layout e textura
            </h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <label className={labelClass}>
                  Border radius: <span className="text-green-700 font-semibold">{settings.theme.tokens.radius}px</span>
                </label>
                <input
                  aria-label="Border radius"
                  type="range"
                  min={0} max={28} step={1}
                  value={settings.theme.tokens.radius}
                  onChange={(event) => updateNumberToken('radius', Number(event.target.value))}
                  className="w-full accent-green-500"
                />
              </div>
              <div>
                <label className={labelClass}>
                  Intensidade da textura: <span className="text-green-700 font-semibold">{settings.theme.tokens.paper_chroma.toFixed(2)}</span>
                </label>
                <input
                  aria-label="Intensidade da textura"
                  type="range"
                  min={0} max={0.12} step={0.01}
                  value={settings.theme.tokens.paper_chroma}
                  onChange={(event) => updateNumberToken('paper_chroma', Number(event.target.value))}
                  className="w-full accent-green-500"
                />
              </div>
            </div>
          </section>

          {/* Logo & Favicon */}
          <section className="card-admin p-6">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-green-700" /> Identidade visual
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>Upload do Logo</label>
                <input
                  type="file" accept="image/*"
                  onChange={(e) => { const file = e.target.files?.[0]; if (file) handleAssetUpload(file, 'logoUrl'); }}
                  className="mb-2 text-xs"
                />
                {settings.theme.logoUrl && (
                  <div className="mt-2 border border-ink-200 rounded p-2 bg-ink-50 max-w-[200px]">
                    <img src={settings.theme.logoUrl} alt="Logo" className="max-h-[60px] object-contain" />
                  </div>
                )}
              </div>
              <div>
                <label className={labelClass}>Upload do Favicon</label>
                <input
                  type="file" accept="image/*"
                  onChange={(e) => { const file = e.target.files?.[0]; if (file) handleAssetUpload(file, 'faviconUrl'); }}
                  className="mb-2 text-xs"
                />
                {settings.theme.faviconUrl && (
                  <div className="mt-2 border border-ink-200 rounded p-2 bg-ink-50 w-12 h-12 flex items-center justify-center">
                    <img src={settings.theme.faviconUrl} alt="Favicon" className="max-h-[24px] object-contain" />
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Merchandising */}
          <section className="card-admin p-6">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold">
              <Smartphone className="h-4 w-4 text-green-700" /> Merchandising
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>Categorias em destaque</label>
                <input
                  className={inputClass}
                  value={settings.merch.featured_categories.join(', ')}
                  onChange={(event) => setSettings((current) => ({ ...current, merch: { ...current.merch, featured_categories: parseCategories(event.target.value) } }))}
                  placeholder="celulares, ofertas"
                />
              </div>
              <div>
                <label className={labelClass}>Proof module</label>
                <select className={inputClass} value={settings.merch.proof_module}
                  onChange={(event) => setSettings((current) => ({ ...current, merch: { ...current.merch, proof_module: event.target.value as StoreSettingsPayload['merch']['proof_module'] } }))}>
                  <option value="battery">battery</option>
                  <option value="material">material</option>
                  <option value="ingredient">ingredient</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Urgency rule</label>
                <select className={inputClass} value={settings.merch.urgency_rule}
                  onChange={(event) => setSettings((current) => ({ ...current, merch: { ...current.merch, urgency_rule: event.target.value as StoreSettingsPayload['merch']['urgency_rule'] } }))}>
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
                  onChange={(event) => setSettings((current) => ({ ...current, merch: { ...current.merch, payment_priority: normalizePaymentPriority(event.target.value) } }))}
                />
                <p className="mt-1 text-[10px] text-ink-500">Use: pix, card, boleto.</p>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-ink-200 p-4">
                <div>
                  <p className="text-sm font-medium">WhatsApp ativo</p>
                  <p className="text-xs text-ink-500">Exibe CTA de conversa na storefront.</p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.merch.whatsapp.enabled}
                  onChange={(event) => setSettings((current) => ({ ...current, merch: { ...current.merch, whatsapp: { ...current.merch.whatsapp, enabled: event.target.checked } } }))}
                />
              </div>
              <div>
                <label className={labelClass}>Numero WhatsApp</label>
                <input
                  className={inputClass}
                  value={settings.merch.whatsapp.number}
                  onChange={(event) => setSettings((current) => ({ ...current, merch: { ...current.merch, whatsapp: { ...current.merch.whatsapp, number: event.target.value } } }))}
                  placeholder="+5511999999999"
                />
              </div>
            </div>
          </section>

          <CustomDesignRequest />
        </div>

        {/* Live preview iframe */}
        <aside className="card-admin overflow-hidden sticky top-20 self-start">
          <div className="flex items-center justify-between border-b border-ink-200 p-4">
            <div>
              <p className="text-sm font-semibold">Preview ao vivo</p>
              <p className="text-xs text-ink-500">{selectedPreset?.label ?? 'Template'} &middot; {storeSlug}</p>
            </div>
            <Eye className="h-4 w-4 text-green-700" />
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
