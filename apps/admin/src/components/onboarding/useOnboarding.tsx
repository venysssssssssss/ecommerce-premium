'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  api,
  getStoreSettings,
  updateStoreSettings,
  getOnboardingProgress,
  saveOnboardingProgress,
  type StorefrontTemplate,
  type StoreSettingsPayload,
} from '@/lib/api';
import { createStoreSettingsFromPreset } from '@/lib/storefront-presets';
import { STEPS, EMPTY_DATA, type OnboardingData, type StepKey } from './types';

const LOCAL_KEY = 'fastshopping_onboarding_progress';
const DONE_KEY = 'fastshopping_onboarding_done';
const TOUR_AUTOSTART_KEY = 'fastshopping_tour_autostart';

function clampStep(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(Math.max(Math.trunc(value), 0), STEPS.length - 1)
    : 0;
}

interface PersistedLocal extends OnboardingData {
  stepIdx: number;
  lastSaved: number;
}

function loadLocal(): Partial<PersistedLocal> | null {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as PersistedLocal;
    if (Date.now() - data.lastSaved > 24 * 60 * 60 * 1000) {
      localStorage.removeItem(LOCAL_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function saveLocal(stepIdx: number, data: OnboardingData) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ ...data, stepIdx, lastSaved: Date.now() }));
  } catch {
    /* localStorage unavailable */
  }
}

/** Build a full Store settings payload from the lightweight onboarding data. */
export function buildSettings(data: OnboardingData): StoreSettingsPayload {
  const base = createStoreSettingsFromPreset(data.selectedTemplate);
  base.theme.tokens.accent = data.accentColor;
  base.theme.wordmark = data.wordmark || base.theme.wordmark;
  base.theme.mode = data.storefrontMode;
  if (data.logoUrl) base.theme.logoUrl = data.logoUrl;
  return base;
}

interface OnboardingContextValue {
  stepIdx: number;
  step: StepKey;
  data: OnboardingData;
  patch: (partial: Partial<OnboardingData>) => void;
  storeId: string | undefined;
  productCount: number;
  paymentConfigured: boolean;
  emailVerified: boolean;
  feedback: string | null;
  setFeedback: (v: string | null) => void;
  slideDir: 'left' | 'right' | null;
  stepValid: boolean;
  setStepValid: (v: boolean) => void;
  goToStep: (idx: number) => void;
  next: () => Promise<void>;
  prev: () => void;
  skip: () => void;
  finish: () => Promise<void>;
  published: boolean;
  busy: boolean;
  addProduct: (input: { name: string; price: string; image?: string; description?: string }) => Promise<void>;
  addingProduct: boolean;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) throw new Error('useOnboarding must be used within <OnboardingProvider>');
  return ctx;
}

