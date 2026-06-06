'use client';

import { useState, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle, Loader2, ShieldCheck, AlertTriangle, XCircle } from 'lucide-react';
import { FastShoppingBrand } from '@fastshopping/ui';
import { Logo } from '@/components/brand/Logo';

// ── Password strength rules ──
const PASSWORD_RULES = [
  { key: 'minLength', label: 'Mínimo 8 caracteres', test: (v: string) => v.length >= 8 },
  { key: 'uppercase', label: 'Pelo menos 1 letra maiúscula', test: (v: string) => /[A-Z]/.test(v) },
  { key: 'number', label: 'Pelo menos 1 número', test: (v: string) => /[0-9]/.test(v) },
  { key: 'special', label: 'Pelo menos 1 caractere especial (!@#$%^&*)', test: (v: string) => /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(v) },
] as const;

type Strength = 'weak' | 'medium' | 'strong';

function getPasswordStrength(password: string): { strength: Strength; passed: number; total: number } {
  if (!password) return { strength: 'weak', passed: 0, total: PASSWORD_RULES.length };
  const passed = PASSWORD_RULES.filter((r) => r.test(password)).length;
  let strength: Strength = 'weak';
  if (passed >= 4) strength = 'strong';
  else if (passed >= 2) strength = 'medium';
  return { strength, passed, total: PASSWORD_RULES.length };
}

const STRENGTH_CONFIG: Record<Strength, { label: string; color: string; bg: string; width: string }> = {
  weak: { label: 'Fraca', color: 'var(--danger)', bg: 'var(--danger)', width: '25%' },
  medium: { label: 'Média', color: 'var(--warning)', bg: 'var(--warning)', width: '55%' },
  strong: { label: 'Forte', color: 'var(--green-600)', bg: 'var(--green-500)', width: '100%' },
};

// ── Schema ──
const schema = z
  .object({
    password: z.string().min(8, 'Mínimo 8 caracteres'),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: 'Senhas não coincidem', path: ['confirm'] });

type FormData = z.infer<typeof schema>;

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

