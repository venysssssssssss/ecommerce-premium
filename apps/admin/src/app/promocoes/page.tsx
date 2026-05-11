'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag, Pencil, Trash2, Search } from 'lucide-react';
import { api } from '@/lib/api';

interface Promotion {
  id: string;
  name: string;
  description: string;
  type: string;
  discount_value: number;
  coupon_code: string;
  is_active: boolean;
  starts_at: string;
  ends_at: string;
  usage_count: number;
  usage_limit_total: number;
  priority: number;
  stackable: boolean;
  min_cart_total: number;
  created_at: string;
}

const typeLabels: Record<string, string> = {
  percentage_discount: 'Desconto %',
  fixed_amount: 'Valor Fixo',
  free_shipping: 'Frete Grátis',
};

export default function PromocoesPage() {
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '', description: '', type: 'percentage_discount',
    discount_value: 0, coupon_code: '', starts_at: '', ends_at: '',
    is_active: true, priority: 0, stackable: false,
    usage_limit_total: 0, usage_limit_per_customer: 0,
    min_cart_total: 0, eligible_product_ids: '', eligible_category_ids: '', eligible_brand_ids: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-promotions'],
    queryFn: () => api.get<{ data: Promotion[]; meta: any }>('/admin/promotions', { per_page: 100 }),
  });

  const promotions = data?.data || [];

  const createMutation = useMutation({
    mutationFn: (body: any) => api.post('/admin/promotions', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-promotions'] }); setShowCreate(false); resetForm(); },
    onError: (err: Error) => setError(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...body }: any) => api.patch(`/admin/promotions/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-promotions'] }); setEditing(null); resetForm(); },
    onError: (err: Error) => setError(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/promotions/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-promotions'] }),
  });

  function resetForm() {
    setForm({ name: '', description: '', type: 'percentage_discount', discount_value: 0, coupon_code: '', starts_at: '', ends_at: '', is_active: true, priority: 0, stackable: false, usage_limit_total: 0, usage_limit_per_customer: 0, min_cart_total: 0, eligible_product_ids: '', eligible_category_ids: '', eligible_brand_ids: '' });
    setError('');
  }

  function startEdit(p: Promotion) {
    setEditing(p);
    setForm({
      name: p.name, description: p.description, type: p.type,
      discount_value: p.discount_value, coupon_code: p.coupon_code || '',
      starts_at: p.starts_at?.slice(0, 16) || '', ends_at: p.ends_at?.slice(0, 16) || '',
      is_active: p.is_active, priority: p.priority, stackable: p.stackable,
      usage_limit_total: p.usage_limit_total, usage_limit_per_customer: 0,
      min_cart_total: p.min_cart_total,
      eligible_product_ids: '', eligible_category_ids: '', eligible_brand_ids: '',
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload = {
      ...form,
      starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : '',
      ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : '',
    };
    if (editing) {
      updateMutation.mutate({ id: editing.id, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Promoções</h1>
          <p className="text-premium-muted text-sm">{promotions.length} promoções</p>
        </div>
        <button
          onClick={() => { setShowCreate(true); setEditing(null); resetForm(); }}
          className="inline-flex items-center gap-2 bg-gold text-surface-black px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all"
        >
          <Plus className="h-4 w-4" /> Nova Promoção
        </button>
      </div>

      {/* Create/Edit Modal */}
      {(showCreate || editing) && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => { setShowCreate(false); setEditing(null); }}>
          <div className="card-admin p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">{editing ? 'Editar Promoção' : 'Nova Promoção'}</h2>
            {error && <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-3 rounded-lg mb-4">{error}</div>}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Nome *</label>
                  <input className="input-admin w-full" value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value, coupon_code: e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').toUpperCase().substring(0, 20) })} required />
                </div>
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Tipo</label>
                  <select className="input-admin w-full" value={form.type}
                    onChange={e => setForm({ ...form, type: e.target.value })}>
                    <option value="percentage_discount">Desconto Percentual</option>
                    <option value="fixed_amount">Valor Fixo</option>
                    <option value="free_shipping">Frete Grátis</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Valor do Desconto</label>
                  <input className="input-admin w-full" type="number" step="0.01" value={form.discount_value}
                    onChange={e => setForm({ ...form, discount_value: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Cupom (código)</label>
                  <input className="input-admin w-full" value={form.coupon_code}
                    onChange={e => setForm({ ...form, coupon_code: e.target.value.toUpperCase() })} />
                </div>
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Início</label>
                  <input className="input-admin w-full" type="datetime-local" value={form.starts_at}
                    onChange={e => setForm({ ...form, starts_at: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Fim</label>
                  <input className="input-admin w-full" type="datetime-local" value={form.ends_at}
                    onChange={e => setForm({ ...form, ends_at: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Valor Mínimo do Carrinho</label>
                  <input className="input-admin w-full" type="number" step="0.01" value={form.min_cart_total}
                    onChange={e => setForm({ ...form, min_cart_total: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Limite de Uso Total</label>
                  <input className="input-admin w-full" type="number" value={form.usage_limit_total}
                    onChange={e => setForm({ ...form, usage_limit_total: parseInt(e.target.value) || 0 })} />
                </div>
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Prioridade</label>
                  <input className="input-admin w-full" type="number" value={form.priority}
                    onChange={e => setForm({ ...form, priority: parseInt(e.target.value) || 0 })} />
                </div>
              </div>
              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 text-sm text-premium-muted">
                  <input type="checkbox" className="accent-gold" checked={form.is_active}
                    onChange={e => setForm({ ...form, is_active: e.target.checked })} /> Ativo
                </label>
                <label className="flex items-center gap-2 text-sm text-premium-muted">
                  <input type="checkbox" className="accent-gold" checked={form.stackable}
                    onChange={e => setForm({ ...form, stackable: e.target.checked })} /> Acumulável
                </label>
              </div>
              <div className="flex gap-3 justify-end">
                <button type="button" onClick={() => { setShowCreate(false); setEditing(null); }} className="btn-outline px-4 py-2 rounded-lg text-sm">Cancelar</button>
                <button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="btn-gold px-4 py-2 rounded-lg text-sm">
                  {editing ? 'Salvar' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="card-admin overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Nome</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Tipo</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Cupom</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Desconto</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Usos</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Status</th>
                <th className="px-4 py-3 text-xs font-medium text-premium-muted uppercase">Ações</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="border-b border-border animate-pulse">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="px-4 py-4"><div className="h-4 bg-surface rounded w-16" /></td>
                    ))}
                  </tr>
                ))
              ) : promotions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-premium-muted">
                    <Tag className="h-8 w-8 mx-auto mb-2 opacity-50" /> Nenhuma promoção cadastrada
                  </td>
                </tr>
              ) : (
                promotions.map(p => (
                  <tr key={p.id} className="border-b border-border hover:bg-surface/50 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-premium-muted">{p.description}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gold/10 text-gold border border-gold/20">
                        {typeLabels[p.type] || p.type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <code className="text-sm font-mono text-gold">{p.coupon_code || '-'}</code>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {p.type === 'percentage_discount' ? `${p.discount_value}%` : `R$ ${p.discount_value.toFixed(2)}`}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {p.usage_count}{p.usage_limit_total > 0 ? ` / ${p.usage_limit_total}` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${p.is_active ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                        {p.is_active ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => startEdit(p)} className="p-1.5 text-premium-muted hover:text-gold"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => { if (confirm('Excluir promoção?')) deleteMutation.mutate(p.id); }} className="p-1.5 text-premium-muted hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
