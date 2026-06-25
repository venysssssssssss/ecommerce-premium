'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthShell, AuthField, PasswordField, SubmitButton, FormBanner } from '@fastshopping/ui';
import { api } from '@/lib/api';
import { AdminBrand } from '../../login/_brand';

const AUTH_TOKEN_KEY = 'fastshopping_admin_token';
const AUTH_REFRESH_KEY = 'fastshopping_admin_refresh_token';
const AUTH_USER_KEY = 'fastshopping_admin_user';

function AcceptInviteForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || searchParams.get('invite');

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('Token de convite ausente ou inválido.');
    }
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (password && password.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await api.post<{
        data: {
          access_token: string;
          refresh_token: string;
          user: any;
          already_member?: boolean;
        };
      }>('/auth/accept-invite', {
        token,
        name: name || undefined,
        password: password || undefined,
      });

      const { access_token, refresh_token, user } = response.data;

      localStorage.setItem(AUTH_TOKEN_KEY, access_token);
      localStorage.setItem(AUTH_REFRESH_KEY, refresh_token);
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));

      setSuccess(true);
      setTimeout(() => {
        window.location.href = '/admin/';
      }, 1500);
    } catch (err: any) {
      setError(err.message || 'Falha ao aceitar o convite. Verifique os dados e tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-center">
        <FormBanner variant="error">{error}</FormBanner>
        <a href="/admin/login" className="mt-4 text-sm font-medium text-emerald-600 hover:text-emerald-500">
          Voltar para o Login
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="text-xl font-bold text-gray-950 dark:text-white mb-2">
        Aceitar Convite de Membro
      </h2>
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
        Defina seu nome e senha para concluir a ativação de sua conta e ingressar na organização.
      </p>

      {error && <FormBanner variant="error">{error}</FormBanner>}
      {success && <FormBanner variant="success">Convite aceito! Redirecionando...</FormBanner>}

      <div className="space-y-3">
        <AuthField
          id="name"
          label="Seu Nome Completo"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex: João Silva"
        />

        <PasswordField
          id="password"
          label="Defina sua Senha"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mínimo 8 caracteres"
        />

        <PasswordField
          id="confirm-password"
          label="Confirme sua Senha"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Digite a senha novamente"
        />
      </div>

      <div className="pt-4">
        <SubmitButton status={loading ? 'loading' : 'idle'} label="Concluir e Entrar" />
      </div>
    </form>
  );
}

export default function AcceptInvitePage() {
  return (
    <AuthShell brand={<AdminBrand />}>
      <Suspense fallback={<p className="text-center py-8">Carregando convite...</p>}>
        <AcceptInviteForm />
      </Suspense>
    </AuthShell>
  );
}
