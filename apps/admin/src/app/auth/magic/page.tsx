'use client';

import { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

function MagicForwarder() {
  const params = useSearchParams();
  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      window.location.replace('/admin/login?error=magic_invalid');
      return;
    }
    // Backend verifies + redirects to /auth/callback with tokens in the fragment.
    window.location.href = `${API_BASE}/auth/magic-link/verify?flow=admin&token=${encodeURIComponent(token)}`;
  }, [params]);
  return null;
}

export default function MagicPage() {
  return (
    <Suspense fallback={null}>
      <main style={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}><p>Validando link…</p></main>
      <MagicForwarder />
    </Suspense>
  );
}
