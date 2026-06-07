'use client';

import { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

function MagicForwarder() {
  const params = useSearchParams();
  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      window.location.replace('/login?error=magic_invalid');
      return;
    }
    window.location.href = `${API_BASE}/auth/magic-link/verify?flow=storefront&token=${encodeURIComponent(token)}`;
  }, [params]);
  return null;
}

export default function MagicPage() {
  return (
    <Suspense fallback={null}>
      <main className="wrap min-h-[60vh] flex items-center justify-center py-16"><p className="text-sm text-mute">Validando link…</p></main>
      <MagicForwarder />
    </Suspense>
  );
}
