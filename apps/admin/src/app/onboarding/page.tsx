'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check, ChevronRight, ChevronLeft, Loader2, Store, Palette, Sparkles,
  Package, Rocket, Plus, Upload, PartyPopper, CheckCircle, ImageIcon,
} from 'lucide-react';
import {
  api,
  getStoreSettings,
  updateStoreSettings,
  type StorefrontTemplate,
  type StoreSettingsPayload,
} from '@/lib/api';
import { createStoreSettingsFromPreset, STOREFRONT_PRESETS } from '@/lib/storefront-presets';

// ── Types ──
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

// ── Suggested color palettes ──
const SUGGESTED_PALETTES = [
  { name: 'Signal Green', colors: ['#00E599', '#00B87C', '#00875C', '#06402C'] },
  { name: 'Azul Corporativo', colors: ['#3B82F6', '#2563EB', '#1D4ED8', '#1E3A5F'] },
  { name: 'Roxo Criativo', colors: ['#A855F7', '#9333EA', '#7E22CE', '#4C1D95'] },
  { name: 'Laranja Quente', colors: ['#F97316', '#EA580C', '#C2410C', '#7C2D12'] },
  { name: 'Rosa Chic', colors: ['#F472B6', '#EC4899', '#DB2777', '#831843'] },
  { name: 'Terracota', colors: ['#C56A3A', '#A0522D', '#8B4513', '#5C2E0A'] },
] as const;

// ── localStorage persistence key ──
const ONBOARDING_STORAGE_KEY = 'thuram_onboarding_progress';

interface PersistedState {
  stepIdx: number;
  storeName: string;
  selectedTemplate: StorefrontTemplate;
  accentColor: string;
  wordmark: string;
  addedProducts: string[];
  lastSaved: number;
}

function loadProgress(): PersistedState | null {
  try {
    const raw = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as PersistedState;
    // Expire after 24h
    if (Date.now() - data.lastSaved > 24 * 60 * 60 * 1000) {
      localStorage.removeItem(ONBOARDING_STORAGE_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function saveProgress(state: Omit<PersistedState, 'lastSaved'>) {
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify({
      ...state,
      lastSaved: Date.now(),
    }));
  } catch {
    // localStorage unavailable
  }
}

function clearProgress() {
  try {
    localStorage.removeItem(ONBOARDING_STORAGE_KEY);
  } catch {
    // noop
  }
}

// ── Confetti particle ──
function Confetti() {
  const colors = ['#00E599', '#00B87C', '#F5C518', '#3B82F6', '#F97316', '#A855F7', '#EC4899'];
  const particles = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        id: i,
        left: Math.random() * 100,
        delay: Math.random() * 2,
        duration: 2 + Math.random() * 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: 6 + Math.random() * 8,
      })),
    [],
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute rounded-sm"
          style={{
            left: `${p.left}%`,
            top: '-10px',
            width: p.size,
            height: p.size * 1.4,
            backgroundColor: p.color,
            animation: `confettiFall ${p.duration}s ease-in ${p.delay}s both`,
            opacity: 0,
          }}
        />
      ))}
    </div>
  );
}

