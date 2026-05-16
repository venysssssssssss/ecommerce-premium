'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft } from 'lucide-react';
import { api } from '@/lib/api';
import { couponFormSchema, type CouponFormValues } from '@/lib/validations';

export default function NovoCupomPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const { data: promosData } = useQuery({
    queryKey: ['admin-promotions-for-select'],
    queryFn: () => api.get<{ data: { id: string; name: string }[] }>('/admin/promotions', { per_page: 100 }),
  });
  const promotions = promosData?.data || [];

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<CouponFormValues>({
    resolver: zodResolver(couponFormSchema),
    defaultValues: {
      code: '', type: 'percentage_discount', discount_value: 0,
      min_cart_total: 0, usage_limit_total: null, usage_limit_per_user: null,
      starts_at: '', ends_at: '', is_active: true, promotion_id: null,
    },
  });

  const createMutation = useMutation({
    mutationFn: (body: CouponFormValues) => api.post('/admin/promotions', {
      ...body,
      name: `Cupom ${body.code}`,
      description: '',
      coupon_code: body.code,
      discount_value: body.discount_value,
      stackable: false,
      priority: 0,
    }),
    onSuccess: () => { setSuccess(true); setTimeout(() => router.push('/cupons'), 1000); },
    onError: (err: Error) => setError(err.message),
  });

  const type = watch('type');

  function onSubmit(data: CouponFormValues) {
    setError('');
    createMutation.mutate(data);
  }

  return (
    <div>
      <button onClick={() => router.back()} className="inline-flex items-center gap-1 text-premium-muted hover:text-white mb-4 text-sm">
        <ArrowLeft className="h-4 w-4" /> Voltar
      </button>

      <h1 className="text-2xl font-bold mb-6">Novo Cupom</h1>

      <div className="card-admin p-6 max-w-2xl">
        {error && <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-3 rounded-lg mb-4">{error}</div>}
        {success && <div className="bg-green-500/10 border border-green-500/20 text-green-400 text-sm p-3 rounded-lg mb-4">Cupom criado com sucesso!</div>}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="grid grid-cols-2 gap-5">
            <div>
              <label className="block text-sm text-premium-muted mb-1">Código *</label>
              <input
                {...register('code')}
                className="input-admin w-full uppercase"
                placeholder="EX: BLACKFRIDAY"
                onChange={e => setValue('code', e.target.value.toUpperCase())}
              />
              {errors.code && <p className="text-red-400 text-xs mt-1">{errors.code.message}</p>}
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">Tipo *</label>
              <select {...register('type')} className="input-admin w-full">
                <option value="percentage_discount">Desconto %</option>
                <option value="fixed_discount">Valor Fixo</option>
                <option value="free_shipping">Frete Grátis</option>
              </select>
            </div>
            {type !== 'free_shipping' && (
              <div>
                <label className="block text-sm text-premium-muted mb-1">
                  {type === 'percentage_discount' ? 'Percentual (%)' : 'Valor (R$)'}
                </label>
                <input {...register('discount_value', { valueAsNumber: true })} className="input-admin w-full" type="number" step="0.01" />
                {errors.discount_value && <p className="text-red-400 text-xs mt-1">{errors.discount_value.message}</p>}
              </div>
            )}
            <div>
              <label className="block text-sm text-premium-muted mb-1">Valor Mínimo Carrinho</label>
              <input {...register('min_cart_total', { valueAsNumber: true })} className="input-admin w-full" type="number" step="0.01" />
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">Limite Uso Total</label>
              <input {...register('usage_limit_total', { valueAsNumber: true })} className="input-admin w-full" type="number" placeholder="Ilimitado" />
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">Limite por Usuário</label>
              <input {...register('usage_limit_per_user', { valueAsNumber: true })} className="input-admin w-full" type="number" placeholder="Ilimitado" />
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">Início</label>
              <input {...register('starts_at')} className="input-admin w-full" type="datetime-local" />
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">Fim</label>
              <input {...register('ends_at')} className="input-admin w-full" type="datetime-local" />
            </div>
            <div>
              <label className="block text-sm text-premium-muted mb-1">Promoção Vinculada</label>
              <select {...register('promotion_id')} className="input-admin w-full">
                <option value="">Nenhuma</option>
                {promotions.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-premium-muted">
              <input type="checkbox" {...register('is_active')} className="accent-gold" /> Ativo
            </label>
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <button type="button" onClick={() => router.back()} className="btn-outline px-4 py-2 rounded-lg text-sm">Cancelar</button>
            <button type="submit" disabled={createMutation.isPending} className="btn-gold px-4 py-2 rounded-lg text-sm">
              {createMutation.isPending ? 'Criando...' : 'Criar Cupom'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
