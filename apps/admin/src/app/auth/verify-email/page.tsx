'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthShell, FormBanner } from '@fastshopping/ui';
import { AdminBrand } from '../../login/_brand';
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { useAuth } from '@/lib/auth';

function VerifyEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const { refreshSession } = useAuth();

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setErrorMsg('Token de verificação ausente na URL.');
      return;
    }

    let isMounted = true;

    async function verify() {
      try {
        const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
        const res = await fetch(`${API_BASE}/auth/verify-email`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({ token }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.detail || errData.message || 'Token inválido ou expirado');
        }

        if (isMounted) {
          setStatus('success');
          // Update user verified state in localStorage if logged in
          const storedUser = localStorage.getItem('fastshopping_admin_user');
          if (storedUser) {
            try {
              const parsed = JSON.parse(storedUser);
              parsed.email_verified_at = new Date().toISOString();
              localStorage.setItem('fastshopping_admin_user', JSON.stringify(parsed));
            } catch {}
          }
          // Attempt to refresh session context
          try {
            await refreshSession();
          } catch {}
          
          setTimeout(() => {
            router.push('/');
          }, 3000);
        }
      } catch (err: any) {
        if (isMounted) {
          setStatus('error');
          setErrorMsg(err.message || 'Ocorreu um erro ao verificar o e-mail.');
        }
      }
    }

    verify();

    return () => {
      isMounted = false;
    };
  }, [token, router, refreshSession]);

  return (
    <div className="text-center py-6">
      {status === 'loading' && (
        <div className="flex flex-col items-center justify-center space-y-4">
          <Loader2 className="h-10 w-10 text-emerald-500 animate-spin" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Verificando seu endereço de e-mail...
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Aguarde enquanto validamos seu token de segurança.
          </p>
        </div>
      )}

      {status === 'success' && (
        <div className="flex flex-col items-center justify-center space-y-4">
          <CheckCircle2 className="h-12 w-12 text-emerald-500" />
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            E-mail Verificado com Sucesso!
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 max-w-sm">
            Sua conta está totalmente ativa. Redirecionando você para o painel em instantes...
          </p>
          <FormBanner variant="success">Sucesso! Loja pronta para uso.</FormBanner>
        </div>
      )}

      {status === 'error' && (
        <div className="flex flex-col items-center justify-center space-y-4">
          <XCircle className="h-12 w-12 text-red-500" />
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Falha na Verificação de E-mail
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 max-w-sm mb-2">
            Não conseguimos verificar seu e-mail. O token pode ser inválido, já ter sido utilizado ou ter expirado.
          </p>
          {errorMsg && <FormBanner variant="error">{errorMsg}</FormBanner>}
          <div className="pt-4 flex flex-col gap-2 w-full">
            <button
              onClick={() => router.push('/')}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded transition duration-150 text-sm"
            >
              Ir para o Painel
            </button>
            <button
              onClick={() => router.push('/login')}
              className="w-full py-2 border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium rounded transition duration-150 text-sm"
            >
              Fazer Login
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthShell brand={<AdminBrand />}>
      <Suspense fallback={
        <div className="flex flex-col items-center justify-center py-8 space-y-4">
          <Loader2 className="h-8 w-8 text-emerald-500 animate-spin" />
          <p className="text-sm text-gray-500">Iniciando fluxo de verificação...</p>
        </div>
      }>
        <VerifyEmailForm />
      </Suspense>
    </AuthShell>
  );
}
