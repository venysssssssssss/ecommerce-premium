const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('thuram_admin_token');
}

function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('thuram_admin_refresh_token');
}

function getStoreSlug(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('thuram_admin_store_slug');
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

async function tryRefreshToken(): Promise<boolean> {
  const refresh = getRefreshToken();
  if (!refresh) return false;
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    localStorage.setItem('thuram_admin_token', data.access_token);
    localStorage.setItem('thuram_admin_refresh_token', data.refresh_token);
    localStorage.setItem('thuram_admin_user', JSON.stringify(data.user));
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

  if (response.status === 401 && !_retry) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return apiRequest<T>(endpoint, { headers: optionHeaders, ...rest, _retry: true });
    }
    localStorage.removeItem('thuram_admin_token');
    localStorage.removeItem('thuram_admin_refresh_token');
    localStorage.removeItem('thuram_admin_user');
    if (typeof window !== 'undefined') {
      window.location.href = '/admin/login';
    }
    throw new Error('Sessão expirada. Faça login novamente.');
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Erro na requisição' }));
    throw new Error(error.message || error.detail || `Erro ${response.status}`);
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
