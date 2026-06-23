import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from './api';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  is_admin: boolean;
  is_active: boolean;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;

  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, phone?: string, whatsappOptIn?: boolean) => Promise<void>;
  logout: () => void;
  setAuth: (token: string, user: User) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,

      login: async (email, password) => {
        const res = await api.post<{ access_token: string; token_type: string; user: User }>(
          '/auth/login',
          { email, password, scope: 'storefront' }
        );
        set({
          token: res.access_token,
          user: res.user,
          isAuthenticated: true,
        });
      },

      register: async (name, email, password, phone, whatsappOptIn = false) => {
        const res = await api.post<{ access_token: string; token_type: string; user: User }>(
          '/auth/register',
          { name, email, password, phone: phone || '', whatsapp_opt_in: whatsappOptIn }
        );
        set({
          token: res.access_token,
          user: res.user,
          isAuthenticated: true,
        });
      },

      logout: () => {
        set({ token: null, user: null, isAuthenticated: false });
      },

      setAuth: (token, user) => {
        set({ token, user, isAuthenticated: true });
      },
    }),
    {
      name: 'fastshopping-auth',
      partialize: (state) => ({
        token: state.token,
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
