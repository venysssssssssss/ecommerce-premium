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
    <div className="w-full bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 text-sm text-amber-800 dark:text-amber-300">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
          <span>
            Seu endereço de e-mail <strong>{user.email}</strong> não foi verificado.
          </span>
        </div>
        <div className="flex items-center gap-4">
          {sent ? (
            <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="h-4 w-4" />
              E-mail de verificação enviado!
            </span>
          ) : error ? (
            <span className="text-red-500 font-medium">{error}</span>
          ) : null}

          <button
            onClick={handleResend}
            disabled={loading || cooldown > 0}
            className="flex items-center gap-1.5 px-3 py-1 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-medium rounded text-xs transition duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Mail className="h-3.5 w-3.5" />
            )}
            {cooldown > 0 ? `Aguarde ${cooldown}s` : 'Reenviar verificação'}
          </button>
        </div>
      </div>
    </div>
  );
}
