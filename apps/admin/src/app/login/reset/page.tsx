'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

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

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormData) {
    setError('');
    if (!token) {
      setError('Link inválido. Solicite uma nova recuperação de senha.');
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
        throw new Error(err.detail || 'Erro ao redefinir senha');
      }
      setDone(true);
      setTimeout(() => router.push('/login'), 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao redefinir senha');
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0A0A0A] p-4">
      <div className="w-full max-w-md card-admin p-8">
        <h1 className="text-xl font-bold text-ink-950 mb-2">Nova senha</h1>
        <p className="text-sm text-ink-500 mb-6">Defina uma nova senha para sua conta.</p>

        {done ? (
          <p className="text-green-700 text-sm" role="status">
            Senha alterada! Redirecionando para o login…
          </p>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm text-ink-500 mb-1">Nova senha</label>
              <input type="password" className="input-admin w-full" {...register('password')} />
              {errors.password && (
                <p className="text-[var(--danger)] text-xs mt-1">{errors.password.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm text-ink-500 mb-1">Confirmar senha</label>
              <input type="password" className="input-admin w-full" {...register('confirm')} />
              {errors.confirm && (
                <p className="text-[var(--danger)] text-xs mt-1">{errors.confirm.message}</p>
              )}
            </div>
            {error && (
              <p className="text-[var(--danger)] text-sm" role="alert">
                {error}
              </p>
            )}
            <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
              {isSubmitting ? 'Salvando…' : 'Redefinir senha'}
            </button>
          </form>
        )}

        <Link href="/login" className="block text-center text-sm text-green-700 mt-4 hover:underline">
          Voltar ao login
        </Link>
      </div>
    </div>
  );
}
