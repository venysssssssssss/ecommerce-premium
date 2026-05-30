'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LogIn, Loader2 } from 'lucide-react';
import { useAuthStore } from '@/lib/auth-store';
import { Button } from '@/components/ui/button';

const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(1, 'Senha obrigatória'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const login = useAuthStore((s) => s.login);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(data: LoginForm) {
    setError('');
    setLoading(true);
    try {
      await login(data.email, data.password);
      router.push('/minha-conta');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao entrar');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="wrap min-h-[60vh] flex items-center justify-center py-16">
      <div className="w-full max-w-md card-editorial p-8">
        <h1 className="display text-3xl text-center text-ink mb-6">Entrar</h1>

        {error && (
          <div className="mb-4 p-3 bg-alert/5 border border-alert/20 text-alert rounded-theme text-sm font-mono">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="email" className="eyebrow block mb-1">
              Email
            </label>
            <input
              id="email"
              type="email"
              {...register('email')}
              className="input-editorial w-full"
              placeholder="seu@email.com"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-alert font-mono">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="eyebrow block mb-1">
              Senha
            </label>
            <input
              id="password"
              type="password"
              {...register('password')}
              className="input-editorial w-full"
              placeholder="Sua senha"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-alert font-mono">{errors.password.message}</p>
            )}
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogIn className="w-4 h-4" />
            )}
            Entrar
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-mute font-mono">
          Não tem conta?{' '}
          <Link href="/cadastro" className="text-accent hover:underline">
            Cadastre-se
          </Link>
        </p>
      </div>
    </main>
  );
}
