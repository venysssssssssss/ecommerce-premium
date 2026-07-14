'use client';

import { isStaffRole } from '@/lib/rbac';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

interface StoreInfo {
  id: string;
  name: string;
  slug: string;
  tenant_id?: string;
}

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  is_admin: boolean;
  is_active: boolean;
  email_verified_at?: string | null;
  avatar_url?: string | null;
  stores?: StoreInfo[];
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const AUTH_TOKEN_KEY = 'fastshopping_admin_token';
const AUTH_REFRESH_KEY = 'fastshopping_admin_refresh_token';
const AUTH_USER_KEY = 'fastshopping_admin_user';
const AUTH_STORE_SLUG_KEY = 'fastshopping_admin_store_slug';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

async function authFetch(path: string, init?: RequestInit) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...(init?.headers as Record<string, string>),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    // API errors may serialize `detail` as a string OR a structured object
    // `{ error, message, details }`. Unwrap to a human message either way.
    const detail = (err as { detail?: unknown }).detail;
    const msg =
      (typeof detail === 'string' ? detail : (detail as { message?: string })?.message) ||
      (err as { message?: string }).message ||
      'Erro na requisição';
    throw new Error(msg);
  }
  return res.json();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const persistSession = useCallback(
    (accessToken: string, refreshToken: string, loggedUser: User, stores: StoreInfo[]) => {
      const userWithStores = { ...loggedUser, stores };
      localStorage.setItem(AUTH_TOKEN_KEY, accessToken);
      localStorage.setItem(AUTH_REFRESH_KEY, refreshToken);
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(userWithStores));
      if (stores.length > 0 && !localStorage.getItem(AUTH_STORE_SLUG_KEY)) {
        localStorage.setItem(AUTH_STORE_SLUG_KEY, stores[0].slug);
      }
      setToken(accessToken);
      setUser(userWithStores);
    },
    [],
  );

  const refreshSession = useCallback(async () => {
    const storedRefresh = localStorage.getItem(AUTH_REFRESH_KEY);
    if (!storedRefresh) {
      throw new Error('No refresh token');
    }
    const data = await authFetch('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: storedRefresh }),
    });
    const stores: StoreInfo[] = data.user.stores || [];
    persistSession(data.access_token, data.refresh_token, data.user, stores);
  }, [persistSession]);

  const validateSession = useCallback(async () => {
    const storedToken = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!storedToken) {
      setLoading(false);
      return;
    }

    try {
      const me = await fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${storedToken}` },
      });
      if (me.ok) {
        const data = await me.json();
        const stores: StoreInfo[] = (data.stores || []).map((s: StoreInfo) => ({
          id: s.id,
          name: s.name,
          slug: s.slug,
          tenant_id: s.tenant_id,
        }));
        const loggedUser: User = {
          id: data.id,
          name: data.name,
          email: data.email,
          role: data.role,
          is_admin: data.is_admin,
          is_active: data.is_active,
          email_verified_at: data.email_verified_at,
          avatar_url: data.avatar_url,
          stores,
        };
        setToken(storedToken);
        setUser(loggedUser);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(loggedUser));
        if (stores.length > 0 && !localStorage.getItem(AUTH_STORE_SLUG_KEY)) {
          localStorage.setItem(AUTH_STORE_SLUG_KEY, stores[0].slug);
        }
      } else if (me.status === 401) {
        try {
          await refreshSession();
        } catch {
          localStorage.removeItem(AUTH_TOKEN_KEY);
          localStorage.removeItem(AUTH_REFRESH_KEY);
          localStorage.removeItem(AUTH_USER_KEY);
          localStorage.removeItem(AUTH_STORE_SLUG_KEY);
          router.push('/login');
        }
      }
    } catch {
      // offline — keep cached user
      const storedUser = localStorage.getItem(AUTH_USER_KEY);
      if (storedUser) {
        try {
          setToken(storedToken);
          setUser(JSON.parse(storedUser));
        } catch {
          localStorage.clear();
        }
      }
    } finally {
      setLoading(false);
    }
  }, [refreshSession, router]);

  useEffect(() => {
    validateSession();
  }, [validateSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await authFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      if (!data.user.is_admin && !isStaffRole(data.user.role)) {
        throw new Error('Acesso restrito à equipe administrativa');
      }

      const storesRes = await fetch(`${API_BASE}/admin/stores`, {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      let stores: StoreInfo[] = [];
      if (storesRes.ok) {
        const storesData = await storesRes.json();
        stores = storesData?.data || [];
        if (stores.length > 0) {
          localStorage.setItem(AUTH_STORE_SLUG_KEY, stores[0].slug);
        }
      }

      persistSession(data.access_token, data.refresh_token, data.user, stores);
    },
    [persistSession],
  );

  const logout = useCallback(async () => {
    const refresh = localStorage.getItem(AUTH_REFRESH_KEY);
    const access = localStorage.getItem(AUTH_TOKEN_KEY);
    try {
      if (access) {
        await fetch(`${API_BASE}/auth/logout`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${access}`,
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify(refresh ? { refresh_token: refresh } : {}),
        });
      }
    } catch {
      // ignore
    }
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_REFRESH_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    localStorage.removeItem(AUTH_STORE_SLUG_KEY);
    setToken(null);
    setUser(null);
    router.push('/login');
  }, [router]);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      login,
      logout,
      refreshSession,
      isAuthenticated: !!token && !!user,
    }),
    [user, token, loading, login, logout, refreshSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function getStoredStoreSlug(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(AUTH_STORE_SLUG_KEY);
}
