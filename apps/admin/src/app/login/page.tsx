'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { loginFormSchema } from '@/lib/validations';
import { Eye, EyeOff, Loader2, LogIn, ShieldAlert, Clock } from 'lucide-react';
import { FastShoppingBrand } from '@fastshopping/ui';
import { Logo } from '@/components/brand/Logo';

const REMEMBER_EMAIL_KEY = 'thuram_admin_remember_email';
const LOCKOUT_DURATION = 30_000; // 30 seconds
const MAX_FAILS = 5;

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const router = useRouter();
  const emailRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [failCount, setFailCount] = useState(0);
  const [lockUntil, setLockUntil] = useState<number | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [rememberMe, setRememberMe] = useState(false);
  const [rateLimited, setRateLimited] = useState<number | null>(null); // 429 retry-after seconds
  const [shakingField, setShakingField] = useState<'email' | 'password' | null>(null);
  const [entered, setEntered] = useState(false);

  const isLocked = lockUntil !== null && Date.now() < lockUntil;

  // ── Entrance animation trigger ──
  useEffect(() => {
    const t = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(t);
  }, []);

  // ── Redirect if already authenticated ──
  useEffect(() => {
    if (isAuthenticated) router.push('/');
  }, [isAuthenticated, router]);

  // ── Load remembered email ──
  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_EMAIL_KEY);
      if (saved) {
        setEmail(saved);
        setRememberMe(true);
      }
    } catch {
      // localStorage unavailable
    }
  }, []);

  // ── Auto-focus email on mount ──
  useEffect(() => {
    emailRef.current?.focus();
  }, []);

  // ── Countdown timer for lockout ──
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

  // ── Rate-limit countdown ──
  useEffect(() => {
    if (rateLimited === null || rateLimited <= 0) return;
    const interval = setInterval(() => {
      setRateLimited((prev) => {
        if (prev === null || prev <= 1) return null;
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [rateLimited]);

  // ── Persist remembered email ──
  const toggleRememberMe = useCallback(() => {
    setRememberMe((prev) => {
      const next = !prev;
      try {
        if (next) {
          localStorage.setItem(REMEMBER_EMAIL_KEY, email);
        } else {
          localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
      } catch {
        // localStorage unavailable
      }
      return next;
    });
  }, [email]);

  // ── Handle email change ──
  const handleEmailChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setEmail(e.target.value);
      setError('');
      setShakingField(null);
      if (rememberMe) {
        try {
          localStorage.setItem(REMEMBER_EMAIL_KEY, e.target.value);
        } catch {
          // localStorage unavailable
        }
      }
    },
    [rememberMe],
  );

  // ── Handle password change ──
  const handlePasswordChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
    setError('');
    setShakingField(null);
  }, []);

  // ── Submit ──
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (isLocked) {
      setError(`Muitas tentativas. Tente novamente em ${countdown}s.`);
      return;
    }

    if (rateLimited !== null) {
      setError(`Muitas requisições. Aguarde ${rateLimited}s para tentar novamente.`);
      return;
    }

    const result = loginFormSchema.safeParse({ email, password });
    if (!result.success) {
      const firstError = result.error.errors[0];
      if (firstError) {
        setError(firstError.message);
        // Determine which field to shake
        if (firstError.path.includes('email')) {
          setShakingField('email');
          emailRef.current?.focus();
        } else {
          setShakingField('password');
        }
      }
      return;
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

      if (newCount >= MAX_FAILS) {
        setLockUntil(Date.now() + LOCKOUT_DURATION);
        setCountdown(LOCKOUT_DURATION / 1000);
        setError('Conta bloqueada temporariamente. Aguarde o timer abaixo.');
      } else {
        setError(msg);
      }
      setShakingField('password');
    } finally {
      setLoading(false);
    }
  }

  if (isAuthenticated) return null;

  // ── Countdown ring calculation ──
  const lockoutTotal = LOCKOUT_DURATION / 1000; // 30s
  const lockoutProgress = isLocked ? (countdown / lockoutTotal) : 0;
  const ringCircumference = 2 * Math.PI * 40; // r=40
  const ringDashOffset = ringCircumference * (1 - lockoutProgress);

  return (
    <div className="min-h-screen bg-white text-ink-950">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(0,229,153,0.16),transparent_42%),linear-gradient(180deg,var(--white)_0%,var(--ink-50)_100%)]" />

      <main className="relative flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-[456px]">
          {/* ── Logo + headline with entrance animation ── */}
          <div
            className={`mb-8 text-center transition-all duration-300 ${
              entered ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
            }`}
          >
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

          {/* ── Form card with slide-up entrance ── */}
          <section
            className={`card-admin relative overflow-hidden p-7 sm:p-8 transition-all duration-400 ease-out ${
              entered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
            aria-label="Formulário de login"
            style={{ transitionDelay: '150ms' }}
          >
            {loading && (
              <div className="absolute left-0 right-0 top-0 h-1 overflow-hidden">
                <div className="login-shimmer h-full w-full" />
              </div>
            )}

            {/* ── Error banner ── */}
            {error && (
              <div
                id="login-error"
                className="mb-6 flex items-start gap-3 rounded-lg border border-[var(--danger)]/20 bg-[var(--danger-tint)] p-4 text-sm text-[var(--danger)] animate-slideUp"
                role="alert"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* ── Lockout countdown ring ── */}
            {isLocked && countdown > 0 && (
              <div
                className="mb-6 flex flex-col items-center gap-3 rounded-lg border border-[var(--warning)]/25 bg-[var(--warning-tint)] py-6"
                role="status"
                aria-label="Conta temporariamente bloqueada"
              >
                <div className="relative inline-flex items-center justify-center">
                  <svg className="h-24 w-24 -rotate-90" viewBox="0 0 104 104" aria-hidden="true">
                    {/* Background ring */}
                    <circle
                      cx="52" cy="52" r="40"
                      fill="none"
                      stroke="var(--ink-200)"
                      strokeWidth="6"
                    />
                    {/* Progress ring */}
                    <circle
                      cx="52" cy="52" r="40"
                      fill="none"
                      stroke="var(--warning)"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringDashOffset}
                      className="transition-all duration-100"
                    />
                  </svg>
                  <span className="absolute font-mono text-2xl font-bold text-[var(--warning)] countdown-pulse">
                    {countdown}s
                  </span>
                </div>
                <div className="text-center">
                  <Clock className="mx-auto mb-1 h-5 w-5 text-[var(--warning)]" strokeWidth={1.6} aria-hidden="true" />
                  <span className="text-sm font-medium text-[#A66A00]">Conta temporariamente bloqueada</span>
                </div>
              </div>
            )}

            {/* ── Rate-limit warning ── */}
            {rateLimited !== null && !isLocked && (
              <div
                className="mb-6 flex items-center gap-3 rounded-lg border border-[var(--warning)]/25 bg-[var(--warning-tint)] p-4 text-sm text-[#A66A00] animate-slideUp"
                role="alert"
              >
                <Clock className="h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                <span>Muitas requisições. Aguarde <strong>{rateLimited}s</strong> para tentar novamente.</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {/* ── Email ── */}
              <div>
                <label htmlFor="email" className="label-field">
                  Email
                </label>
                <input
                  ref={emailRef}
                  id="email"
                  type="email"
                  value={email}
                  onChange={handleEmailChange}
                  autoComplete="email"
                  className={`input-admin w-full ${shakingField === 'email' ? 'animate-shakeX border-[var(--danger)]' : ''}`}
                  placeholder="admin@fastshopping.com.br"
                  disabled={loading || isLocked}
                  tabIndex={1}
                  aria-describedby={error ? 'login-error' : undefined}
                />
              </div>

              {/* ── Password ── */}
              <div>
                <label htmlFor="password" className="label-field">
                  Senha
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={handlePasswordChange}
                    autoComplete="current-password"
                    className={`input-admin w-full pr-11 ${shakingField === 'password' ? 'animate-shakeX border-[var(--danger)]' : ''}`}
                    placeholder="Sua senha"
                    disabled={loading || isLocked}
                    tabIndex={2}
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

              {/* ── Remember me + remaining attempts ── */}
              <div className="flex items-center justify-between">
                <label className="flex cursor-pointer items-center gap-2 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={toggleRememberMe}
                    className="h-4 w-4 rounded border-ink-300 text-accent focus:ring-accent"
                    tabIndex={3}
                  />
                  <span className="text-sm text-ink-500">Lembrar-me</span>
                </label>

                {failCount > 0 && failCount < MAX_FAILS && !isLocked && (
                  <span className="text-xs text-[#A66A00]">
                    {MAX_FAILS - failCount} tentativa(s) restante(s)
                  </span>
                )}
              </div>

              {/* ── Submit ── */}
              <button
                type="submit"
                disabled={loading || isLocked || rateLimited !== null}
                className="btn-primary flex w-full items-center justify-center gap-2"
                tabIndex={4}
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
              <Link href="/login/forgot" className="text-sm font-medium text-ink-500 transition-colors hover:text-green-700" tabIndex={5}>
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
