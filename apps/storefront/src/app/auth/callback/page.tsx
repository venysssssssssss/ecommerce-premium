'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/auth-store';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

/** Receives OAuth/magic-link tokens in the URL fragment, fetches the user
 *  profile, and hydrates the auth store. */
export default function AuthCallbackPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [error, setError] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const access = params.get('access_token');
    if (!access) {
      setError(true);
      return;
    }
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/me`, {
          headers: { Authorization: `Bearer ${access}` },
        });
        if (!res.ok) throw new Error('me failed');
        const me = await res.json();
        setAuth(access, {
          id: me.id, name: me.name, email: me.email,
          role: me.role, is_admin: me.is_admin, is_active: me.is_active,
        });
        router.replace('/minha-conta');
      } catch {
        setError(true);
      }
    })();
  }, [router, setAuth]);

  return (
    <main className="wrap min-h-[60vh] flex items-center justify-center py-16">
      {error ? (
        <p className="text-sm text-mute">Não foi possível concluir o login. <a className="text-accent" href="/login">Voltar</a></p>
      ) : (
        <p className="text-sm text-mute">Entrando…</p>
      )}
    </main>
  );
}
