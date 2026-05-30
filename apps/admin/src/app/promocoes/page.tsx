'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag, Pencil, Trash2, Search, Eye, ChevronLeft, ChevronRight, Zap } from 'lucide-react';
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
  eligible_product_ids?: string[];
  eligible_category_ids?: string[];
  eligible_brand_ids?: string[];
}

const typeLabels: Record<string, string> = {
  percentage_discount: 'Desconto %',
  fixed_discount: 'Valor Fixo',
  free_shipping: 'Frete Grátis',
  buy_x_get_y: 'Compre X Leve Y',
};

export default function PromocoesPage() {
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [showFlashPix, setShowFlashPix] = useState(false);
  const [flashResult, setFlashResult] = useState<any | null>(null);
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState<{ subtotal: number; discount: number; final: number; label: string } | null>(null);
  const [previewSubtotal, setPreviewSubtotal] = useState(200);

  const [flashForm, setFlashForm] = useState({
    name: 'Pix Relâmpago',
    product_ids: [] as string[],
    discount_percent: 10,
    duration_hours: 6,
  });

  const [form, setForm] = useState({
    name: '', description: '', type: 'percentage_discount',
    discount_value: 0, coupon_code: '', starts_at: '', ends_at: '',
    is_active: true, priority: 0, stackable: false,
    usage_limit_total: 0, usage_limit_per_customer: 0,
    min_cart_total: 0,
    eligible_product_ids: [] as string[],
    eligible_category_ids: [] as string[],
    eligible_brand_ids: [] as string[],
  });

  const { data, isLoading } = useQuery({
    queryKey: ['admin-promotions', search, page],
    queryFn: () => api.get<{ data: Promotion[]; meta: { total: number } }>('/admin/promotions', { search, page, per_page: 20 }),
  });

  const promotions = data?.data || [];
  const total = data?.meta?.total || 0;
  const pages = Math.ceil(total / 20);

  // Data for eligibility selects
  const { data: productsData } = useQuery({
    queryKey: ['admin-products-select'],
    queryFn: () => api.get<{ data: { id: string; name: string }[] }>('/admin/products', { per_page: 200 }),
    enabled: showCreate || !!editing || showFlashPix,
  });
  const { data: categoriesData } = useQuery({
    queryKey: ['admin-categories-select'],
    queryFn: () => api.get<{ data: { id: string; name: string }[] }>('/admin/categories', { per_page: 100 }),
    enabled: showCreate || !!editing,
  });
  const { data: brandsData } = useQuery({
    queryKey: ['admin-brands-select'],
    queryFn: () => api.get<{ data: { id: string; name: string }[] }>('/admin/brands', { per_page: 100 }),
    enabled: showCreate || !!editing,
  });

  const products = productsData?.data || [];
  const categories = categoriesData?.data || [];
  const brands = brandsData?.data || [];

  const createMutation = useMutation({
    mutationFn: (body: any) => api.post('/admin/promotions', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-promotions'] }); setShowCreate(false); resetForm(); },
    onError: (err: Error) => setError(err.message),
  });

  const flashPixMutation = useMutation({
    mutationFn: (body: any) => api.post<{ data: any }>('/admin/campaigns/flash-pix', body),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-promotions'] });
      setFlashResult(res.data);
    },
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
    setForm({ name: '', description: '', type: 'percentage_discount', discount_value: 0, coupon_code: '', starts_at: '', ends_at: '', is_active: true, priority: 0, stackable: false, usage_limit_total: 0, usage_limit_per_customer: 0, min_cart_total: 0, eligible_product_ids: [], eligible_category_ids: [], eligible_brand_ids: [] });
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
      eligible_product_ids: p.eligible_product_ids || [],
      eligible_category_ids: p.eligible_category_ids || [],
      eligible_brand_ids: p.eligible_brand_ids || [],
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload = {
      ...form,
      starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : '',
      ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : '',
      // API expects comma-separated id strings, not arrays.
      eligible_product_ids: form.eligible_product_ids.join(','),
      eligible_category_ids: form.eligible_category_ids.join(','),
      eligible_brand_ids: form.eligible_brand_ids.join(','),
    };
    if (editing) {
      updateMutation.mutate({ id: editing.id, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  }

  function toggleArrayItem(arr: string[], item: string): string[] {
    return arr.includes(item) ? arr.filter(x => x !== item) : [...arr, item];
  }

  function calculatePreview(promo?: Promotion) {
    const p = promo || (editing || { ...form });
    const subtotal = previewSubtotal;
    let discount = 0;
    if (p.type === 'percentage_discount') {
      discount = subtotal * ((p.discount_value || form.discount_value) / 100);
    } else if (p.type === 'fixed_discount') {
      discount = Math.min(p.discount_value || form.discount_value, subtotal);
    } else if (p.type === 'free_shipping') {
      discount = 0; // shipping discount would show separately
    }
    const minCart = p.min_cart_total || form.min_cart_total;
    if (minCart > 0 && subtotal < minCart) {
      setPreview({ subtotal, discount: 0, final: subtotal, label: `Carrinho abaixo do mínimo (R$ ${minCart.toFixed(2)})` });
      return;
    }
    const final = Math.max(0, subtotal - discount);
    setPreview({ subtotal, discount, final, label: '' });
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Promoções</h1>
          <p className="text-premium-muted text-sm">{total} promoções</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { setShowFlashPix(true); setFlashResult(null); setError(''); }}
            className="inline-flex items-center gap-2 border border-gold/40 text-gold px-4 py-2 rounded-xl text-sm font-semibold hover:bg-gold/10 transition-all"
          >
            <Zap className="h-4 w-4" /> Pix Relâmpago
          </button>
          <button
            onClick={() => { setShowCreate(true); setEditing(null); resetForm(); }}
            className="inline-flex items-center gap-2 bg-gold text-surface-black px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all"
          >
            <Plus className="h-4 w-4" /> Nova Promoção
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-xs mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
        <input
          placeholder="Buscar promoções..."
          className="input-admin pl-10 w-full"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
        />
      </div>

      {/* Flash Pix Modal */}
      {showFlashPix && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setShowFlashPix(false)}>
          <div className="card-admin p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-2 flex items-center gap-2"><Zap className="h-5 w-5 text-gold" /> Campanha Pix Relâmpago</h2>
            <p className="text-sm text-premium-muted mb-4">Escolha produtos, desconto e duração. A campanha gera link e mensagem WhatsApp.</p>
            {error && <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-3 rounded-lg mb-4">{error}</div>}
            <form
              onSubmit={(e) => { e.preventDefault(); setError(''); setFlashResult(null); flashPixMutation.mutate(flashForm); }}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm text-premium-muted mb-1">Nome</label>
                <input className="input-admin w-full" value={flashForm.name} onChange={e => setFlashForm({ ...flashForm, name: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Desconto Pix (%)</label>
                  <input className="input-admin w-full" type="number" min={1} max={90} value={flashForm.discount_percent} onChange={e => setFlashForm({ ...flashForm, discount_percent: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Duração (horas)</label>
                  <input className="input-admin w-full" type="number" min={1} max={168} value={flashForm.duration_hours} onChange={e => setFlashForm({ ...flashForm, duration_hours: Number(e.target.value) })} />
                </div>
              </div>
              <div>
                <label className="block text-sm text-premium-muted mb-1">Produtos ({flashForm.product_ids.length})</label>
                <div className="max-h-48 overflow-y-auto border border-border rounded-lg p-2 space-y-1 bg-surface">
                  {products.slice(0, 80).map(p => (
                    <label key={p.id} className="flex items-center gap-2 text-sm p-1 hover:bg-background rounded cursor-pointer">
                      <input
                        type="checkbox"
                        checked={flashForm.product_ids.includes(p.id)}
                        onChange={() => setFlashForm({ ...flashForm, product_ids: toggleArrayItem(flashForm.product_ids, p.id) })}
                      />
                      {p.name}
                    </label>
                  ))}
                  {products.length === 0 && <p className="text-sm text-premium-muted p-2">Carregando produtos...</p>}
                </div>
              </div>
              {flashResult && (
                <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3 space-y-2">
                  <p className="text-sm text-green-400 font-semibold">Campanha criada.</p>
                  <input className="input-admin w-full text-xs" readOnly value={flashResult.campaign_link} />
                  <textarea className="input-admin w-full h-24 text-xs" readOnly value={flashResult.whatsapp_message} />
                </div>
              )}
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowFlashPix(false)} className="btn-outline px-4 py-2 rounded-lg text-sm">Fechar</button>
                <button type="submit" disabled={flashPixMutation.isPending || flashForm.product_ids.length === 0} className="bg-gold text-surface-black px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50">
                  {flashPixMutation.isPending ? 'Criando...' : 'Criar campanha'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {(showCreate || editing) && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => { setShowCreate(false); setEditing(null); }}>
          <div className="card-admin p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">{editing ? 'Editar Promoção' : 'Nova Promoção'}</h2>
            {error && <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-3 rounded-lg mb-4">{error}</div>}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Nome *</label>
                  <input className="input-admin w-full" value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value, coupon_code: form.coupon_code || e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').toUpperCase().substring(0, 20) })} required />
                </div>
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Tipo</label>
                  <select className="input-admin w-full" value={form.type}
                    onChange={e => setForm({ ...form, type: e.target.value })}>
                    <option value="percentage_discount">Desconto Percentual</option>
                    <option value="fixed_discount">Valor Fixo</option>
                    <option value="free_shipping">Frete Grátis</option>
                    <option value="buy_x_get_y">Compre X Leve Y</option>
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

              {/* Eligibility multi-selects */}
              <div className="space-y-3 pt-2 border-t border-border">
                <p className="text-sm font-medium">Elegibilidade</p>

                <div>
                  <label className="block text-xs text-premium-muted mb-1">Produtos Elegíveis ({form.eligible_product_ids.length} selecionados)</label>
                  <div className="max-h-32 overflow-y-auto border border-border rounded-lg p-2 space-y-1 bg-surface">
                    {products.slice(0, 50).map(p => (
                      <label key={p.id} className="flex items-center gap-2 text-sm cursor-pointer hover:text-white py-0.5">
                        <input
                          type="checkbox"
                          className="accent-gold rounded"
                          checked={form.eligible_product_ids.includes(p.id)}
                          onChange={() => setForm({ ...form, eligible_product_ids: toggleArrayItem(form.eligible_product_ids, p.id) })}
                        />
                        {p.name}
                      </label>
                    ))}
                    {products.length === 0 && <p className="text-xs text-premium-muted p-2">Carregando...</p>}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-premium-muted mb-1">Categorias Elegíveis ({form.eligible_category_ids.length} selecionadas)</label>
                  <div className="max-h-24 overflow-y-auto border border-border rounded-lg p-2 space-y-1 bg-surface">
                    {categories.map(c => (
                      <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer hover:text-white py-0.5">
                        <input
                          type="checkbox"
                          className="accent-gold rounded"
                          checked={form.eligible_category_ids.includes(c.id)}
                          onChange={() => setForm({ ...form, eligible_category_ids: toggleArrayItem(form.eligible_category_ids, c.id) })}
                        />
                        {c.name}
                      </label>
                    ))}
                    {categories.length === 0 && <p className="text-xs text-premium-muted p-2">Carregando...</p>}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-premium-muted mb-1">Marcas Elegíveis ({form.eligible_brand_ids.length} selecionadas)</label>
                  <div className="max-h-24 overflow-y-auto border border-border rounded-lg p-2 space-y-1 bg-surface">
                    {brands.map(b => (
                      <label key={b.id} className="flex items-center gap-2 text-sm cursor-pointer hover:text-white py-0.5">
                        <input
                          type="checkbox"
                          className="accent-gold rounded"
                          checked={form.eligible_brand_ids.includes(b.id)}
                          onChange={() => setForm({ ...form, eligible_brand_ids: toggleArrayItem(form.eligible_brand_ids, b.id) })}
                        />
                        {b.name}
                      </label>
                    ))}
                    {brands.length === 0 && <p className="text-xs text-premium-muted p-2">Carregando...</p>}
                  </div>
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
                <button type="button" onClick={() => calculatePreview()} className="text-sm text-gold hover:underline flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5" /> Preview
                </button>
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

      {/* Preview Modal */}
      {preview && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setPreview(null)}>
          <div className="card-admin p-6 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">Simulação de Desconto</h2>
            <div className="space-y-2 mb-4">
              <label className="block text-sm text-premium-muted">Valor do Carrinho (R$)</label>
              <input type="number" value={previewSubtotal} onChange={e => setPreviewSubtotal(Number(e.target.value))} className="input-admin w-full" />
              <button onClick={() => calculatePreview()} className="text-xs text-gold hover:underline">Recalcular</button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-premium-muted">Subtotal</span><span>R$ {preview.subtotal.toFixed(2)}</span></div>
              <div className="flex justify-between"><span className="text-premium-muted">Desconto</span><span className="text-green-400">- R$ {preview.discount.toFixed(2)}</span></div>
              <div className="flex justify-between font-bold text-base pt-2 border-t border-border"><span>Total</span><span className="text-gold">R$ {preview.final.toFixed(2)}</span></div>
            </div>
            {preview.label && <p className="text-xs text-yellow-400 mt-3">{preview.label}</p>}
            <button onClick={() => setPreview(null)} className="btn-outline w-full mt-4 text-sm">Fechar</button>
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
                        <button onClick={() => startEdit(p)} className="p-1.5 text-premium-muted hover:text-gold" title="Editar"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => { if (confirm('Excluir promoção?')) deleteMutation.mutate(p.id); }} className="p-1.5 text-premium-muted hover:text-red-400" title="Excluir"><Trash2 className="h-4 w-4" /></button>
                        <button onClick={() => { calculatePreview(p); }} className="p-1.5 text-premium-muted hover:text-gold" title="Preview"><Eye className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {pages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <span className="text-xs text-premium-muted">Página {page} de {pages}</span>
            <div className="flex gap-1">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-1.5 rounded text-premium-muted hover:text-white disabled:opacity-30">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages} className="p-1.5 rounded text-premium-muted hover:text-white disabled:opacity-30">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
