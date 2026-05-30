'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UserPlus, Loader2 } from 'lucide-react';
import { useAuthStore } from '@/lib/auth-store';
import { Button } from '@/components/ui/button';

const registerSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório').max(255),
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'Mínimo 8 caracteres'),
  phone: z.string().optional(),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function CadastroPage() {
  const router = useRouter();
  const register = useAuthStore((s) => s.register);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const {
    register: registerField,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
  });

  async function onSubmit(data: RegisterForm) {
    setError('');
    setLoading(true);
    try {
      await register(data.name, data.email, data.password, data.phone || '');
      router.push('/minha-conta');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao cadastrar');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="wrap min-h-[60vh] flex items-center justify-center py-16">
      <div className="w-full max-w-md card-editorial p-8">
        <h1 className="display text-3xl text-center text-ink mb-6">Criar Conta</h1>

        {error && (
          <div className="mb-4 p-3 bg-alert/5 border border-alert/20 text-alert rounded-theme text-sm font-mono">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label htmlFor="name" className="eyebrow block mb-1">
              Nome
            </label>
            <input
              id="name"
              type="text"
              {...registerField('name')}
              className="input-editorial w-full"
              placeholder="Seu nome completo"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-alert font-mono">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="email" className="eyebrow block mb-1">
              Email
            </label>
            <input
              id="email"
              type="email"
              {...registerField('email')}
              className="input-editorial w-full"
              placeholder="seu@email.com"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-alert font-mono">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="phone" className="eyebrow block mb-1">
              Telefone
            </label>
            <input
              id="phone"
              type="tel"
              {...registerField('phone')}
              className="input-editorial w-full"
              placeholder="(11) 99999-9999"
            />
          </div>

          <div>
            <label htmlFor="password" className="eyebrow block mb-1">
              Senha
            </label>
            <input
              id="password"
              type="password"
              {...registerField('password')}
              className="input-editorial w-full"
              placeholder="Mínimo 8 caracteres"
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
              <UserPlus className="w-4 h-4" />
            )}
            Criar Conta
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-mute font-mono">
          Já tem conta?{' '}
          <Link href="/login" className="text-accent hover:underline">
            Entrar
          </Link>
        </p>
      </div>
    </main>
  );
}
