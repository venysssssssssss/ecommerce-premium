'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check, ChevronRight, Loader2, Store, Palette, Sparkles, Package, Rocket, Plus, Upload,
} from 'lucide-react';
import {
  api,
  getStoreSettings,
  updateStoreSettings,
  type StorefrontTemplate,
  type StoreSettingsPayload,
} from '@/lib/api';
import { createStoreSettingsFromPreset, STOREFRONT_PRESETS } from '@/lib/storefront-presets';

interface CurrentStore {
  data: { id: string; name: string; slug: string; settings: Record<string, unknown> };
}

const STEPS = [
  { key: 'store', label: 'Dados da loja', icon: Store },
  { key: 'template', label: 'Template', icon: Palette },
  { key: 'theme', label: 'Tema', icon: Sparkles },
  { key: 'products', label: 'Produtos', icon: Package },
  { key: 'golive', label: 'Go live', icon: Rocket },
] as const;

type StepKey = (typeof STEPS)[number]['key'];

export default function OnboardingPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [stepIdx, setStepIdx] = useState(0);
  const step = STEPS[stepIdx].key;

  const [storeName, setStoreName] = useState('');
  const [settings, setSettings] = useState<StoreSettingsPayload>(() => createStoreSettingsFromPreset('hangar'));
  const [feedback, setFeedback] = useState<string | null>(null);

  // Quick-add product state
  const [pName, setPName] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [addedProducts, setAddedProducts] = useState<string[]>([]);

  const storeQuery = useQuery<CurrentStore>({
    queryKey: ['onboarding-store'],
    queryFn: () => api.get('/admin/settings'),
  });
  const storeId = storeQuery.data?.data.id;

  const appearanceQuery = useQuery({
    queryKey: ['onboarding-appearance', storeId],
    queryFn: () => getStoreSettings(storeId as string),
    enabled: Boolean(storeId),
  });

  useEffect(() => {
    if (storeQuery.data?.data.name) setStoreName(storeQuery.data.data.name);
  }, [storeQuery.data]);
  useEffect(() => {
    const loaded = appearanceQuery.data?.data.settings;
    if (loaded) setSettings(loaded);
  }, [appearanceQuery.data]);

  const productsQuery = useQuery<{ meta?: { total?: number } }>({
    queryKey: ['onboarding-products-count'],
    queryFn: () => api.get('/admin/products', { per_page: 1 }),
    enabled: Boolean(storeId),
  });
  const productCount = (productsQuery.data?.meta?.total ?? 0) + addedProducts.length;

  // ── Mutations ──
  const saveStore = useMutation({
    mutationFn: () => api.patch('/admin/settings', { name: storeName }),
    onError: (e: Error) => setFeedback(e.message),
  });
  const saveAppearance = useMutation({
    mutationFn: () => updateStoreSettings(storeId as string, settings),
    onError: (e: Error) => setFeedback(e.message),
  });
  const addProduct = useMutation({
    mutationFn: () =>
      api.post('/admin/products', {
        name: pName,
        status: 'published',
        variants: [{ sku: `${pName.slice(0, 6).toUpperCase().replace(/\s/g, '')}-${Date.now()}`, price: Number(pPrice) || 0, stock_quantity: 10 }],
      }),
    onSuccess: () => {
      setAddedProducts((p) => [...p, pName]);
      setPName('');
      setPPrice('');
      queryClient.invalidateQueries({ queryKey: ['onboarding-products-count'] });
    },
    onError: (e: Error) => setFeedback(e.message),
  });

  const paymentConfigured = useMemo(() => {
    const s = (storeQuery.data?.data.settings ?? {}) as Record<string, unknown>;
    return Boolean(s.pix_key || s.card_gateway_enabled || s.mercado_pago_enabled);
  }, [storeQuery.data]);

  function selectTemplate(template: StorefrontTemplate) {
    const next = createStoreSettingsFromPreset(template);
    setSettings((cur) => ({ ...next, theme: { ...next.theme, wordmark: cur.theme.wordmark || next.theme.wordmark } }));
  }

  async function next() {
    setFeedback(null);
    if (step === 'store' && storeName) await saveStore.mutateAsync();
    if ((step === 'template' || step === 'theme') && storeId) await saveAppearance.mutateAsync();
    setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
  }
  const skip = () => setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));

  function finish() {
    localStorage.setItem('thuram_onboarding_done', '1');
    router.push('/');
  }

  const busy = saveStore.isPending || saveAppearance.isPending;
  const inputClass = 'input-admin w-full';
  const labelClass = 'block text-sm text-premium-muted mb-1';

  const checklist = [
    { label: 'Loja configurada', done: Boolean(storeName) },
    { label: 'Template escolhido', done: Boolean(settings.theme.template) },
    { label: 'Produto cadastrado', done: productCount > 0 },
    { label: 'Pagamento configurado', done: paymentConfigured },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-6">
      <div>
        <p className="text-xs uppercase tracking-[0.24em] text-gold">Bem-vindo</p>
        <h1 className="text-2xl font-bold">Vamos configurar sua loja</h1>
      </div>

      {/* Progress indicator */}
      <ol className="flex items-center gap-2">
        {STEPS.map((s, i) => {
          const done = i < stepIdx;
          const current = i === stepIdx;
          const Icon = s.icon;
          return (
            <li key={s.key} className="flex flex-1 items-center gap-2 last:flex-none">
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border text-sm font-bold transition-colors ${
                  current ? 'border-gold bg-gold text-surface-black'
                    : done ? 'border-gold/40 bg-gold/10 text-gold'
                    : 'border-border text-premium-muted'
                }`}
              >
                {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </span>
              <span className={`hidden text-xs sm:block ${current ? 'text-gold' : 'text-premium-muted'}`}>{s.label}</span>
              {i < STEPS.length - 1 && <span className={`h-px flex-1 ${done ? 'bg-gold/40' : 'bg-border'}`} />}
            </li>
          );
        })}
      </ol>

      {feedback && <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{feedback}</div>}

      <div className="card-admin p-6">
        {/* Step: store */}
        {step === 'store' && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Dados da loja</h2>
            <div>
              <label className={labelClass}>Nome da loja</label>
              <input className={inputClass} value={storeName} onChange={(e) => setStoreName(e.target.value)} placeholder="Minha Loja" />
            </div>
          </div>
        )}

        {/* Step: template */}
        {step === 'template' && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Escolha um template</h2>
            <p className="text-sm text-premium-muted">Você pode personalizar depois.</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {STOREFRONT_PRESETS.map((preset) => {
                const active = settings.theme.template === preset.template;
                return (
                  <button
                    key={preset.template}
                    onClick={() => selectTemplate(preset.template)}
                    className={`rounded-2xl border p-4 text-left transition-all ${active ? 'border-gold bg-gold/10 shadow-gold' : 'border-border hover:border-gold/60'}`}
                  >
                    <div className="mb-3 flex gap-2">
                      {(['paper', 'ink', 'accent'] as const).map((k) => (
                        <span key={k} className="h-6 w-6 rounded-full border border-white/20" style={{ backgroundColor: preset.theme.tokens[k] }} />
                      ))}
                    </div>
                    <p className="text-sm font-semibold">{preset.label}</p>
                    <p className="text-xs text-gold">{preset.vertical}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step: theme */}
        {step === 'theme' && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Configure o tema</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Wordmark (nome exibido)</label>
                <input
                  className={inputClass}
                  value={settings.theme.wordmark}
                  onChange={(e) => setSettings((c) => ({ ...c, theme: { ...c.theme, wordmark: e.target.value } }))}
                />
              </div>
              <div>
                <label className={labelClass}>Cor de destaque</label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    aria-label="Cor de destaque"
                    className="h-10 w-12 rounded border border-border bg-surface"
                    value={settings.theme.tokens.accent}
                    onChange={(e) => setSettings((c) => ({ ...c, theme: { ...c.theme, tokens: { ...c.theme.tokens, accent: e.target.value } } }))}
                  />
                  <input
                    className={inputClass}
                    value={settings.theme.tokens.accent}
                    onChange={(e) => setSettings((c) => ({ ...c, theme: { ...c.theme, tokens: { ...c.theme.tokens, accent: e.target.value } } }))}
                  />
                </div>
              </div>
            </div>
            <p className="text-xs text-premium-muted">Ajuste fino completo em Configurações → Aparência.</p>
          </div>
        )}

        {/* Step: products */}
        {step === 'products' && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Adicione seus primeiros produtos</h2>
            <form
              onSubmit={(e) => { e.preventDefault(); if (pName) addProduct.mutate(); }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px_auto]"
            >
              <input className={inputClass} value={pName} onChange={(e) => setPName(e.target.value)} placeholder="Nome do produto" />
              <input className={inputClass} type="number" min="0" step="0.01" value={pPrice} onChange={(e) => setPPrice(e.target.value)} placeholder="Preço" />
              <button
                type="submit"
                disabled={!pName || addProduct.isPending}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-surface-black hover:shadow-gold disabled:opacity-50"
              >
                {addProduct.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Adicionar
              </button>
            </form>
            <a href="/produtos" className="inline-flex items-center gap-2 text-sm text-gold hover:underline">
              <Upload className="h-4 w-4" /> Importar via CSV
            </a>
            {addedProducts.length > 0 && (
              <ul className="space-y-1">
                {addedProducts.map((n, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm"><Check className="h-4 w-4 text-gold" /> {n}</li>
                ))}
              </ul>
            )}
            <p className="text-xs text-premium-muted">{productCount} produto(s) na loja.</p>
          </div>
        )}

        {/* Step: go live */}
        {step === 'golive' && (
          <div className="space-y-5">
            <h2 className="text-lg font-semibold">Pronto para publicar?</h2>
            <ul className="space-y-2">
              {checklist.map((c) => (
                <li key={c.label} className="flex items-center gap-3 rounded-xl border border-border p-3">
                  <span className={`grid h-6 w-6 place-items-center rounded-full ${c.done ? 'bg-gold/20 text-gold' : 'bg-surface text-premium-muted'}`}>
                    {c.done ? <Check className="h-4 w-4" /> : '!'}
                  </span>
                  <span className={`text-sm ${c.done ? '' : 'text-premium-muted'}`}>{c.label}</span>
                  {!c.done && c.label.includes('Pagamento') && (
                    <a href="/configuracoes?tab=payment" className="ml-auto text-xs text-gold hover:underline">Configurar</a>
                  )}
                </li>
              ))}
            </ul>
            <button onClick={finish} className="inline-flex items-center gap-2 rounded-xl bg-gold px-5 py-2.5 text-sm font-semibold text-surface-black hover:shadow-gold">
              <Rocket className="h-4 w-4" /> Publicar loja
            </button>
          </div>
        )}
      </div>

      {/* Nav */}
      {step !== 'golive' && (
        <div className="flex items-center justify-between">
          <button
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            disabled={stepIdx === 0}
            className="rounded-xl border border-border px-4 py-2 text-sm font-semibold disabled:opacity-40"
          >
            Voltar
          </button>
          <div className="flex items-center gap-2">
            <button onClick={skip} className="px-4 py-2 text-sm text-premium-muted hover:text-premium">Pular</button>
            <button
              onClick={next}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-gold px-5 py-2 text-sm font-semibold text-surface-black hover:shadow-gold disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronRight className="h-4 w-4" />}
              Continuar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
