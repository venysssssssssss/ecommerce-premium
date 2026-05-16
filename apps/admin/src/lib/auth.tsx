'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  is_admin: boolean;
  is_active: boolean;
  stores?: { id: string; name: string; slug: string }[];
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const AUTH_TOKEN_KEY = 'thuram_admin_token';
const AUTH_USER_KEY = 'thuram_admin_user';
const AUTH_STORE_SLUG_KEY = 'thuram_admin_store_slug';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

async function unauthFetch(path: string, body: Record<string, unknown>) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Erro na requisição' }));
    throw new Error(err.detail || 'Credenciais inválidas');
  }
  return res.json();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const storedToken = localStorage.getItem(AUTH_TOKEN_KEY);
    const storedUser = localStorage.getItem(AUTH_USER_KEY);
    if (storedToken && storedUser) {
      try {
        setToken(storedToken);
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
        localStorage.removeItem(AUTH_STORE_SLUG_KEY);
      }
    }
    setLoading(false);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await unauthFetch('/auth/login', { email, password });

    // Auto-resolve available stores
    let stores: { id: string; name: string; slug: string }[] = [];
    try {
      const storesRes = await fetch(`${API_BASE}/admin/stores`, {
        headers: { Authorization: `Bearer ${data.access_token}` },
      });
      if (storesRes.ok) {
        const storesData = await storesRes.json();
        stores = storesData?.data || [];
        if (stores.length > 0) {
          localStorage.setItem(AUTH_STORE_SLUG_KEY, stores[0].slug || stores[0].id);
        }
      }
    } catch {
      // Non-blocking
    }

    const loggedUser: User = {
      id: data.user.id,
      name: data.user.name,
      email: data.user.email,
      role: data.user.role || 'customer',
      is_admin: data.user.is_admin || false,
      is_active: data.user.is_active ?? true,
      stores,
    };

    localStorage.setItem(AUTH_TOKEN_KEY, data.access_token);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(loggedUser));
    setToken(data.access_token);
    setUser(loggedUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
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
      isAuthenticated: !!token && !!user,
    }),
    [user, token, loading, login, logout],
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
