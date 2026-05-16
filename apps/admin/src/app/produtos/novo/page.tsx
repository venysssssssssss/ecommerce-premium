'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save, Plus, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';

function validateForm(form: any, variants: any[]): string[] {
  const errors: string[] = [];
  if (!form.name.trim()) errors.push('Nome do produto e obrigatorio');
  if (!variants.length || !variants.every((v: any) => v.sku.trim())) {
    errors.push('Adicione pelo menos uma variante com SKU preenchido');
  }
  if (!variants.length || !variants.every((v: any) => v.price > 0)) {
    errors.push('Todas as variantes precisam ter preco maior que zero');
  }
  return errors;
}

export default function NovoProdutoPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const [form, setForm] = useState({
    name: '', slug: '', short_description: '', description: '',
    brand_id: '', category_id: '', status: 'published',
    is_featured: false, tags: '', seo_title: '', seo_description: '',
    warranty: '', model_compatible: '', material: '', protection_type: '',
    reinforced_edge: false, accessories_included: '',
  });

  const [variants, setVariants] = useState([{
    sku: '', name: '', color: '', storage: '', ram: '', condition: 'new',
    price: 0, promotional_price: null as number | null,
    cost_price: null as number | null, weight_grams: 0, stock_quantity: 10,
  }]);

  const createMutation = useMutation({
    mutationFn: (body: any) => api.post('/admin/products', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      router.push('/produtos');
    },
    onError: (err: Error) => setError(err.message),
  });

  function addVariant() {
    setVariants([...variants, { sku: '', name: '', color: '', storage: '', ram: '', condition: 'new', price: 0, promotional_price: null, cost_price: null, weight_grams: 0, stock_quantity: 10 }]);
  }

  function removeVariant(idx: number) {
    if (variants.length <= 1) return;
    setVariants(variants.filter((_, i) => i !== idx));
  }

  function updateVariant(idx: number, field: string, value: any) {
    setVariants(variants.map((v, i) => i === idx ? { ...v, [field]: value } : v));
    setValidationErrors([]);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const errors = validateForm(form, variants);
    if (errors.length > 0) {
      setValidationErrors(errors);
      return;
    }

    createMutation.mutate({
      ...form,
      slug: form.slug || form.name.toLowerCase().replace(/\s+/g, '-'),
      variants: variants.map(v => ({ ...v, price: Number(v.price) })),
    });
  }

  function updateField(field: string, value: any) {
    setForm({ ...form, [field]: value });
    setValidationErrors([]);
  }

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => router.back()} className="p-2 text-[#A0A0A0] hover:text-gold transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Novo Produto</h1>
          <p className="text-[#A0A0A0] text-sm">Preencha os dados do produto</p>
        </div>
        <button
          onClick={handleSubmit}
          disabled={createMutation.isPending}
          className="inline-flex items-center gap-2 bg-gold text-[#0A0A0A] px-6 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {createMutation.isPending ? 'Salvando...' : 'Salvar Produto'}
        </button>
      </div>

      {validationErrors.length > 0 && (
        <div className="mb-4 px-4 py-3 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-400">
          <ul className="list-disc list-inside space-y-1">
            {validationErrors.map((err, i) => <li key={i}>{err}</li>)}
          </ul>
        </div>
      )}

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-4 rounded-xl mb-6">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <div className="card-admin p-6">
          <h2 className="text-lg font-semibold mb-4">Informacoes Basicas</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="block text-sm text-[#A0A0A0] mb-1">Nome *</label><input className="input-admin w-full" value={form.name} onChange={e => updateField('name', e.target.value)} required /></div>
            <div><label className="block text-sm text-[#A0A0A0] mb-1">Slug</label><input className="input-admin w-full" value={form.slug} onChange={e => updateField('slug', e.target.value)} placeholder={form.name.toLowerCase().replace(/\s+/g, '-')} /></div>
            <div><label className="block text-sm text-[#A0A0A0] mb-1">Status</label><select className="input-admin w-full" value={form.status} onChange={e => updateField('status', e.target.value)}><option value="draft">Rascunho</option><option value="published">Publicado</option><option value="archived">Arquivado</option></select></div>
            <div><label className="block text-sm text-[#A0A0A0] mb-1">Tags (separadas por virgula)</label><input className="input-admin w-full" value={form.tags} onChange={e => updateField('tags', e.target.value)} /></div>
            <div className="col-span-2"><label className="block text-sm text-[#A0A0A0] mb-1">Descricao Curta</label><input className="input-admin w-full" value={form.short_description} onChange={e => updateField('short_description', e.target.value)} /></div>
            <div className="col-span-2"><label className="block text-sm text-[#A0A0A0] mb-1">Descricao Completa</label><textarea className="input-admin w-full h-32" value={form.description} onChange={e => updateField('description', e.target.value)} /></div>
          </div>
        </div>

        {/* SEO */}
        <div className="card-admin p-6">
          <h2 className="text-lg font-semibold mb-4">SEO</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="block text-sm text-[#A0A0A0] mb-1">Titulo SEO</label><input className="input-admin w-full" value={form.seo_title} onChange={e => updateField('seo_title', e.target.value)} /></div>
            <div><label className="block text-sm text-[#A0A0A0] mb-1">Descricao SEO</label><input className="input-admin w-full" value={form.seo_description} onChange={e => updateField('seo_description', e.target.value)} /></div>
          </div>
        </div>

        {/* Specifications */}
        <div className="card-admin p-6">
          <h2 className="text-lg font-semibold mb-4">Especificacoes</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div><label className="block text-sm text-[#A0A0A0] mb-1">Garantia</label><input className="input-admin w-full" value={form.warranty} onChange={e => updateField('warranty', e.target.value)} /></div>
            <div><label className="block text-sm text-[#A0A0A0] mb-1">Modelo Compativel</label><input className="input-admin w-full" value={form.model_compatible} onChange={e => updateField('model_compatible', e.target.value)} /></div>
            <div><label className="block text-sm text-[#A0A0A0] mb-1">Material</label><input className="input-admin w-full" value={form.material} onChange={e => updateField('material', e.target.value)} /></div>
            <div><label className="block text-sm text-[#A0A0A0] mb-1">Tipo de Protecao</label><input className="input-admin w-full" value={form.protection_type} onChange={e => updateField('protection_type', e.target.value)} /></div>
            <div><label className="block text-sm text-[#A0A0A0] mb-1">Acessorios Inclusos</label><input className="input-admin w-full" value={form.accessories_included} onChange={e => updateField('accessories_included', e.target.value)} /></div>
          </div>
        </div>

        {/* Variants */}
        <div className="card-admin p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Variantes</h2>
            <button type="button" onClick={addVariant} className="inline-flex items-center gap-1 text-sm text-gold hover:underline">
              <Plus className="h-4 w-4" /> Adicionar Variante
            </button>
          </div>
          <div className="space-y-4">
            {variants.map((v, idx) => (
              <div key={idx} className="bg-surface/50 rounded-xl p-4 border border-[#2E2E2E] relative">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-[#F5F5F5]">Variante {idx + 1}</span>
                  {variants.length > 1 && (
                    <button type="button" onClick={() => removeVariant(idx)} className="p-1 text-[#A0A0A0] hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
                  )}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  <div><label className="block text-xs text-[#A0A0A0] mb-1">SKU *</label><input className="input-admin w-full text-sm" value={v.sku} onChange={e => updateVariant(idx, 'sku', e.target.value)} required /></div>
                  <div><label className="block text-xs text-[#A0A0A0] mb-1">Nome</label><input className="input-admin w-full text-sm" value={v.name} onChange={e => updateVariant(idx, 'name', e.target.value)} /></div>
                  <div><label className="block text-xs text-[#A0A0A0] mb-1">Cor</label><input className="input-admin w-full text-sm" value={v.color} onChange={e => updateVariant(idx, 'color', e.target.value)} /></div>
                  <div><label className="block text-xs text-[#A0A0A0] mb-1">Armazenamento</label><input className="input-admin w-full text-sm" value={v.storage} onChange={e => updateVariant(idx, 'storage', e.target.value)} placeholder="128GB" /></div>
                  <div><label className="block text-xs text-[#A0A0A0] mb-1">Preco *</label><input className="input-admin w-full text-sm" type="number" step="0.01" value={v.price} onChange={e => updateVariant(idx, 'price', Number(e.target.value))} required /></div>
                  <div>
                    <label className="block text-xs text-[#A0A0A0] mb-1">Condicao</label>
                    <select className="input-admin w-full text-sm" value={v.condition} onChange={e => updateVariant(idx, 'condition', e.target.value)}>
                      <option value="new">Novo</option>
                      <option value="seminovo">Seminovo</option>
                      <option value="vitrine">Vitrine</option>
                      <option value="open_box">Open Box</option>
                      <option value="desbloqueado">Desbloqueado</option>
                    </select>
                  </div>
                  <div><label className="block text-xs text-[#A0A0A0] mb-1">Preco Promocional</label><input className="input-admin w-full text-sm" type="number" step="0.01" value={v.promotional_price ?? ''} onChange={e => updateVariant(idx, 'promotional_price', e.target.value ? Number(e.target.value) : null)} /></div>
                  <div><label className="block text-xs text-[#A0A0A0] mb-1">Estoque Inicial</label><input className="input-admin w-full text-sm" type="number" value={v.stock_quantity} onChange={e => updateVariant(idx, 'stock_quantity', parseInt(e.target.value) || 0)} /></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </form>
    </div>
  );
}
