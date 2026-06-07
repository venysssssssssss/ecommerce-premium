'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import {
  AuthShell, AuthField, ThemeToggle, SubmitButton, FormBanner,
  AuthIcons, forgotSchema, type SubmitStatus,
} from '@fastshopping/ui';
import { AdminBrand } from '../_brand';

export default function ForgotPasswordPage() {
  const emailRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<SubmitStatus>('idle');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => emailRef.current?.focus(), 650);
    return () => clearTimeout(t);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (status !== 'idle') return;
    const result = forgotSchema.safeParse({ email });
    if (!result.success) {
      setError(result.error.errors[0]?.message || 'Email inválido');
      return;
    }
    setError('');
    setStatus('loading');
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
    } catch {
      // Always show success to avoid email enumeration
    } finally {
      setStatus('idle');
      setSent(true);
    }
  }

  return (
    <AuthShell brand={<AdminBrand />}>
      <ThemeToggle style={{ transitionDelay: '0.2s' }} />

      {sent ? (
        <div className="reveal" style={{ transitionDelay: '0.1s' }}>
          <FormBanner variant="success">
            Se <strong>{email}</strong> estiver cadastrado, enviamos um link para redefinir sua senha.
            Verifique a caixa de entrada e o spam.
          </FormBanner>
          <Link className="link" href="/login">← Voltar ao login</Link>
        </div>
      ) : (
        <>
          <div className="head reveal" style={{ transitionDelay: '0.18s' }}>
            <h1>Esqueceu a senha?</h1>
            <p>Informe seu email para receber o link de redefinição.</p>
          </div>

          {error && <FormBanner>{error}</FormBanner>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="fields reveal" style={{ transitionDelay: '0.26s' }}>
              <AuthField id="forgot-email" label="Email" type="email" value={email} inputRef={emailRef}
                onChange={(e) => { setEmail(e.target.value); setError(''); }}
                placeholder="admin@fastshopping.com.br" autoComplete="email" tabIndex={1} />
            </div>
            <SubmitButton status={status} label="Enviar link de redefinição"
              loadingLabel="Enviando..." successLabel="Enviado!" icon={<AuthIcons.arrow />} tabIndex={2} />
          </form>

          <p className="foot-note reveal" style={{ transitionDelay: '0.4s' }}>
            <Link className="link" href="/login">← Voltar ao login</Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
