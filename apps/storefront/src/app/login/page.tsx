'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '@/lib/auth-store';
import { friendlyCommerceError } from '@/lib/friendly-errors';
import {
  AuthCard, AuthField, PasswordField, PasswordStrength,
  SegToggle, SocialButtons, SubmitButton, FormBanner, CollapseField,
  AuthIcons, EMAIL_RE, scorePassword, trackAuthEvent,
  type AuthMode, type SocialProvider, type SubmitStatus,
} from '@fastshopping/ui';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
const OAUTH_ENABLED = process.env.NEXT_PUBLIC_OAUTH_ENABLED === 'true';
const MAGIC_ENABLED = process.env.NEXT_PUBLIC_MAGIC_LINK_ENABLED !== 'false';
// A/B copy experiment (flag-driven) — 'b' for the conversion-oriented variant.
const COPY_B = process.env.NEXT_PUBLIC_AUTH_COPY_VARIANT === 'b';
const COPY = {
  registerSub: COPY_B ? 'Crie sua conta em 30 segundos e ganhe agilidade.' : 'Acompanhe pedidos e compre mais rápido.',
  loginSub: COPY_B ? 'Que bom te ver de novo. Vamos às compras.' : 'Bem-vindo de volta. Continue de onde parou.',
};

function LoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get('next') || '/minha-conta';
  const initialMode: AuthMode = searchParams.get('mode') === 'register' ? 'register' : 'login';

  const login = useAuthStore((s) => s.login);
  const registerUser = useAuthStore((s) => s.register);

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const isReg = mode === 'register';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [waOptIn, setWaOptIn] = useState(false);

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState<SubmitStatus>('idle');
  const [banner, setBanner] = useState('');
  const [shake, setShake] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<SocialProvider | null>(null);
  const [magicSent, setMagicSent] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);

  // Sync mode when the URL ?mode= resolves after hydration or client-side
  // navigation (e.g. /cadastro → /login?mode=register). useState only seeds the
  // first render, so without this the register form would stay collapsed.
  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    const t = setTimeout(() => emailRef.current?.focus(), 600);
    trackAuthEvent('auth_view', { surface: 'storefront', mode: initialMode });
    return () => clearTimeout(t);
  }, [initialMode]);

  const mark = (f: string) => () => setTouched((t) => ({ ...t, [f]: true }));
  const triggerShake = () => { setShake(true); setTimeout(() => setShake(false), 500); };

  const switchMode = (m: AuthMode) => {
    if (m === mode) return;
    setMode(m); setBanner(''); setStatus('idle'); setTouched({});
    trackAuthEvent('auth_mode_switch', { surface: 'storefront', mode: m });
  };

  const onProvider = (p: SocialProvider) => {
    trackAuthEvent('oauth_start', { surface: 'storefront', provider: p });
    setOauthLoading(p);
    window.location.href = `${API_BASE}/auth/oauth/${p}/start?flow=storefront`;
  };

  async function sendMagicLink() {
    if (!EMAIL_RE.test(email)) {
      setTouched((t) => ({ ...t, email: true }));
      setBanner('Informe um email válido para receber o link.');
      return;
    }
    trackAuthEvent('magic_link_request', { surface: 'storefront' });
    try {
      await fetch(`${API_BASE}/auth/magic-link/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ email: email.trim(), flow: 'storefront' }),
      });
    } catch { /* anti-enumeration: ignore */ }
    setMagicSent(true);
  }

  const errors = {
    name: isReg && touched.name && name.trim().length < 2 ? 'Informe seu nome' : '',
    email: touched.email && email && !EMAIL_RE.test(email) ? 'Email inválido'
      : touched.email && !email ? 'Informe seu email' : '',
    password: touched.password && !password ? 'Informe a senha'
      : isReg && touched.password && scorePassword(password) < 2 ? 'Senha muito fraca' : '',
  };
  const valid = {
    name: isReg && name.trim().length > 1,
    email: EMAIL_RE.test(email),
    password: isReg ? scorePassword(password) >= 2 : password.length > 0,
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (status !== 'idle') return;
    const fields = isReg ? ['name', 'email', 'password'] : ['email', 'password'];
    setTouched(Object.fromEntries(fields.map((f) => [f, true])));

    const ok = EMAIL_RE.test(email) && (isReg
      ? (name.trim().length > 1 && scorePassword(password) >= 2)
      : password.length > 0);
    if (!ok) {
      triggerShake();
      setBanner(isReg ? 'Revise os campos destacados para continuar.' : 'Verifique seu email e senha.');
      return;
    }

    setBanner('');
    setStatus('loading');
    trackAuthEvent('auth_submit', { surface: 'storefront', mode });
    try {
      if (isReg) {
        await registerUser(name.trim(), email.trim(), password, phone || '', waOptIn);
      } else {
        await login(email.trim(), password);
      }
      trackAuthEvent('auth_success', { surface: 'storefront', mode });
      setStatus('success');
      setTimeout(() => router.push(next), 500);
    } catch (err) {
      setStatus('idle');
      trackAuthEvent('auth_error', { surface: 'storefront', mode });
      setBanner(friendlyCommerceError(
        err instanceof Error ? err.message : undefined,
        isReg ? 'Não conseguimos criar sua conta agora. Revise os dados e tente novamente.'
              : 'Não foi possível entrar. Verifique email e senha.',
      ));
      triggerShake();
    }
  }

  return (
    <main className="wrap min-h-[70vh] flex items-center justify-center py-16">
      <AuthCard>
        <SegToggle mode={mode} onChange={switchMode} className="reveal" style={{ transitionDelay: '0.05s' }} />

        <div className="head reveal" style={{ transitionDelay: '0.12s' }}>
          <h1 key={mode + '-h'} className="swap">{isReg ? 'Criar conta' : 'Entrar'}</h1>
          <p key={mode + '-p'} className="swap">
            {isReg ? COPY.registerSub : COPY.loginSub}
          </p>
        </div>

        {(OAUTH_ENABLED || MAGIC_ENABLED) && (
          <div className="reveal" style={{ transitionDelay: '0.15s' }}>
            {OAUTH_ENABLED && (
              <SocialButtons onProvider={onProvider} loadingProvider={oauthLoading} />
            )}
            <div className="divider"><span>ou com email</span></div>
          </div>
        )}

        {magicSent ? (
          <FormBanner variant="success">
            Se <strong>{email}</strong> tiver conta, enviamos um link de acesso. Verifique seu email.
          </FormBanner>
        ) : (
          banner && <FormBanner>{banner}</FormBanner>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className={`fields reveal ${shake ? 'shake' : ''}`} style={{ transitionDelay: '0.18s' }}>
            <CollapseField open={isReg} innerStyle={{ paddingBottom: 13 }}>
              <AuthField id="name" label="Nome" value={name}
                onChange={(e) => setName(e.target.value)} onBlur={mark('name')}
                placeholder="Seu nome completo" autoComplete="name"
                error={errors.name} valid={valid.name} />
            </CollapseField>

            <AuthField id="email" label="Email" type="email" value={email} inputRef={emailRef}
              onChange={(e) => { setEmail(e.target.value); setBanner(''); }} onBlur={mark('email')}
              placeholder="seu@email.com" autoComplete="email"
              error={errors.email} valid={valid.email} />

            <CollapseField open={isReg} innerStyle={{ paddingBottom: 13 }}>
              <AuthField id="phone" label="Telefone (opcional)" type="tel" value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(11) 99999-9999" autoComplete="tel" />
            </CollapseField>

            <div>
              <PasswordField id="password" label="Senha" value={password}
                onChange={(e) => { setPassword(e.target.value); setBanner(''); }} onBlur={mark('password')}
                placeholder={isReg ? 'Crie uma senha forte' : 'Sua senha'}
                autoComplete={isReg ? 'new-password' : 'current-password'}
                error={errors.password} valid={valid.password} />
              <PasswordStrength pw={password} show={isReg} />
            </div>
          </div>

          <CollapseField open={isReg}>
            <label className="checkbox" style={{ paddingTop: 14, alignItems: 'flex-start' }}>
              <input type="checkbox" checked={waOptIn} onChange={(e) => setWaOptIn(e.target.checked)} />
              <span className="box"><AuthIcons.check /></span>
              <span className="lbl">Quero receber novidades e status de pedidos pelo WhatsApp.</span>
            </label>
          </CollapseField>

          <CollapseField open={!isReg}>
            <div className="row-between" style={{ paddingTop: 14 }}>
              <span />
              <Link className="link" href="/login/recuperar">Esqueceu a senha?</Link>
            </div>
          </CollapseField>

          <SubmitButton
            status={status}
            label={isReg ? 'Criar conta' : 'Entrar'}
            loadingLabel={isReg ? 'Criando...' : 'Entrando...'}
            successLabel={isReg ? 'Conta criada!' : 'Tudo certo!'}
            icon={isReg ? <AuthIcons.arrow /> : <AuthIcons.login />}
          />
        </form>

        {MAGIC_ENABLED && !isReg && !magicSent && (
          <button type="button" className="link" style={{ display: 'block', margin: '12px auto 0' }}
            onClick={sendMagicLink}>
            Receber link de acesso por email
          </button>
        )}

        <div className="row-between reveal" style={{ transitionDelay: '0.36s', marginTop: 16, gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <span className="mono" style={{ fontSize: 11, color: 'var(--auth-text-faint)' }}>🔒 Pagamento seguro</span>
          <span className="mono" style={{ fontSize: 11, color: 'var(--auth-text-faint)' }}>↩ Troca fácil</span>
          <span className="mono" style={{ fontSize: 11, color: 'var(--auth-text-faint)' }}>🚚 Acompanhe pedidos</span>
        </div>

        <p className="foot-note reveal" style={{ transitionDelay: '0.4s' }}>
          {isReg ? 'Ao criar conta você concorda com os Termos e a Política de Privacidade.'
                 : 'Suas informações ficam seguras e protegidas.'}
        </p>
      </AuthCard>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}