interface CurrentStore {
  data: { id: string; name: string; slug: string; settings: Record<string, unknown> };
}

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const local = useRef(loadLocal());

  const [stepIdx, setStepIdx] = useState(() => clampStep(local.current?.stepIdx));
  const [data, setData] = useState<OnboardingData>({
    ...EMPTY_DATA,
    ...(local.current ?? {}),
  });
  const [feedback, setFeedback] = useState<string | null>(null);
  const [slideDir, setSlideDir] = useState<'left' | 'right' | null>(null);
  const [animating, setAnimating] = useState(false);
  const [stepValid, setStepValid] = useState(true);
  const [published, setPublished] = useState(false);

  const step = STEPS[stepIdx].key;

  // Steps without their own validation are always advanceable.
  useEffect(() => {
    setStepValid(true);
  }, [stepIdx]);

  const patch = useCallback((partial: Partial<OnboardingData>) => {
    setData((cur) => ({ ...cur, ...partial }));
  }, []);

  // ── Server + queries ──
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

  const progressQuery = useQuery({
    queryKey: ['onboarding-progress'],
    queryFn: () => getOnboardingProgress(),
  });

  const productsQuery = useQuery<{ meta?: { total?: number } }>({
    queryKey: ['onboarding-products-count'],
    queryFn: () => api.get('/admin/products', { per_page: 1 }),
    enabled: Boolean(storeId),
  });

  // Hydrate store name from server (only if not already filled locally).
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (hydratedRef.current) return;
    const name = storeQuery.data?.data.name;
    if (name) {
      hydratedRef.current = true;
      setData((cur) => (cur.storeName ? cur : { ...cur, storeName: name }));
    }
  }, [storeQuery.data]);

  // Hydrate theme from existing store settings (accent/wordmark/template).
  const themeHydratedRef = useRef(false);
  useEffect(() => {
    if (themeHydratedRef.current || local.current) return;
    const loaded = appearanceQuery.data?.data.settings;
    if (loaded?.theme) {
      themeHydratedRef.current = true;
      setData((cur) => ({
        ...cur,
        selectedTemplate: loaded.theme.template ?? cur.selectedTemplate,
        accentColor: loaded.theme.tokens?.accent ?? cur.accentColor,
        wordmark: cur.wordmark || loaded.theme.wordmark || '',
        storefrontMode: loaded.theme.mode ?? cur.storefrontMode,
      }));
    }
  }, [appearanceQuery.data]);

  // Hydrate richer fields + step from server progress (when no fresh local copy).
  const progressHydratedRef = useRef(false);
  useEffect(() => {
    if (progressHydratedRef.current) return;
    const p = progressQuery.data?.data;
    if (!p) return;
    progressHydratedRef.current = true;
    if (!local.current) {
      setData((cur) => ({ ...cur, ...(p.data as Partial<OnboardingData>) }));
      setStepIdx(clampStep(p.step));
    }
  }, [progressQuery.data]);

  const productCount = (productsQuery.data?.meta?.total ?? 0) + data.addedProducts.length;

  const paymentConfigured = useMemo(() => {
    const s = (storeQuery.data?.data.settings ?? {}) as Record<string, unknown>;
    return Boolean(s.pix_key || s.card_gateway_enabled || s.mercado_pago_enabled);
  }, [storeQuery.data]);

  const emailVerified = useMemo(() => {
    const s = (storeQuery.data?.data.settings ?? {}) as Record<string, unknown>;
    return Boolean(s.email_verified ?? true);
  }, [storeQuery.data]);

  // ── Persistence: local immediate + server debounced ──
  const serverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    saveLocal(stepIdx, data);
    if (serverTimer.current) clearTimeout(serverTimer.current);
    serverTimer.current = setTimeout(() => {
      saveOnboardingProgress({ step: stepIdx, data: data as unknown as Record<string, unknown> }).catch(
        () => {
          /* progress sync is best-effort */
        },
      );
    }, 900);
    return () => {
      if (serverTimer.current) clearTimeout(serverTimer.current);
    };
  }, [stepIdx, data]);

  // ── Mutations ──
  const saveStore = useMutation({
    mutationFn: () =>
      api.patch('/admin/settings', {
        name: data.storeName,
        cnpj: data.document || undefined,
        contact_phone: data.phone || undefined,
        contact_address: data.address || undefined,
        logo_url: data.logoUrl || undefined,
      }),
    onError: (e: Error) => setFeedback(e.message),
  });

  const saveAppearance = useMutation({
    mutationFn: () => updateStoreSettings(storeId as string, buildSettings(data)),
    onError: (e: Error) => setFeedback(e.message),
  });

  const productMutation = useMutation({
    mutationFn: (input: { name: string; price: string; image?: string; description?: string }) =>
      api.post('/admin/products', {
        name: input.name,
        description: input.description || undefined,
        status: 'published',
        images: input.image ? [input.image] : [],
        variants: [
          {
            sku: `${input.name.slice(0, 6).toUpperCase().replace(/\s/g, '')}-${Date.now()}`,
            price: Number(input.price) || 0,
            stock_quantity: 10,
          },
        ],
      }),
  });

  // ── Navigation with slide animation ──
  const goToStep = useCallback(
    (newIdx: number) => {
      if (animating || newIdx === stepIdx || newIdx < 0 || newIdx >= STEPS.length) return;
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

  const next = useCallback(async () => {
    setFeedback(null);
    try {
      if (step === 'store' && data.storeName) await saveStore.mutateAsync();
      if ((step === 'template' || step === 'theme') && storeId) await saveAppearance.mutateAsync();
    } catch {
      return; // surfaced via feedback, stay on step
    }
    goToStep(Math.min(STEPS.length - 1, stepIdx + 1));
  }, [step, data.storeName, storeId, saveStore, saveAppearance, goToStep, stepIdx]);

  const prev = useCallback(() => goToStep(Math.max(0, stepIdx - 1)), [goToStep, stepIdx]);
  const skip = useCallback(
    () => goToStep(Math.min(STEPS.length - 1, stepIdx + 1)),
    [goToStep, stepIdx],
  );

  const addProduct = useCallback(
    async (input: { name: string; price: string; image?: string; description?: string }) => {
      setFeedback(null);
      try {
        await productMutation.mutateAsync(input);
        patch({ addedProducts: [...data.addedProducts, input.name] });
        queryClient.invalidateQueries({ queryKey: ['onboarding-products-count'] });
      } catch (e) {
        setFeedback((e as Error).message);
        throw e;
      }
    },
    [productMutation, patch, data.addedProducts, queryClient],
  );

  const finish = useCallback(async () => {
    setPublished(true);
    try {
      await api.post('/auth/onboarding/complete');
      await saveOnboardingProgress({ completed: true, step: STEPS.length - 1 });
    } catch {
      /* best-effort */
    }
    try {
      localStorage.setItem(DONE_KEY, '1');
      localStorage.setItem(TOUR_AUTOSTART_KEY, '1'); // 4.6.4 — tour auto-start on dashboard
      localStorage.removeItem(LOCAL_KEY);
    } catch {
      /* noop */
    }
    setTimeout(() => router.push('/'), 3000);
  }, [router]);

  const busy = saveStore.isPending || saveAppearance.isPending;

  const value: OnboardingContextValue = {
    stepIdx,
    step,
    data,
    patch,
    storeId,
    productCount,
    paymentConfigured,
    emailVerified,
    feedback,
    setFeedback,
    slideDir,
    stepValid,
    setStepValid,
    goToStep,
    next,
    prev,
    skip,
    finish,
    published,
    busy,
    addProduct,
    addingProduct: productMutation.isPending,
  };

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}
