'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  AuthShell, PasswordField, PasswordStrength, ThemeToggle, SubmitButton, FormBanner,
  scorePassword, type SubmitStatus,
} from '@fastshopping/ui';
import { AdminBrand } from '../_brand';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

export default function ResetPasswordPage() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const router = useRouter();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState<SubmitStatus>('idle');
  const [error, setError] = useState('');
  const [tokenInvalid, setTokenInvalid] = useState(false);

  const errors = {
    password: touched.password && scorePassword(password) < 2 ? 'Senha muito fraca' : '',
    confirm: touched.confirm && confirm !== password ? 'As senhas não conferem' : '',
  };
  const valid = {
    password: scorePassword(password) >= 2,
    confirm: confirm.length > 0 && confirm === password,
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (status !== 'idle') return;
    setTouched({ password: true, confirm: true });
    if (!valid.password || !valid.confirm) {
      setError('Revise os campos destacados para continuar.');
      return;
    }
    setError('');
    if (!token) {
      setTokenInvalid(true);
      setError('Link inválido ou expirado. Solicite uma nova recuperação de senha.');
      return;
    }
    setStatus('loading');
    try {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ token, password }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const detail = (err.detail || err.message || '').toString();
        const lower = detail.toLowerCase();
        if (res.status === 400 || res.status === 404 || lower.includes('token') || lower.includes('expirado') || lower.includes('inválido')) {
          setTokenInvalid(true);
          throw new Error('Link inválido ou expirado. Solicite uma nova recuperação de senha.');
        }
        throw new Error(detail || 'Erro ao redefinir senha');
      }
      setStatus('success');
      setTimeout(() => router.push('/login'), 1500);
    } catch (err) {
      setStatus('idle');
      setError(err instanceof Error ? err.message : 'Erro ao redefinir senha');
    }
  }

  return (
    <AuthShell brand={<AdminBrand />}>
      <ThemeToggle style={{ transitionDelay: '0.2s' }} />

      {tokenInvalid && status !== 'success' ? (
        <div className="reveal" style={{ transitionDelay: '0.1s' }}>
          <div className="head"><h1>Link expirado</h1><p>O link de redefinição é inválido ou já expirou.</p></div>
          <FormBanner>Solicite um novo link para continuar.</FormBanner>
          <div className="row-between">
            <Link className="link" href="/login/forgot">Solicitar novo link</Link>
            <Link className="link" href="/login">← Voltar ao login</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="head reveal" style={{ transitionDelay: '0.18s' }}>
            <h1>Nova senha</h1>
            <p>Defina uma nova senha para sua conta.</p>
          </div>

          {error && <FormBanner>{error}</FormBanner>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="fields reveal" style={{ transitionDelay: '0.26s' }}>
              <div>
                <PasswordField id="password" label="Nova senha" value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(''); }}
                  onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                  placeholder="Digite sua nova senha" autoComplete="new-password" tabIndex={1}
                  error={errors.password} valid={valid.password} />
                <PasswordStrength pw={password} show />
              </div>
              <PasswordField id="confirm" label="Confirmar senha" value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
                placeholder="Confirme sua nova senha" autoComplete="new-password" tabIndex={2}
                error={errors.confirm} valid={valid.confirm} />
            </div>
            <SubmitButton status={status} label="Redefinir senha"
              loadingLabel="Salvando..." successLabel="Senha alterada!" tabIndex={3} />
          </form>

          <p className="foot-note reveal" style={{ transitionDelay: '0.4s' }}>
            <Link className="link" href="/login">← Voltar ao login</Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