// ── Template screenshot mockup ──
function TemplatePreview({ template, active }: { template: StorefrontTemplate; active: boolean }) {
  const preset = STOREFRONT_PRESETS.find((p) => p.template === template);
  if (!preset) return null;

  const tokens = preset.theme.tokens;
  const gradStyle = {
    background: `linear-gradient(135deg, ${tokens.paper} 0%, ${tokens.accent_soft || tokens.accent + '33'} 100%)`,
    borderColor: active ? 'var(--accent)' : 'var(--ink-200)',
  };

  return (
    <div
      className={`group relative overflow-hidden rounded-xl border-2 transition-all duration-300 ${
        active ? 'shadow-md ring-2 ring-accent/20' : 'hover:shadow-sm'
      }`}
      style={gradStyle}
    >
      {/* Mock browser chrome */}
      <div className="flex items-center gap-1.5 border-b border-white/20 px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-red-400" />
        <span className="h-2 w-2 rounded-full bg-yellow-400" />
        <span className="h-2 w-2 rounded-full bg-green-400" />
      </div>

      {/* Mock page layout */}
      <div className="space-y-2 p-3">
        {/* Header bar */}
        <div className="flex items-center justify-between">
          <div className="h-2 w-16 rounded" style={{ backgroundColor: tokens.ink + '33' }} />
          <div className="flex gap-1">
            <div className="h-3 w-3 rounded-full" style={{ backgroundColor: tokens.accent }} />
            <div className="h-3 w-3 rounded-full" style={{ backgroundColor: tokens.ink + '22' }} />
          </div>
        </div>

        {/* Hero block */}
        <div className="h-8 w-full rounded" style={{ backgroundColor: tokens.accent + '1A' }} />
        <div className="h-3 w-3/4 rounded" style={{ backgroundColor: tokens.ink + '22' }} />
        <div className="h-3 w-1/2 rounded" style={{ backgroundColor: tokens.ink + '11' }} />

        {/* Product card mockup */}
        <div className="flex gap-2">
          <div className="h-10 w-10 flex-shrink-0 rounded" style={{ backgroundColor: tokens.accent + '2A' }} />
          <div className="flex-1 space-y-1">
            <div className="h-2 w-full rounded" style={{ backgroundColor: tokens.ink + '22' }} />
            <div className="h-2 w-2/3 rounded" style={{ backgroundColor: tokens.ink + '11' }} />
          </div>
        </div>

        {/* CTA button */}
        <div className="mx-auto h-4 w-20 rounded-full" style={{ backgroundColor: tokens.accent }} />
      </div>

      {/* Hover zoom overlay */}
      <div className="absolute inset-0 flex items-center justify-center bg-ink-950/0 transition-all duration-300 group-hover:bg-ink-950/10">
        <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-ink-700 opacity-0 transition-opacity duration-300 group-hover:opacity-100 shadow-sm">
          {active ? 'Selecionado' : 'Pré-visualizar'}
        </span>
      </div>
    </div>
  );
}

