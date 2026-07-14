const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

export type StorefrontTemplate = 'hangar' | 'obra' | 'bossa' | 'custom';
export type StorefrontVoice = 'comercial' | 'industrial' | 'editorial';
export type ProofModule = 'battery' | 'material' | 'ingredient';
export type UrgencyRule = 'stock' | 'pickup' | 'edition';
export type PaymentMethod = 'pix' | 'card' | 'boleto';

export interface ThemeTokens {
  paper: string;
  paper_2: string;
  card: string;
  ink: string;
  ink_2: string;
  mute: string;
  accent: string;
  accent_soft: string;
  accent_ink: string;
  alert: string;
  radius: number;
  paper_chroma: number;
}

export interface ThemeConfigPayload {
  template: StorefrontTemplate;
  tokens: ThemeTokens;
  fonts: {
    display: string;
    body: string;
    mono: string;
  };
  wordmark: string;
  voice: StorefrontVoice;
  mode?: 'light' | 'dark';
  logoUrl?: string;
  faviconUrl?: string;
}

export interface MerchConfigPayload {
  featured_categories: string[];
  proof_module: ProofModule;
  urgency_rule: UrgencyRule;
  payment_priority: PaymentMethod[];
  whatsapp: {
    enabled: boolean;
    number: string;
  };
}

export interface StoreSettingsPayload {
  theme: ThemeConfigPayload;
  merch: MerchConfigPayload;
}

export interface StoreSettingsResponse {
  data: {
    id: string;
    name: string;
    slug: string;
    domain: string;
    currency: string;
    timezone: string;
    is_active: boolean;
    settings: StoreSettingsPayload;
  };
}

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('fastshopping_admin_token');
}

function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('fastshopping_admin_refresh_token');
}

function getStoreSlug(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('fastshopping_admin_store_slug');
}

function buildUrl(endpoint: string, params?: Record<string, unknown>): string {
  const url = `${API_BASE_URL}${endpoint}`;
  if (!params) return url;
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value));
    }
  });
  const qs = searchParams.toString();
  return qs ? `${url}?${qs}` : url;
}

function createCorrelationId(): string {
  return "admin-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

async function tryRefreshToken(): Promise<boolean> {
  const refresh = getRefreshToken();
  if (!refresh) return false;
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    localStorage.setItem('fastshopping_admin_token', data.access_token);
    localStorage.setItem('fastshopping_admin_refresh_token', data.refresh_token);
    localStorage.setItem('fastshopping_admin_user', JSON.stringify(data.user));
    return true;
  } catch {
    return false;
  }
}

async function apiRequest<T>(
  endpoint: string,
  { headers: optionHeaders, _retry, ...rest }: RequestInit & { _retry?: boolean } = {},
): Promise<T> {
  const token = getToken();
  const storeSlug = getStoreSlug();
  const headers: Record<string, string> = {
    'X-Correlation-ID': createCorrelationId(),
    'X-Requested-With': 'XMLHttpRequest',
    ...(optionHeaders as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (storeSlug) {
    headers['X-Store-Slug'] = storeSlug;
  }
  if (!(rest.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(endpoint, {
    ...rest,
    headers,
  });

  // A 401 from the auth endpoints themselves (e.g. wrong credentials) is not an
  // expired session — let it fall through to normal error handling so the caller
  // can surface the real message instead of redirecting/reloading the page.
  const isAuthEndpoint =
    endpoint.includes('/auth/login') || endpoint.includes('/auth/refresh');

  if (token && response.status === 401 && !_retry && !isAuthEndpoint) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return apiRequest<T>(endpoint, { headers: optionHeaders, ...rest, _retry: true });
    }
    localStorage.removeItem('fastshopping_admin_token');
    localStorage.removeItem('fastshopping_admin_refresh_token');
    localStorage.removeItem('fastshopping_admin_user');
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Erro na requisição' }));
    const detail = error.detail;
    const message =
      error.message ||
      (typeof detail === 'string' ? detail : detail?.message) ||
      `Erro ${response.status}`;
    throw new Error(message);
  }

  return response.json();
}

export const api = {
  get: <T>(endpoint: string, params?: Record<string, unknown>) =>
    apiRequest<T>(buildUrl(endpoint, params)),

  post: <T>(endpoint: string, body?: unknown) =>
    apiRequest<T>(buildUrl(endpoint), { method: 'POST', body: body ? JSON.stringify(body) : undefined }),

  patch: <T>(endpoint: string, body?: unknown) =>
    apiRequest<T>(buildUrl(endpoint), { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),

  delete: <T>(endpoint: string) =>
    apiRequest<T>(buildUrl(endpoint), { method: 'DELETE' }),

  upload: <T>(endpoint: string, formData: FormData) =>
    apiRequest<T>(buildUrl(endpoint), {
      method: 'POST',
      body: formData,
    }),
};

export function getStoreSettings(storeId: string): Promise<StoreSettingsResponse> {
  return api.get<StoreSettingsResponse>(`/admin/stores/${storeId}/settings`);
}

export function updateStoreSettings(
  storeId: string,
  payload: StoreSettingsPayload,
): Promise<StoreSettingsResponse> {
  return api.patch<StoreSettingsResponse>(`/admin/stores/${storeId}/settings`, payload);
}

// ---- Onboarding progress (server-side persistence) ----

export interface OnboardingProgress {
  step: number;
  data: Record<string, unknown>;
  completed: boolean;
  updated_at: string | null;
}

export function getOnboardingProgress(): Promise<{ data: OnboardingProgress }> {
  return api.get<{ data: OnboardingProgress }>('/admin/tenant/onboarding-progress');
}

export function saveOnboardingProgress(
  payload: Partial<Pick<OnboardingProgress, 'step' | 'data' | 'completed'>>,
): Promise<{ data: OnboardingProgress }> {
  return api.patch<{ data: OnboardingProgress }>('/admin/tenant/onboarding-progress', payload);
}

/** Upload an asset (store logo/favicon) to MinIO, returns its public URL. */
export async function uploadAsset(blob: Blob, filename = 'logo.png'): Promise<string> {
  const fd = new FormData();
  fd.append('file', blob, filename);
  const res = await api.upload<{ url: string }>('/admin/media/upload', fd);
  return res.url;
}

// ---- Custom design requests (pedido sob demanda) ----

export interface CustomDesignRequestPayload {
  title: string;
  description: string;
  references: string[];
  budget_range: string;
  deadline: string;
}

export interface CustomDesignRequest extends CustomDesignRequestPayload {
  id: string;
  status: string;
  created_at: string;
}

export function createCustomDesignRequest(
  payload: CustomDesignRequestPayload,
): Promise<{ data: CustomDesignRequest }> {
  return api.post<{ data: CustomDesignRequest }>('/admin/custom-design-request', payload);
}

export function listCustomDesignRequests(): Promise<{ data: CustomDesignRequest[] }> {
  return api.get<{ data: CustomDesignRequest[] }>('/admin/custom-design-requests');
}

// ---- User preferences (tour states sync) ----

export function getUserPreferences(userId: string): Promise<{ data: Record<string, any> }> {
  return api.get<{ data: Record<string, any> }>(`/admin/users/${userId}/preferences`);
}

export function updateUserPreferences(
  userId: string,
  preferences: Record<string, any>,
): Promise<{ data: Record<string, any> }> {
  return api.patch<{ data: Record<string, any> }>(`/admin/users/${userId}/preferences`, { preferences });
}
