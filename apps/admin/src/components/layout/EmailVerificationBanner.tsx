'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { Mail, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';

export function EmailVerificationBanner() {
  const { user, token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);

  if (!user || user.email_verified_at) {
    return null;
  }

  const handleResend = async () => {
    if (loading || cooldown > 0) return;
    setLoading(true);
    setError('');
    setSent(false);

    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
      const res = await fetch(`${API_BASE}/auth/resend-verification`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ email: user.email }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || errData.message || 'Erro ao reenviar verificação');
      }

      setSent(true);
      setCooldown(60);
      const interval = setInterval(() => {
        setCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err: any) {
      setError(err.message || 'Falha ao reenviar e-mail');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-content mx-auto w-full px-4 pt-4 md:px-6">
      <div className="email-verification-banner grid grid-cols-[auto,1fr] items-center gap-x-3 gap-y-3 rounded-xl border border-amber-500/20 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-sm sm:grid-cols-[auto,1fr,auto]">
        <div className="email-verification-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
        </div>
        <div className="min-w-0">
          <span className="email-verification-title block leading-snug text-amber-950">
            Seu endereço de e-mail <strong>{user.email}</strong> não foi verificado.
          </span>
          <span className="email-verification-copy mt-0.5 block text-xs text-amber-700">
            Confirme para liberar todos os avisos e recursos da conta.
          </span>
        </div>
        <div className="col-span-2 flex w-full flex-col gap-2 sm:col-span-1 sm:w-auto sm:flex-row sm:items-center sm:justify-end sm:gap-3">
          {sent ? (
            <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium sm:whitespace-nowrap">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              E-mail de verificação enviado!
            </span>
          ) : error ? (
            <span className="font-medium text-red-500 sm:whitespace-nowrap">{error}</span>
          ) : null}

          <button
            onClick={handleResend}
            disabled={loading || cooldown > 0}
            className="flex min-h-10 w-full justify-center sm:w-auto items-center gap-1.5 rounded-lg bg-amber-500 px-3 text-xs font-semibold text-white transition duration-150 hover:bg-amber-600 active:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50 sm:whitespace-nowrap"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
            ) : (
              <Mail className="h-3.5 w-3.5 shrink-0" />
            )}
            {cooldown > 0 ? `Aguarde ${cooldown}s` : 'Reenviar verificação'}
          </button>
        </div>
      </div>
    </div>
  );
}
