'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

/**
 * Cadastro foi unificado na tela de login com toggle Entrar/Criar conta.
 * Mantemos a rota /cadastro como deep-link → /login?mode=register (preserva ?next).
 */
function CadastroRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const next = searchParams.get('next');
    const qs = new URLSearchParams({ mode: 'register' });
    if (next) qs.set('next', next);
    router.replace(`/login?${qs.toString()}`);
  }, [router, searchParams]);

  return null;
}

export default function CadastroPage() {
  return (
    <Suspense fallback={null}>
      <CadastroRedirect />
    </Suspense>
  );
}
