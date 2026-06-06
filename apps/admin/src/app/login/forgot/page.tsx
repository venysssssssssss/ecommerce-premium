'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { ArrowLeft, Loader2, Mail, CheckCircle } from 'lucide-react';
import { FastShoppingBrand } from '@fastshopping/ui';
import { Logo } from '@/components/brand/Logo';
import { z } from 'zod';

const forgotSchema = z.object({
  email: z.string().email('Email inválido'),
});

export default function ForgotPasswordPage() {
  const emailRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [showCheck, setShowCheck] = useState(false);

  // ── Auto-focus email ──
  useEffect(() => {
    emailRef.current?.focus();
  }, []);

  // ── Trigger check animation after sent state ──
  useEffect(() => {
    if (sent) {
      const t = requestAnimationFrame(() => {
        requestAnimationFrame(() => setShowCheck(true));
      });
      return () => cancelAnimationFrame(t);
    }
  }, [sent]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const result = forgotSchema.safeParse({ email });
    if (!result.success) {
      setError(result.error.errors[0]?.message || 'Email inválido');
      return;
    }

    setError('');
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
    } catch {
      // Always show success to avoid email enumeration
    } finally {
      setLoading(false);
      setSent(true);
    }
  }

  // ── Sent state ──
  if (sent) {
    return (
      <div className="min-h-screen bg-white text-ink-950">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(0,229,153,0.16),transparent_42%),linear-gradient(180deg,var(--white)_0%,var(--ink-50)_100%)]" />

        <main className="relative flex min-h-screen items-center justify-center px-4 py-10">
          <div className="w-full max-w-[456px]">
            {/* Logo */}
            <div className="mb-8 text-center">
              <div className="mb-5 inline-flex rounded-[28px] border border-ink-200 bg-white px-5 py-4 shadow-md">
                <Logo size="lg" />
              </div>
            </div>

            {/* Success card */}
            <section className="card-admin p-8 text-center">
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-50">
                <CheckCircle
                  className={`h-10 w-10 text-green-700 transition-all duration-500 ${
                    showCheck ? 'animate-checkPop' : 'scale-0 opacity-0'
                  }`}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
              </div>

              <h1 className="mb-2 font-display text-2xl font-bold text-ink-950">Email enviado!</h1>
              <p className="mb-8 text-sm text-ink-500 leading-relaxed">
                Se o email{' '}
                <span className="font-medium text-ink-700">{email}</span>{' '}
                estiver cadastrado, você receberá um link para redefinir sua senha.
                Verifique sua caixa de entrada e a pasta de spam.
              </p>

              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-ink-200 px-5 py-2.5 text-sm font-semibold text-ink-700 transition-all hover:border-ink-950 hover:text-ink-950"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
                Voltar ao login
              </Link>
            </section>

            <p className="mt-6 text-center text-xs text-ink-400">
              {FastShoppingBrand.name} &copy; 2026 — Plataforma de e-commerce
            </p>
          </div>
        </main>
      </div>
    );
  }

  // ── Form state ──
  return (
    <div className="min-h-screen bg-white text-ink-950">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(0,229,153,0.16),transparent_42%),linear-gradient(180deg,var(--white)_0%,var(--ink-50)_100%)]" />

      <main className="relative flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-[456px]">
          {/* Logo */}
          <div className="mb-8 text-center">
            <div className="mb-5 inline-flex rounded-[28px] border border-ink-200 bg-white px-5 py-4 shadow-md">
              <Logo size="lg" />
            </div>
          </div>

          {/* Header */}
          <div className="mb-6 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-green-50">
              <Mail className="h-8 w-8 text-green-700" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold text-ink-950">Esqueceu sua senha?</h1>
            <p className="mt-1 text-sm text-ink-500">
              Informe seu email para receber o link de redefinição
            </p>
          </div>

          {/* Form card */}
          <section className="card-admin p-7 sm:p-8" aria-label="Recuperação de senha">
            {error && (
              <div
                className="mb-6 rounded-lg border border-[var(--danger)]/20 bg-[var(--danger-tint)] p-4 text-sm text-[var(--danger)] animate-slideUp"
                role="alert"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div>
                <label htmlFor="forgot-email" className="label-field">
                  Email
                </label>
                <input
                  ref={emailRef}
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(''); }}
                  autoComplete="email"
                  className="input-admin w-full"
                  placeholder="admin@fastshopping.com.br"
                  disabled={loading}
                />
              </div>

              <button
                type="submit"
                disabled={loading || !email.trim()}
                className="btn-primary flex w-full items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                    Enviando...
                  </>
                ) : (
                  <>
                    <Mail className="h-4 w-4" strokeWidth={1.6} />
                    Enviar link de redefinição
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 border-t border-ink-100 pt-4 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 text-sm font-medium text-ink-500 transition-colors hover:text-green-700"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.6} />
                Voltar ao login
              </Link>
            </div>
          </section>

          <p className="mt-6 text-center text-xs text-ink-400">
            {FastShoppingBrand.name} &copy; 2026 — Plataforma de e-commerce
          </p>
        </div>
      </main>
    </div>
  );
}