export default function ResetPasswordPage() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const router = useRouter();
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [tokenInvalid, setTokenInvalid] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const passwordValue = watch('password', '');
  const { strength, passed, total } = useMemo(() => getPasswordStrength(passwordValue), [passwordValue]);
  const strengthConf = STRENGTH_CONFIG[strength];

  // ── Check rule statuses ──
  const ruleStatuses = useMemo(
    () => PASSWORD_RULES.map((rule) => ({ ...rule, met: rule.test(passwordValue) })),
    [passwordValue],
  );

  async function onSubmit(data: FormData) {
    setError('');
    if (!token) {
      setTokenInvalid(true);
      setError('Link inválido ou expirado. Solicite uma nova recuperação de senha.');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password: data.password }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const detail = err.detail || err.message || '';
        if (res.status === 400 || res.status === 404 || detail.toLowerCase().includes('token') || detail.toLowerCase().includes('expirado') || detail.toLowerCase().includes('inválido')) {
          setTokenInvalid(true);
          throw new Error('Link inválido ou expirado. Solicite uma nova recuperação de senha.');
        }
        throw new Error(detail || 'Erro ao redefinir senha');
      }
      setDone(true);
      setTimeout(() => router.push('/login'), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao redefinir senha');
    }
  }

  // ── Token invalid / expired state ──
  if (tokenInvalid && !done) {
    return (
      <div className="min-h-screen bg-white text-ink-950">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(0,229,153,0.16),transparent_42%),linear-gradient(180deg,var(--white)_0%,var(--ink-50)_100%)]" />
        <main className="relative flex min-h-screen items-center justify-center px-4 py-10">
          <div className="w-full max-w-[456px]">
            <div className="mb-8 text-center">
              <div className="mb-5 inline-flex rounded-[28px] border border-ink-200 bg-white px-5 py-4 shadow-md">
                <Logo size="lg" />
              </div>
            </div>

            <section className="card-admin p-8 text-center">
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[var(--warning-tint)]">
                <AlertTriangle className="h-10 w-10 text-[var(--warning)]" strokeWidth={1.6} aria-hidden="true" />
              </div>
              <h1 className="mb-2 font-display text-2xl font-bold text-ink-950">Link expirado</h1>
              <p className="mb-8 text-sm text-ink-500 leading-relaxed">
                O link de redefinição de senha é inválido ou já expirou.
                Solicite um novo link para continuar.
              </p>
              <div className="flex flex-col gap-3">
                <Link
                  href="/login/forgot"
                  className="btn-primary inline-flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.6} />
                  Solicitar novo link
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 text-sm font-medium text-ink-500 transition-colors hover:text-green-700"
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

  // ── Success state ──
  if (done) {
    return (
      <div className="min-h-screen bg-white text-ink-950">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(0,229,153,0.16),transparent_42%),linear-gradient(180deg,var(--white)_0%,var(--ink-50)_100%)]" />
        <main className="relative flex min-h-screen items-center justify-center px-4 py-10">
          <div className="w-full max-w-[456px]">
            <div className="mb-8 text-center">
              <div className="mb-5 inline-flex rounded-[28px] border border-ink-200 bg-white px-5 py-4 shadow-md">
                <Logo size="lg" />
              </div>
            </div>
            <section className="card-admin p-8 text-center">
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-50">
                <CheckCircle className="h-10 w-10 text-green-700 animate-checkPop" strokeWidth={1.6} aria-hidden="true" />
              </div>
              <h1 className="font-display text-2xl font-bold text-ink-950">Senha alterada!</h1>
              <p className="mt-2 text-sm text-ink-500">Redirecionando para o login...</p>
            </section>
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
          <div className="mb-8 text-center">
            <div className="mb-5 inline-flex rounded-[28px] border border-ink-200 bg-white px-5 py-4 shadow-md">
              <Logo size="lg" />
            </div>
          </div>

          <section className="card-admin p-7 sm:p-8" aria-label="Redefinição de senha">
            <h1 className="mb-1 font-display text-2xl font-bold text-ink-950">Nova senha</h1>
            <p className="mb-6 text-sm text-ink-500">Defina uma nova senha para sua conta.</p>

            {error && (
              <div
                className="mb-6 rounded-lg border border-[var(--danger)]/20 bg-[var(--danger-tint)] p-4 text-sm text-[var(--danger)] animate-slideUp"
                role="alert"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
              {/* ── New password ── */}
              <div>
                <label htmlFor="password" className="label-field">
                  Nova senha
                </label>
                <input
                  id="password"
                  type="password"
                  className="input-admin w-full"
                  placeholder="Digite sua nova senha"
                  autoComplete="new-password"
                  {...register('password')}
                />
                {errors.password && (
                  <p className="mt-1 text-xs text-[var(--danger)]">{errors.password.message}</p>
                )}
              </div>

              {/* ── Confirm password ── */}
              <div>
                <label htmlFor="confirm" className="label-field">
                  Confirmar senha
                </label>
                <input
                  id="confirm"
                  type="password"
                  className="input-admin w-full"
                  placeholder="Confirme sua nova senha"
                  autoComplete="new-password"
                  {...register('confirm')}
                />
                {errors.confirm && (
                  <p className="mt-1 text-xs text-[var(--danger)]">{errors.confirm.message}</p>
                )}
              </div>

              {/* ── Password strength meter ── */}
              {passwordValue.length > 0 && (
                <div className="space-y-3">
                  {/* Strength bar */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-xs font-medium text-ink-500">Força da senha</span>
                      <span
                        className="text-xs font-semibold"
                        style={{ color: strengthConf.color }}
                      >
                        {strengthConf.label}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-100">
                      <div
                        className="h-full rounded-full transition-all duration-300 ease-out"
                        style={{
                          width: passwordValue ? Math.max(5, (passed / total) * 100) + '%' : '0%',
                          backgroundColor: strengthConf.bg,
                        }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-ink-400">
                      {passed} de {total} critérios atendidos
                    </p>
                  </div>

                  {/* Requirements checklist */}
                  <div className="space-y-1.5 rounded-lg border border-ink-100 bg-ink-50 p-3">
                    <p className="mb-2 text-xs font-semibold text-ink-500">Requisitos:</p>
                    {ruleStatuses.map((rule) => (
                      <div key={rule.key} className="flex items-center gap-2">
                        {rule.met ? (
                          <CheckCircle className="h-3.5 w-3.5 shrink-0 text-green-600" strokeWidth={2} aria-hidden="true" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 shrink-0 text-ink-300" strokeWidth={2} aria-hidden="true" />
                        )}
                        <span
                          className={`text-xs ${rule.met ? 'text-ink-700' : 'text-ink-400'}`}
                        >
                          {rule.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── Submit ── */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary flex w-full items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} />
                    Salvando...
                  </>
                ) : (
                  'Redefinir senha'
                )}
              </button>
            </form>

            <div className="mt-5 border-t border-ink-100 pt-4 text-center">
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
