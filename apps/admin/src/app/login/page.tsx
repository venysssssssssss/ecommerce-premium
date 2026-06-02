'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { loginFormSchema } from '@/lib/validations';
import { Eye, EyeOff, Loader2, LogIn, ShieldAlert, Clock } from 'lucide-react';
import { FastShoppingBrand } from '@fastshopping/ui';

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

  // Countdown timer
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

  if (isAuthenticated) {
    router.push('/');
    return null;
  }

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
        setLockUntil(Date.now() + 30_000); // 30s lockout
        setCountdown(30);
        setError('Conta bloqueada temporariamente. Aguarde o timer abaixo.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 p-4">
      {/* Background pattern */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-20%,rgba(59,130,246,0.15),transparent_70%)]" />

      <div className="relative w-full max-w-md">
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#6C5CE7] shadow-lg shadow-[#6C5CE7]/20 mb-4 text-3xl">
            {FastShoppingBrand.logoIcon}
          </div>
          <h1 className="text-2xl font-bold text-white">{FastShoppingBrand.name}</h1>
          <p className="text-gray-400 text-sm mt-1">Painel Administrativo</p>
        </div>

        {/* Card */}
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl p-8">
          {/* Shimmer loading bar at top */}
          {loading && (
            <div className="absolute top-0 left-0 right-0 h-1 rounded-t-2xl overflow-hidden">
              <div className="login-shimmer h-full w-full" />
            </div>
          )}

          {error && (
            <div
              className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm flex items-start gap-3"
              role="alert"
            >
              <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Lockout countdown */}
          {isLocked && countdown > 0 && (
            <div className="mb-6 flex flex-col items-center gap-2 py-4 bg-amber-500/5 border border-amber-500/20 rounded-xl" role="status">
              <Clock className="w-6 h-6 text-amber-400 countdown-pulse" aria-hidden="true" />
              <span className="text-2xl font-mono font-bold text-amber-400 countdown-pulse">
                {countdown}s
              </span>
              <span className="text-xs text-amber-400/70">Conta temporariamente bloqueada</span>
              <div className="w-32 h-1.5 bg-amber-500/10 rounded-full overflow-hidden mt-1">
                <div
                  className="h-full bg-amber-400 rounded-full transition-all duration-100"
                  style={{ width: `${(countdown / 30) * 100}%` }}
                />
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-300 mb-1.5">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(''); }}
                autoComplete="email"
                autoFocus
                className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-50"
                placeholder="admin@fastshopping.com.br"
                disabled={loading || isLocked}
                aria-describedby={error ? 'login-error' : undefined}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-300 mb-1.5">
                Senha
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(''); }}
                  autoComplete="current-password"
                  className="w-full px-4 py-2.5 pr-11 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition disabled:opacity-50"
                  placeholder="Sua senha"
                  disabled={loading || isLocked}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition"
                  tabIndex={-1}
                  aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Fail attempt counter */}
            {failCount > 0 && failCount < 5 && !isLocked && (
              <p className="text-xs text-amber-400/70 text-center">
                {5 - failCount} tentativa(s) restante(s) antes do bloqueio
              </p>
            )}

            <button
              type="submit"
              disabled={loading || isLocked}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#6C5CE7] hover:bg-[#5b4ec2] disabled:bg-[#6C5CE7]/50 disabled:cursor-not-allowed text-white rounded-xl font-medium transition-all hover:shadow-lg hover:shadow-[#6C5CE7]/20 active:scale-[0.98]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Entrando...
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  Entrar
                </>
              )}
            </button>
          </form>

          <div className="mt-4 text-center">
            <Link
              href="/login/forgot"
              className="text-sm text-gray-400 hover:text-blue-400 transition-colors"
            >
              Esqueceu sua senha?
            </Link>
          </div>
        </div>

        <p className="text-center text-gray-500 text-xs mt-6">
          {FastShoppingBrand.name} &copy; {new Date().getFullYear()} &mdash; Plataforma de e-commerce &middot; v0.1.0
        </p>
      </div>
    </div>
  );
}
