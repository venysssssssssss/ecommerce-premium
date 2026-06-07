'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import {
  AuthCard, PasswordField, PasswordStrength, SubmitButton, FormBanner,
  scorePassword, type SubmitStatus,
} from '@fastshopping/ui';

function RedefinirInner() {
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
      setError('Link inválido ou expirado. Solicite uma nova recuperação.');
      return;
    }
    setStatus('loading');
    try {
      await api.post('/auth/reset-password', { token, password });
      setStatus('success');
      setTimeout(() => router.push('/login'), 1500);
    } catch (err) {
      setStatus('idle');
      const msg = err instanceof Error ? err.message : '';
      const lower = msg.toLowerCase();
      if (lower.includes('token') || lower.includes('expirado') || lower.includes('inválido')) {
        setTokenInvalid(true);
        setError('Link inválido ou expirado. Solicite uma nova recuperação.');
      } else {
        setError(msg || 'Erro ao redefinir senha');
      }
    }
  }

  return (
    <main className="wrap min-h-[70vh] flex items-center justify-center py-16">
      <AuthCard>
        {tokenInvalid && status !== 'success' ? (
          <div className="reveal" style={{ transitionDelay: '0.05s' }}>
            <div className="head"><h1>Link expirado</h1><p>O link é inválido ou já expirou.</p></div>
            <FormBanner>Solicite um novo link para continuar.</FormBanner>
            <div className="row-between">
              <Link className="link" href="/login/recuperar">Solicitar novo link</Link>
              <Link className="link" href="/login">← Login</Link>
            </div>
          </div>
        ) : (
          <>
            <div className="head reveal" style={{ transitionDelay: '0.05s' }}>
              <h1>Nova senha</h1>
              <p>Defina uma nova senha para sua conta.</p>
            </div>
            {error && <FormBanner>{error}</FormBanner>}
            <form onSubmit={handleSubmit} noValidate>
              <div className="fields reveal" style={{ transitionDelay: '0.12s' }}>
                <div>
                  <PasswordField id="password" label="Nova senha" value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(''); }}
                    onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                    placeholder="Digite sua nova senha" autoComplete="new-password"
                    error={errors.password} valid={valid.password} />
                  <PasswordStrength pw={password} show />
                </div>
                <PasswordField id="confirm" label="Confirmar senha" value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
                  placeholder="Confirme sua nova senha" autoComplete="new-password"
                  error={errors.confirm} valid={valid.confirm} />
              </div>
              <SubmitButton status={status} label="Redefinir senha"
                loadingLabel="Salvando..." successLabel="Senha alterada!" />
            </form>
            <p className="foot-note reveal" style={{ transitionDelay: '0.3s' }}>
              <Link className="link" href="/login">← Voltar ao login</Link>
            </p>
          </>
        )}
      </AuthCard>
    </main>
  );
}

export default function RedefinirPage() {
  return (
    <Suspense fallback={null}>
      <RedefinirInner />
    </Suspense>
  );
}
