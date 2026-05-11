const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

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

async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(endpoint, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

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
      headers: {}, // Let browser set Content-Type with boundary
      body: formData,
    }),
};