// ── Main component ──
export default function OnboardingPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  // ── Restore persisted progress ──
  const persisted = useRef(loadProgress());

  const [stepIdx, setStepIdx] = useState(persisted.current?.stepIdx ?? 0);
  const step = STEPS[stepIdx].key;

  const [storeName, setStoreName] = useState(
    persisted.current?.storeName || '',
  );
  const [selectedTemplate, setSelectedTemplate] = useState<StorefrontTemplate>(
    persisted.current?.selectedTemplate || 'hangar',
  );
  const [settings, setSettings] = useState<StoreSettingsPayload>(() =>
    createStoreSettingsFromPreset(persisted.current?.selectedTemplate || 'hangar'),
  );
  const [feedback, setFeedback] = useState<string | null>(null);

  // Quick-add product state
  const [pName, setPName] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pImage, setPImage] = useState('');
  const [addedProducts, setAddedProducts] = useState<string[]>(
    persisted.current?.addedProducts || [],
  );
  const [showProductCheck, setShowProductCheck] = useState(false);

  // Go-live celebration
  const [goLive, setGoLive] = useState(false);

  // Team name from persisted
  const [wordmark, setWordmark] = useState(
    persisted.current?.wordmark || settings.theme.wordmark,
  );

  // ── Slide direction state ──
  const [slideDir, setSlideDir] = useState<'left' | 'right' | null>(null);
  const [animating, setAnimating] = useState(false);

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

  // ── Persist on every step/name/template change ──
  useEffect(() => {
    saveProgress({
      stepIdx,
      storeName,
      selectedTemplate,
      accentColor: settings.theme.tokens.accent,
      wordmark,
      addedProducts,
    });
  }, [stepIdx, storeName, selectedTemplate, settings.theme.tokens.accent, wordmark, addedProducts]);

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
        images: pImage ? [pImage] : [],
        variants: [
          {
            sku: `${pName.slice(0, 6).toUpperCase().replace(/\s/g, '')}-${Date.now()}`,
            price: Number(pPrice) || 0,
            stock_quantity: 10,
          },
        ],
      }),
    onSuccess: () => {
      setAddedProducts((p) => [...p, pName]);
      setPName('');
      setPPrice('');
      setPImage('');
      setShowProductCheck(true);
      setTimeout(() => setShowProductCheck(false), 2000);
      queryClient.invalidateQueries({ queryKey: ['onboarding-products-count'] });
    },
    onError: (e: Error) => setFeedback(e.message),
  });

  const paymentConfigured = useMemo(() => {
    const s = (storeQuery.data?.data.settings ?? {}) as Record<string, unknown>;
    return Boolean(s.pix_key || s.card_gateway_enabled || s.mercado_pago_enabled);
  }, [storeQuery.data]);

  // ── Step navigation with slide animation ──
  const goToStep = useCallback(
    (newIdx: number) => {
      if (animating || newIdx === stepIdx) return;
      if (newIdx < 0 || newIdx >= STEPS.length) return;

      setSlideDir(newIdx > stepIdx ? 'left' : 'right');
      setAnimating(true);
      setTimeout(() => {
        setStepIdx(newIdx);
        setSlideDir(null);
        setTimeout(() => setAnimating(false), 20);
      }, 50);
    },
    [animating, stepIdx],
  );

  function selectTemplate(template: StorefrontTemplate) {
    const next = createStoreSettingsFromPreset(template);
    setSelectedTemplate(template);
    setSettings((cur) => ({
      ...next,
      theme: {
        ...next.theme,
        wordmark: cur.theme.wordmark || next.theme.wordmark,
      },
    }));
    setWordmark((cur) => cur || next.theme.wordmark);
  }

  async function next() {
    setFeedback(null);
    if (step === 'store' && storeName) await saveStore.mutateAsync();
    if ((step === 'template' || step === 'theme') && storeId) await saveAppearance.mutateAsync();
    goToStep(Math.min(STEPS.length - 1, stepIdx + 1));
  }

  const prev = () => goToStep(Math.max(0, stepIdx - 1));
  const skip = () => goToStep(Math.min(STEPS.length - 1, stepIdx + 1));

  function finish() {
    setGoLive(true);
    clearProgress();
    setTimeout(() => {
      localStorage.setItem('thuram_onboarding_done', '1');
      router.push('/');
    }, 3000);
  }

  const busy = saveStore.isPending || saveAppearance.isPending;
  const inputClass = 'input-admin w-full';
  const labelClass = 'label-field';

  const checklist = [
    { label: 'Loja configurada', done: Boolean(storeName) },
    { label: 'Template escolhido', done: Boolean(selectedTemplate) },
    { label: 'Produto cadastrado', done: productCount > 0 },
    { label: 'Pagamento configurado', done: paymentConfigured },
  ];

  // ── Slide transition style ──
  const slideOutClass = slideDir === 'left' ? 'animate-slideLeft' : slideDir === 'right' ? 'animate-slideRight' : '';
  const slideInClass = 'animate-slideUp';

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-6">
      {goLive && <Confetti />}

      <div>
        <p className="eyebrow">Bem-vindo</p>
        <h1 className="text-2xl font-bold">Vamos configurar sua loja</h1>
      </div>

      {/* ── Progress stepper with visible labels ── */}
      <ol className="flex items-center gap-2">
        {STEPS.map((s, i) => {
          const done = i < stepIdx;
          const current = i === stepIdx;
          const Icon = s.icon;
          return (
            <li key={s.key} className="flex flex-1 items-center gap-2 last:flex-none">
              <button
                onClick={() => { if (i < stepIdx) goToStep(i); }}
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border text-sm font-bold transition-all ${
                  current
                    ? 'border-accent bg-accent text-ink-950 ring-2 ring-accent/30'
                    : done
                      ? 'border-accent/40 bg-green-50 text-green-700 hover:bg-green-100 hover:border-accent cursor-pointer'
                      : 'border-ink-200 text-ink-500 cursor-default'
                }`}
                disabled={!done}
                aria-current={current ? 'step' : undefined}
                aria-label={`${s.label}${done ? ' (concluído)' : current ? ' (atual)' : ''}`}
              >
                {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </button>
              <span
                className={`text-xs font-medium transition-colors ${
                  current ? 'text-green-700 font-semibold' : done ? 'text-ink-500' : 'text-ink-400'
                }`}
              >
                {s.label}
              </span>
              {i < STEPS.length - 1 && <span className={`h-px flex-1 min-w-[12px] ${done ? 'bg-accent/40' : 'bg-border'}`} />}
            </li>
          );
        })}
      </ol>

      {feedback && (
        <div className="rounded-md border border-[var(--danger)]/20 bg-[var(--danger-tint)] p-3 text-sm text-[var(--danger)] animate-slideUp">
          {feedback}
        </div>
      )}

      <div className="card-admin overflow-hidden p-6">
        <div className={`transition-opacity duration-200 ${slideDir ? 'opacity-0' : ''}`} key={step}>
          {/* Step: store */}
          {step === 'store' && (
            <div className={`space-y-4 ${slideDir ? slideOutClass : slideInClass}`}>
              <h2 className="text-lg font-semibold">Dados da loja</h2>
              <p className="text-sm text-ink-500">Comece dando um nome para sua operação.</p>
              <div>
                <label className={labelClass}>Nome da loja</label>
                <input
                  className={inputClass}
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Minha Loja"
                  autoFocus
                />
              </div>
            </div>
          )}

          {/* Step: template */}
          {step === 'template' && (
            <div className={`space-y-4 ${slideDir ? slideOutClass : slideInClass}`}>
              <h2 className="text-lg font-semibold">Escolha um template</h2>
              <p className="text-sm text-ink-500">Você pode personalizar depois em Aparência.</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {STOREFRONT_PRESETS.map((preset) => {
                  const active = selectedTemplate === preset.template;
                  return (
                    <button
                      key={preset.template}
                      onClick={() => selectTemplate(preset.template)}
                      className="text-left"
                    >
                      <TemplatePreview template={preset.template} active={active} />
                      <p className="mt-2 text-sm font-semibold">{preset.label}</p>
                      <p className="text-xs text-ink-500">{preset.vertical}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step: theme */}
          {step === 'theme' && (
            <div className={`space-y-5 ${slideDir ? slideOutClass : slideInClass}`}>
              <h2 className="text-lg font-semibold">Configure o tema</h2>
              <p className="text-sm text-ink-500">Escolha a aparência da sua vitrine.</p>

              {/* Wordmark */}
              <div>
                <label className={labelClass}>Nome da vitrine (wordmark)</label>
                <input
                  className={inputClass}
                  value={wordmark}
                  onChange={(e) => {
                    setWordmark(e.target.value);
                    setSettings((c) => ({ ...c, theme: { ...c.theme, wordmark: e.target.value } }));
                  }}
                  placeholder="Nome exibido na vitrine"
                />
              </div>

              {/* Suggested palettes */}
              <div>
                <label className={labelClass}>Paletas sugeridas</label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {SUGGESTED_PALETTES.map((palette) => (
                    <button
                      key={palette.name}
                      onClick={() =>
                        setSettings((c) => ({
                          ...c,
                          theme: { ...c.theme, tokens: { ...c.theme.tokens, accent: palette.colors[0] } },
                        }))
                      }
                      className={`flex items-center gap-2 rounded-lg border border-ink-200 p-2 transition-all hover:border-accent/60 hover:shadow-sm ${
                        settings.theme.tokens.accent === palette.colors[0] ? 'border-accent bg-green-50 ring-1 ring-accent/20' : ''
                      }`}
                    >
                      <div className="flex -space-x-1">
                        {palette.colors.slice(0, 4).map((c) => (
                          <span key={c} className="h-5 w-5 rounded-full border border-white shadow-sm" style={{ backgroundColor: c }} />
                        ))}
                      </div>
                      <span className="text-xs font-medium">{palette.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Color picker + hex input */}
              <div>
                <label className={labelClass}>Cor de destaque</label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    aria-label="Cor de destaque"
                    className="h-10 w-12 rounded border border-ink-200 bg-white cursor-pointer"
                    value={settings.theme.tokens.accent}
                    onChange={(e) =>
                      setSettings((c) => ({
                        ...c,
                        theme: { ...c.theme, tokens: { ...c.theme.tokens, accent: e.target.value } },
                      }))
                    }
                  />
                  <input
                    className={inputClass}
                    value={settings.theme.tokens.accent}
                    onChange={(e) =>
                      setSettings((c) => ({
                        ...c,
                        theme: { ...c.theme, tokens: { ...c.theme.tokens, accent: e.target.value } },
                      }))
                    }
                    placeholder="#00E599"
                  />
                </div>
              </div>

              {/* Live preview bar */}
              <div className="rounded-xl border border-ink-200 bg-ink-50 p-4">
                <p className="mb-2 text-xs font-semibold text-ink-500">Pré-visualização ao vivo</p>
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className="rounded-full px-4 py-1.5 text-sm font-semibold transition-colors duration-300"
                    style={{
                      backgroundColor: settings.theme.tokens.accent,
                      color: settings.theme.tokens.accent_ink || '#0A0A0B',
                    }}
                  >
                    {wordmark || 'Sua Loja'}
                  </span>
                  <span
                    className="rounded-full border px-4 py-1.5 text-sm font-medium transition-colors duration-300"
                    style={{
                      borderColor: settings.theme.tokens.accent,
                      color: settings.theme.tokens.accent,
                    }}
                  >
                    Comprar agora
                  </span>
                  <span
                    className="h-6 w-6 rounded-full transition-colors duration-300"
                    style={{ backgroundColor: settings.theme.tokens.accent }}
                  />
                </div>
              </div>

              <p className="text-xs text-ink-400">Ajuste fino completo em Configurações → Aparência.</p>
            </div>
          )}

          {/* Step: products */}
          {step === 'products' && (
            <div className={`space-y-4 ${slideDir ? slideOutClass : slideInClass}`}>
              <h2 className="text-lg font-semibold">Adicione seus primeiros produtos</h2>
              <p className="text-sm text-ink-500">Cadastre produtos rapidamente ou importe via CSV.</p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (pName) addProduct.mutate();
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px_240px_auto]">
                  <input
                    className={inputClass}
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Nome do produto"
                  />
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-400">R$</span>
                    <input
                      className={`${inputClass} pl-8`}
                      type="number"
                      min="0"
                      step="0.01"
                      value={pPrice}
                      onChange={(e) => setPPrice(e.target.value)}
                      placeholder="Preço"
                    />
                  </div>
                  <div className="relative">
                    <ImageIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" strokeWidth={1.6} />
                    <input
                      className={`${inputClass} pl-9`}
                      value={pImage}
                      onChange={(e) => setPImage(e.target.value)}
                      placeholder="URL da imagem (opcional)"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={!pName || addProduct.isPending}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-ink-950 transition-all hover:shadow-md disabled:opacity-50"
                  >
                    {addProduct.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : showProductCheck ? (
                      <CheckCircle className="h-5 w-5 animate-checkPop" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    {addProduct.isPending ? 'Salvando...' : showProductCheck ? 'Adicionado!' : 'Adicionar'}
                  </button>
                </div>
              </form>

              <a
                href="/produtos"
                className="inline-flex items-center gap-2 text-sm font-medium text-green-700 transition-colors hover:text-green-600"
              >
                <Upload className="h-4 w-4" strokeWidth={1.6} /> Importar via CSV
              </a>

              {addedProducts.length > 0 && (
                <ul className="space-y-1.5 rounded-lg border border-ink-100 bg-ink-50 p-3">
                  {addedProducts.map((n, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm font-medium text-ink-700">
                      <CheckCircle className="h-4 w-4 text-green-600" strokeWidth={1.6} />
                      {n}
                    </li>
                  ))}
                </ul>
              )}

              <p className="text-xs text-ink-400">{productCount} produto(s) na loja.</p>
            </div>
          )}

          {/* Step: go live */}
          {step === 'golive' && (
            <div className={`space-y-5 ${slideDir ? slideOutClass : slideInClass}`}>
              <h2 className="text-lg font-semibold">Pronto para publicar?</h2>
              <p className="text-sm text-ink-500">Verifique os itens antes de ativar sua loja.</p>

              <ul className="space-y-3">
                {checklist.map((c) => (
                  <li
                    key={c.label}
                    className={`flex items-center gap-3 rounded-xl border p-3 transition-all ${
                      c.done ? 'border-green-200 bg-green-50/50' : 'border-ink-200'
                    }`}
                  >
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition-all ${
                        c.done
                          ? 'bg-green-100 text-green-700 animate-checkPop'
                          : 'bg-ink-100 text-ink-400'
                      }`}
                    >
                      {c.done ? (
                        <CheckCircle className="h-5 w-5" strokeWidth={1.6} />
                      ) : (
                        <span className="text-xs font-bold">!</span>
                      )}
                    </span>
                    <span className={`text-sm font-medium ${c.done ? 'text-ink-700' : 'text-ink-500'}`}>
                      {c.label}
                    </span>
                    {c.done ? (
                      <span className="ml-auto text-xs text-green-600">
                        Concluído
                      </span>
                    ) : c.label.includes('Pagamento') ? (
                      <a href="/configuracoes?tab=payment" className="ml-auto text-xs font-medium text-green-700 hover:underline">
                        Configurar
                      </a>
                    ) : (
                      <button
                        onClick={() => goToStep(checklist.findIndex((cl) => cl.label === c.label))}
                        className="ml-auto text-xs font-medium text-green-700 hover:underline"
                      >
                        Resolver
                      </button>
                    )}
                  </li>
                ))}
              </ul>

              {checklist.every((c) => c.done) ? (
                <button
                  onClick={finish}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-ink-950 transition-all hover:shadow-md animate-progressPulse"
                >
                  <PartyPopper className="h-4 w-4" /> Publicar loja
                </button>
              ) : (
                <p className="text-sm text-ink-400 italic">
                  Complete todos os itens acima para publicar sua loja.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Nav ── */}
      {step !== 'golive' && (
        <div className="flex items-center justify-between">
          <button
            onClick={prev}
            disabled={stepIdx === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-semibold transition-all hover:border-ink-950 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
            Voltar
          </button>
          <div className="flex items-center gap-3">
            <button onClick={skip} className="px-4 py-2 text-sm text-ink-500 transition-colors hover:text-green-700">
              Pular
            </button>
            <button
              onClick={next}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-ink-950 transition-all hover:shadow-md disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronRight className="h-4 w-4" strokeWidth={1.6} />}
              Continuar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
