'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { loginFormSchema, registerFormSchema } from '@/lib/validations';
import {
  AuthShell, AuthField, PasswordField, PasswordStrength,
  SegToggle, SocialButtons, ThemeToggle, SubmitButton, FormBanner, CollapseField,
  AuthIcons, EMAIL_RE, scorePassword, trackAuthEvent,
  type AuthMode, type SocialProvider, type SubmitStatus,
} from '@fastshopping/ui';
import { AdminBrand } from './_brand';

const REMEMBER_EMAIL_KEY = 'fastshopping_admin_remember_email';
const LOCKOUT_DURATION = 30_000; // 30 seconds
const MAX_FAILS = 5;
const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

const SIGNUP_ENABLED = process.env.NEXT_PUBLIC_ADMIN_SIGNUP_ENABLED !== 'false';
const OAUTH_ENABLED = process.env.NEXT_PUBLIC_OAUTH_ENABLED === 'true';
const MAGIC_ENABLED = process.env.NEXT_PUBLIC_MAGIC_LINK_ENABLED !== 'false';

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const router = useRouter();
  const emailRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<AuthMode>('login');
  const isReg = mode === 'register';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [storeName, setStoreName] = useState('');
  const [storeSlug, setStoreSlug] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [status, setStatus] = useState<SubmitStatus>('idle');
  const [banner, setBanner] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [shake, setShake] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<SocialProvider | null>(null);

  const [magicSent, setMagicSent] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [failCount, setFailCount] = useState(0);
  const [lockUntil, setLockUntil] = useState<number | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [rateLimited, setRateLimited] = useState<number | null>(null);

  const isLocked = lockUntil !== null && Date.now() < lockUntil;

  // ── Redirect if already authenticated ──
  useEffect(() => {
    if (isAuthenticated) router.push('/');
  }, [isAuthenticated, router]);

  // ── Load remembered email + auto-focus ──
  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_EMAIL_KEY);
      if (saved) {
        setEmail(saved);
        setRememberMe(true);
      }
    } catch { /* localStorage unavailable */ }
    trackAuthEvent('auth_view', { surface: 'admin', mode: 'login' });
    const t = setTimeout(() => emailRef.current?.focus(), 650);
    return () => clearTimeout(t);
  }, []);

  // ── Lockout countdown ──
  useEffect(() => {
    if (!lockUntil) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((lockUntil - Date.now()) / 1000));
      setCountdown(remaining);
      if (remaining <= 0) {
        setLockUntil(null);
        setCountdown(0);
        setBanner('');
      }
    }, 100);
    return () => clearInterval(interval);
  }, [lockUntil]);

  // ── Rate-limit countdown ──
  useEffect(() => {
    if (rateLimited === null || rateLimited <= 0) return;
    const interval = setInterval(() => {
      setRateLimited((prev) => (prev === null || prev <= 1 ? null : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [rateLimited]);

  const toggleRememberMe = useCallback(() => {
    setRememberMe((prev) => {
      const next = !prev;
      try {
        if (next) localStorage.setItem(REMEMBER_EMAIL_KEY, email);
        else localStorage.removeItem(REMEMBER_EMAIL_KEY);
      } catch { /* localStorage unavailable */ }
      return next;
    });
  }, [email]);

  const onEmail = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    setBanner('');
    if (rememberMe) {
      try { localStorage.setItem(REMEMBER_EMAIL_KEY, e.target.value); } catch { /* noop */ }
    }
  };

  const switchMode = (m: AuthMode) => {
    if (m === mode) return;
    setMode(m);
    setBanner('');
    setStatus('idle');
    setTouched({});
    trackAuthEvent('auth_mode_switch', { surface: 'admin', mode: m });
  };

  const mark = (f: string) => () => setTouched((t) => ({ ...t, [f]: true }));

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 500);
  };

  // ── Validation (inline) ──
  const errors = {
    name: isReg && touched.name && name.trim().length < 3 ? 'Nome deve ter no mínimo 3 caracteres' : '',
    email: touched.email && email && !EMAIL_RE.test(email) ? 'Email inválido'
      : touched.email && !email ? 'Informe seu email' : '',
    password: touched.password && !password ? 'Informe a senha'
      : isReg && touched.password && password.length < 8 ? 'Senha deve ter no mínimo 8 caracteres'
      : isReg && touched.password && scorePassword(password) < 2 ? 'Senha muito fraca' : '',
    confirm: isReg && touched.confirm && confirm !== password ? 'As senhas não conferem' : '',
    store_name: isReg && touched.store_name && storeName.trim().length < 3 ? 'Nome da loja deve ter no mínimo 3 caracteres' : '',
    termsAccepted: isReg && touched.termsAccepted && !termsAccepted ? 'Você deve aceitar os termos de uso' : '',
  };
  const valid = {
    name: isReg && name.trim().length >= 3,
    email: EMAIL_RE.test(email),
    password: isReg ? (password.length >= 8 && scorePassword(password) >= 2) : password.length > 0,
    confirm: isReg && confirm.length > 0 && confirm === password,
    store_name: isReg && storeName.trim().length >= 3,
    termsAccepted: isReg && termsAccepted,
  };

  const onProvider = (p: SocialProvider) => {
    trackAuthEvent('oauth_start', { surface: 'admin', provider: p });
    setOauthLoading(p);
    window.location.href = `${API_BASE}/auth/oauth/${p}/start?flow=admin`;
  };

  async function sendMagicLink() {
    if (!EMAIL_RE.test(email)) {
      setTouched((t) => ({ ...t, email: true }));
      setBanner('Informe um email válido para receber o link.');
      return;
    }
    trackAuthEvent('magic_link_request', { surface: 'admin' });
    try {
      await fetch(`${API_BASE}/auth/magic-link/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: JSON.stringify({ email: email.trim(), flow: 'admin' }),
      });
    } catch { /* anti-enumeration: ignore */ }
    setMagicSent(true);
  }

  async function registerAccount() {
    const res = await fetch(`${API_BASE}/auth/register-admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      body: JSON.stringify({
        name: name.trim(),
        email: email.trim(),
        password,
        store_name: storeName.trim(),
        store_slug: storeSlug.trim() || null,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const detail = err.detail;
      const msg =
        (typeof detail === 'string' ? detail : (detail as { message?: string })?.message) ||
        err.message ||
        'Não foi possível criar a conta';
      throw new Error(msg);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (status !== 'idle') return;

    if (isLocked) {
      setBanner(`Muitas tentativas. Tente novamente em ${countdown}s.`);
      return;
    }
    if (rateLimited !== null) {
      setBanner(`Muitas requisições. Aguarde ${rateLimited}s para tentar novamente.`);
      return;
    }

    const fields = isReg
      ? ['name', 'email', 'password', 'confirm', 'store_name', 'termsAccepted']
      : ['email', 'password'];
    setTouched(Object.fromEntries(fields.map((f) => [f, true])));

    if (isReg) {
      const parsed = registerFormSchema.safeParse({
        name: name.trim(),
        email: email.trim(),
        password,
        store_name: storeName.trim(),
        store_slug: storeSlug.trim() || undefined,
        termsAccepted,
      });
      if (!parsed.success) {
        triggerShake();
        setBanner(parsed.error.errors[0]?.message ?? 'Revise os campos destacados para continuar.');
        return;
      }
    } else {
      const parsed = loginFormSchema.safeParse({ email, password });
      if (!parsed.success) {
        triggerShake();
        setBanner(parsed.error.errors[0]?.message ?? 'Verifique seu email e senha.');
        emailRef.current?.focus();
        return;
      }
    }

    setBanner('');
    setStatus('loading');
    trackAuthEvent('auth_submit', { surface: 'admin', mode });
    try {
      if (isReg) {
        await registerAccount();
        await login(email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      setFailCount(0);
      trackAuthEvent('auth_success', { surface: 'admin', mode });
      setStatus('success');
      setTimeout(() => router.push(isReg ? '/onboarding' : '/'), 600);
    } catch (err) {
      setStatus('idle');
      trackAuthEvent('auth_error', { surface: 'admin', mode });
      const msg = err instanceof Error ? err.message : 'Erro ao autenticar';
      if (!isReg) {
        const newCount = failCount + 1;
        setFailCount(newCount);
        if (newCount >= MAX_FAILS) {
          setLockUntil(Date.now() + LOCKOUT_DURATION);
          setCountdown(LOCKOUT_DURATION / 1000);
          setBanner('Conta bloqueada temporariamente. Aguarde o timer abaixo.');
        } else {
          setBanner(msg);
        }
      } else {
        setBanner(msg);
      }
      triggerShake();
    }
  }

  if (isAuthenticated) return null;

  // ── Lockout ring geometry ──
  const lockoutTotal = LOCKOUT_DURATION / 1000;
  const ringCircumference = 2 * Math.PI * 40;
  const ringDashOffset = ringCircumference * (1 - (isLocked ? countdown / lockoutTotal : 0));

  const submitDisabled = isLocked || rateLimited !== null;
  const remainingAttempts = failCount > 0 && failCount < MAX_FAILS && !isLocked;

  return (
    <AuthShell brand={<AdminBrand />}>
      <ThemeToggle style={{ transitionDelay: '0.2s' }} />

      {SIGNUP_ENABLED && (
        <SegToggle mode={mode} onChange={switchMode} className="reveal" style={{ transitionDelay: '0.1s' }} />
      )}

      <div className="head reveal" style={{ transitionDelay: '0.18s' }}>
        <h1 key={mode + '-h'} className="swap">{isReg ? 'Comece em minutos' : 'Acesse sua operação'}</h1>
        <p key={mode + '-p'} className="swap">
          {isReg ? 'Crie sua conta e conecte sua primeira loja.' : 'Gestão direta, segura e pronta para vender mais.'}
        </p>
      </div>

      {OAUTH_ENABLED && (
        <div className="reveal" style={{ transitionDelay: '0.26s' }}>
          <SocialButtons onProvider={onProvider} loadingProvider={oauthLoading} />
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

      {/* ── Lockout countdown ring ── */}
      {isLocked && countdown > 0 && (
        <div className="banner" role="status" style={{ flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <div style={{ position: 'relative', display: 'inline-flex' }}>
            <svg width="84" height="84" viewBox="0 0 104 104" style={{ transform: 'rotate(-90deg)' }} aria-hidden="true">
              <circle cx="52" cy="52" r="40" fill="none" stroke="var(--auth-border)" strokeWidth="6" />
              <circle cx="52" cy="52" r="40" fill="none" stroke="var(--danger)" strokeWidth="6" strokeLinecap="round"
                strokeDasharray={ringCircumference} strokeDashoffset={ringDashOffset} />
            </svg>
            <span className="mono" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontWeight: 700 }}>
              {countdown}s
            </span>
          </div>
          <span>Conta temporariamente bloqueada</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className={`fields reveal ${shake ? 'shake' : ''}`} style={{ transitionDelay: '0.32s' }}>
          {SIGNUP_ENABLED && (
            <CollapseField open={isReg} innerStyle={{ paddingBottom: 16 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <AuthField id="name" label="Nome completo" value={name}
                  onChange={(e) => setName(e.target.value)} onBlur={mark('name')}
                  placeholder="Ana Souza" autoComplete="name" tabIndex={1}
                  error={errors.name} valid={valid.name} disabled={submitDisabled} />

                <AuthField id="storeName" label="Nome da loja" value={storeName}
                  onChange={(e) => setStoreName(e.target.value)} onBlur={mark('store_name')}
                  placeholder="Minha Loja" tabIndex={1.5}
                  error={errors.store_name} valid={valid.store_name} disabled={submitDisabled} />

                <AuthField id="storeSlug" label="URL da loja (opcional)" value={storeSlug}
                  onChange={(e) => setStoreSlug(e.target.value)}
                  placeholder="minha-loja" tabIndex={1.6}
                  disabled={submitDisabled} />
              </div>
            </CollapseField>
          )}

          <AuthField id="email" label="Email" type="email" value={email} inputRef={emailRef}
            onChange={onEmail} onBlur={mark('email')}
            placeholder="admin@fastshopping.com.br" autoComplete="email" tabIndex={2}
            error={errors.email} valid={valid.email} disabled={submitDisabled} />

          <div>
            <PasswordField id="password" label="Senha" value={password}
              onChange={(e) => { setPassword(e.target.value); setBanner(''); }} onBlur={mark('password')}
              placeholder={isReg ? 'Crie uma senha forte' : 'Sua senha'}
              autoComplete={isReg ? 'new-password' : 'current-password'} tabIndex={3}
              error={errors.password} valid={valid.password} disabled={submitDisabled} />
            {SIGNUP_ENABLED && <PasswordStrength pw={password} show={isReg} />}
          </div>

          {SIGNUP_ENABLED && (
            <CollapseField open={isReg}>
              <AuthField id="confirm" label="Confirmar senha" type="password" value={confirm}
                onChange={(e) => setConfirm(e.target.value)} onBlur={mark('confirm')}
                placeholder="Repita a senha" autoComplete="new-password" tabIndex={4}
                error={errors.confirm} valid={valid.confirm} disabled={submitDisabled} />
            </CollapseField>
          )}
        </div>

        {!isReg && (
          <div className="row-between" style={{ paddingTop: 16 }}>
            <label className="checkbox">
              <input type="checkbox" checked={rememberMe} onChange={toggleRememberMe} tabIndex={5} />
              <span className="box"><AuthIcons.check /></span>
              <span className="lbl">Lembrar-me</span>
            </label>
            {remainingAttempts ? (
              <span className="link" style={{ color: '#A66A00' }}>{MAX_FAILS - failCount} tentativa(s)</span>
            ) : (
              <Link className="link" href="/login/forgot" tabIndex={6}>Esqueceu a senha?</Link>
            )}
          </div>
        )}

        {isReg && (
          <div style={{ paddingTop: 16 }}>
            <label className="checkbox">
              <input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} onBlur={mark('termsAccepted')} tabIndex={5} />
              <span className="box"><AuthIcons.check /></span>
              <span className="lbl">Li e aceito os <Link className="link" href="/termos" target="_blank" onClick={(e) => e.stopPropagation()}>Termos de Uso</Link></span>
            </label>
            {touched.termsAccepted && errors.termsAccepted && (
              <span style={{ color: 'var(--danger)', fontSize: '12px', marginTop: '4px', display: 'block' }}>{errors.termsAccepted}</span>
            )}
          </div>
        )}

        <SubmitButton
          status={status}
          label={isReg ? 'Criar conta' : 'Entrar'}
          loadingLabel={isReg ? 'Criando...' : 'Entrando...'}
          successLabel={isReg ? 'Conta criada!' : 'Bem-vindo de volta!'}
          icon={isReg ? <AuthIcons.arrow /> : <AuthIcons.login />}
          disabled={submitDisabled}
          tabIndex={7}
        />
      </form>

      {MAGIC_ENABLED && !isReg && !magicSent && (
        <button type="button" className="link" style={{ display: 'block', margin: '12px auto 0' }}
          onClick={sendMagicLink} disabled={submitDisabled}>
          Receber link de acesso por email
        </button>
      )}

      <p className="foot-note reveal" style={{ transitionDelay: '0.5s' }}>
        {isReg
          ? 'Ao criar a conta você concorda com os Termos e a Política de Privacidade.'
          : 'FastShopping © 2026 — Plataforma de e-commerce'}
      </p>
    </AuthShell>
  );
}
