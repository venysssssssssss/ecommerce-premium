'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import {
  AuthCard, AuthField, SubmitButton, FormBanner,
  AuthIcons, forgotSchema, type SubmitStatus,
} from '@fastshopping/ui';

export default function RecuperarPage() {
  const emailRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState<SubmitStatus>('idle');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => emailRef.current?.focus(), 600);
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
      // anti-enumeration: always succeed
    } finally {
      setStatus('idle');
      setSent(true);
    }
  }

  return (
    <main className="wrap min-h-[70vh] flex items-center justify-center py-16">
      <AuthCard>
        {sent ? (
          <div className="reveal" style={{ transitionDelay: '0.05s' }}>
            <FormBanner variant="success">
              Se <strong>{email}</strong> tiver conta, enviamos um link para redefinir a senha.
              Verifique a caixa de entrada e o spam.
            </FormBanner>
            <Link className="link" href="/login">← Voltar ao login</Link>
          </div>
        ) : (
          <>
            <div className="head reveal" style={{ transitionDelay: '0.05s' }}>
              <h1>Recuperar senha</h1>
              <p>Informe seu email para receber o link de redefinição.</p>
            </div>
            {error && <FormBanner>{error}</FormBanner>}
            <form onSubmit={handleSubmit} noValidate>
              <div className="fields reveal" style={{ transitionDelay: '0.12s' }}>
                <AuthField id="recuperar-email" label="Email" type="email" value={email} inputRef={emailRef}
                  onChange={(e) => { setEmail(e.target.value); setError(''); }}
                  placeholder="seu@email.com" autoComplete="email" />
              </div>
              <SubmitButton status={status} label="Enviar link"
                loadingLabel="Enviando..." successLabel="Enviado!" icon={<AuthIcons.arrow />} />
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
