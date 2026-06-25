'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const AUTH_TOKEN_KEY = 'fastshopping_admin_token';
const AUTH_REFRESH_KEY = 'fastshopping_admin_refresh_token';

/** Receives OAuth/magic-link tokens in the URL fragment and persists them. */
export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState(false);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    const params = new URLSearchParams(hash);
    const access = params.get('access_token');
    const refresh = params.get('refresh_token');
    if (!access) {
      setError(true);
      return;
    }
    try {
      localStorage.setItem(AUTH_TOKEN_KEY, access);
      if (refresh) localStorage.setItem(AUTH_REFRESH_KEY, refresh);
    } catch { /* noop */ }
    // Clear fragment, then hard-route so AuthProvider re-validates the session.
    window.location.replace('/admin/');
  }, [router]);

  return (
    <main style={{ display: 'grid', placeItems: 'center', minHeight: '60vh', textAlign: 'center' }}>
      <div>
        {error ? (
          <p>Não foi possível concluir o login. <a className="link" href="/login">Voltar</a></p>
        ) : (
          <p>Entrando…</p>
        )}
      </div>
    </main>
  );
}
