'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { loginFormSchema } from '@/lib/validations';
import { Eye, EyeOff, Loader2, LogIn, ShieldAlert, Clock } from 'lucide-react';
import { FastShoppingBrand } from '@fastshopping/ui';
import { Logo } from '@/components/brand/Logo';

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [failCount, setFailCount] = useState(0);
  const [lockUntil, setLockUntil] = useState<number | null>(null);
  const [countdown, setCountdown] = useState(0);

  const isLocked = lockUntil !== null && Date.now() < lockUntil;

  useEffect(() => {
    if (isAuthenticated) router.push('/');
  }, [isAuthenticated, router]);

  useEffect(() => {
    if (!lockUntil) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000));
      setCountdown(remaining);
      if (remaining <= 0) {
        setLockUntil(null);
        setCountdown(0);
        setError('');
      }
    }, 100);
    return () => clearInterval(interval);
  }, [lockUntil]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isLocked) {
      setError(`Muitas tentativas. Tente novamente em ${countdown}s.`);
      return;
    }
    const result = loginFormSchema.safeParse({ email, password });
    if (!result.success) {
      const firstError = result.error.errors[0];
      if (firstError) {
        setError(firstError.message);
        return;
      }
    }
    setError('');
    setLoading(true);
    try {
      await login(email.trim(), password);
      setFailCount(0);
      router.push('/');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao fazer login';
      const newCount = failCount + 1;
      setFailCount(newCount);
      if (newCount >= 5) {
        setLockUntil(Date.now() + 30_000);
        setCountdown(30);
        setError('Conta bloqueada temporariamente. Aguarde o timer abaixo.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  if (isAuthenticated) return null;

  return (
    <div className="min-h-screen bg-white text-ink-950">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(0,229,153,0.16),transparent_42%),linear-gradient(180deg,var(--white)_0%,var(--ink-50)_100%)]" />

      <main className="relative flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-[456px]">
          <div className="mb-8 text-center">
            <div className="mb-5 inline-flex rounded-[28px] border border-ink-200 bg-white px-5 py-4 shadow-md">
              <Logo size="lg" />
            </div>
            <p className="eyebrow">Painel Administrativo</p>
            <h1 className="mt-2 font-display text-[34px] font-extrabold tracking-[-0.05em] text-ink-950">
              Acesse sua operação
            </h1>
            <p className="mt-2 text-sm text-ink-500">
              Gestão direta, segura e pronta para vender mais.
            </p>
          </div>

          <section className="card-admin relative overflow-hidden p-7 sm:p-8" aria-label="Formulário de login">
            {loading && (
              <div className="absolute left-0 right-0 top-0 h-1 overflow-hidden">
                <div className="login-shimmer h-full w-full" />
              </div>
            )}

            {error && (
              <div
                id="login-error"
                className="mb-6 flex items-start gap-3 rounded-lg border border-[var(--danger)]/20 bg-[var(--danger-tint)] p-4 text-sm text-[var(--danger)]"
                role="alert"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {isLocked && countdown > 0 && (
              <div className="mb-6 flex flex-col items-center gap-2 rounded-lg border border-[#E08A1E]/25 bg-[#FFF4E5] py-4 text-[#A66A00]" role="status">
                <Clock className="h-6 w-6 countdown-pulse" strokeWidth={1.6} aria-hidden="true" />
                <span className="font-mono text-2xl font-bold countdown-pulse">{countdown}s</span>
                <span className="text-xs">Conta temporariamente bloqueada</span>
                <div className="mt-1 h-1.5 w-32 overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-[#E08A1E] transition-all duration-100"
                    style={{ width: `${(countdown / 30) * 100}%` }}
                  />
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-ink-700">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(''); }}
                  autoComplete="email"
                  autoFocus
                  className="input-admin w-full"
                  placeholder="admin@fastshopping.com.br"
                  disabled={loading || isLocked}
                  aria-describedby={error ? 'login-error' : undefined}
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-ink-700">
                  Senha
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(''); }}
                    autoComplete="current-password"
                    className="input-admin w-full pr-11"
                    placeholder="Sua senha"
                    disabled={loading || isLocked}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink-400 transition-colors hover:text-ink-950"
                    tabIndex={-1}
                    aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" strokeWidth={1.6} /> : <Eye className="h-4 w-4" strokeWidth={1.6} />}
                  </button>
                </div>
              </div>

              {failCount > 0 && failCount < 5 && !isLocked && (
                <p className="text-center text-xs text-[#A66A00]">
                  {5 - failCount} tentativa(s) restante(s) antes do bloqueio
                </p>
              )}

              <button
                type="submit"
                disabled={loading || isLocked}
                className="btn-primary flex w-full items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                    Entrando...
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" strokeWidth={1.6} />
                    Entrar
                  </>
                )}
              </button>
            </form>

            <div className="mt-5 text-center">
              <Link href="/login/forgot" className="text-sm font-medium text-ink-500 transition-colors hover:text-green-700">
                Esqueceu sua senha?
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
