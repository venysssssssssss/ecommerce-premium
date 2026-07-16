'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag, Pencil, Trash2, Search, ChevronLeft, ChevronRight, Zap, Eye, Clock, Copy, ExternalLink } from 'lucide-react';
import { api } from '@/lib/api';
import { PromotionCard, PromotionGrid } from '@/components/promotions/PromotionCard';

interface Promotion {
  id: string;
  name: string;
  description: string;
  type: 'percentage_discount' | 'fixed_discount' | 'free_shipping' | 'buy_x_get_y';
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
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  const [flashForm, setFlashForm] = useState({
    name: 'Pix Relampago',
    product_ids: [] as string[],
    discount_percent: 10,
    duration_hours: 6,
  });

  const [form, setForm] = useState({
    name: '', description: '', type: 'percentage_discount' as Promotion['type'],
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
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-promotions'] }); toastSuccess('Promocao excluida.'); },
  });

  function toastSuccess(msg: string) {
    // Simple inline toast since useToast hook usage varies
    setError('');
    alert(msg);
  }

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
    const p = promo || (editing || { ...form } as any);
    const subtotal = previewSubtotal;
    let discount = 0;
    if (p.type === 'percentage_discount') {
      discount = subtotal * ((p.discount_value || form.discount_value) / 100);
    } else if (p.type === 'fixed_discount') {
      discount = Math.min(p.discount_value || form.discount_value, subtotal);
    } else if (p.type === 'free_shipping') {
      discount = 0;
    }
    const minCart = p.min_cart_total || form.min_cart_total;
    if (minCart > 0 && subtotal < minCart) {
      setPreview({ subtotal, discount: 0, final: subtotal, label: `Carrinho abaixo do minimo (R$ ${minCart.toFixed(2)})` });
      return;
    }
    const final = Math.max(0, subtotal - discount);
    setPreview({ subtotal, discount, final, label: '' });
  }

  // Countdown for Flash Pix
  const [countdown, setCountdown] = useState('');
  useEffect(() => {
    if (!flashResult?.ends_at) return;
    function tick() {
      const diff = new Date(flashResult.ends_at).getTime() - Date.now();
      if (diff <= 0) { setCountdown('Expirado'); return; }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setCountdown(`${h}h ${m}m ${s}s`);
    }
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [flashResult]);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-3">
        <div>
          <h1 className="text-2xl font-bold">Promocoes</h1>
          <p className="text-ink-500 text-sm">{total} promocoes</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => { setViewMode(viewMode === 'cards' ? 'table' : 'cards'); }}
            className="inline-flex items-center gap-2 border border-ink-200 text-ink-500 px-4 py-2 rounded-xl text-sm font-medium hover:text-ink-950 transition-all"
          >
            {viewMode === 'cards' ? 'Tabela' : 'Cards'}
          </button>
          <button
            onClick={() => { setShowFlashPix(true); setFlashResult(null); setError(''); }}
            className="inline-flex items-center gap-2 border border-accent/40 text-green-700 px-4 py-2 rounded-xl text-sm font-semibold hover:bg-green-50 transition-all"
          >
            <Zap className="h-4 w-4" /> Pix Relampago
          </button>
          <button
            onClick={() => { setShowCreate(true); setEditing(null); resetForm(); }}
            className="inline-flex items-center gap-2 bg-accent text-ink-950 px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-md transition-all"
          >
            <Plus className="h-4 w-4" /> Nova Promocao
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-xs mb-4">
        <Search className="input-leading-icon" />
        <input
          placeholder="Buscar promocoes..."
          className="input-admin has-leading-icon w-full"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
        />
      </div>

      {/* Flash Pix Modal */}
      {showFlashPix && (
        <div className="admin-overlay" onClick={() => setShowFlashPix(false)}>
          <div className="admin-dialog card-admin p-6 max-w-xl" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-2 flex items-center gap-2"><Zap className="h-5 w-5 text-green-700" /> Campanha Pix Relampago</h2>
            <p className="text-sm text-ink-500 mb-4">Escolha produtos, desconto e duracao. A campanha gera link e mensagem WhatsApp.</p>
            {error && <div className="bg-[var(--danger-tint)] border border-[var(--danger)]/20 text-[var(--danger)] text-sm p-3 rounded-lg mb-4">{error}</div>}

            {!flashResult ? (
              <form
                onSubmit={(e) => { e.preventDefault(); setError(''); flashPixMutation.mutate(flashForm); }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-sm text-ink-500 mb-1">Nome</label>
                  <input className="input-admin w-full" value={flashForm.name} onChange={e => setFlashForm({ ...flashForm, name: e.target.value })} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm text-ink-500 mb-1">Desconto Pix (%)</label>
                    <input className="input-admin w-full" type="number" min={1} max={90} value={flashForm.discount_percent} onChange={e => setFlashForm({ ...flashForm, discount_percent: Number(e.target.value) })} />
                  </div>
                  <div>
                    <label className="block text-sm text-ink-500 mb-1">Duracao (horas)</label>
                    <input className="input-admin w-full" type="number" min={1} max={168} value={flashForm.duration_hours} onChange={e => setFlashForm({ ...flashForm, duration_hours: Number(e.target.value) })} />
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-ink-500 mb-1">Produtos ({flashForm.product_ids.length})</label>
                  <div className="max-h-48 overflow-y-auto border border-ink-200 rounded-lg p-2 space-y-1 bg-white">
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
                    {products.length === 0 && <p className="text-sm text-ink-500 p-2">Carregando produtos...</p>}
                  </div>
                </div>
                <div className="sticky bottom-0 bg-white p-4 -mx-6 -mb-6 border-t border-ink-200 mt-6 flex justify-end gap-3 pt-2 md:static md:p-0 md:m-0 md:border-none md:bg-transparent md:mt-0">
                  <button type="button" onClick={() => setShowFlashPix(false)} className="btn-outline px-4 py-2 rounded-lg text-sm flex-1 md:flex-none justify-center">Fechar</button>
                  <button type="submit" disabled={flashPixMutation.isPending || flashForm.product_ids.length === 0} className="bg-accent text-ink-950 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 flex-1 md:flex-none justify-center">
                    {flashPixMutation.isPending ? 'Criando...' : 'Criar campanha'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                {/* Countdown timer */}
                {flashResult.ends_at && (
                  <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
                    <p className="text-xs text-green-700 font-medium mb-1">Tempo restante</p>
                    <p className="text-3xl font-bold font-mono text-green-700 countdown-pulse">{countdown}</p>
                  </div>
                )}
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 space-y-2">
                  <p className="text-sm text-green-700 font-semibold">Campanha criada com sucesso!</p>
                  <input className="input-admin w-full text-xs" readOnly value={flashResult.campaign_link} />
                  {flashResult.whatsapp_message && (
                    <>
                      <p className="text-xs font-medium text-ink-500 mt-2">Preview WhatsApp:</p>
                      <div className="bg-[#DCF8C6] border border-[#C8E6C0] rounded-lg p-3 text-sm text-ink-950">
                        {flashResult.whatsapp_message}
                      </div>
                    </>
                  )}
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => { navigator.clipboard.writeText(flashResult.whatsapp_message || ''); }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs border border-green-300 text-green-700 px-3 py-2 rounded-lg hover:bg-green-100 transition-colors"
                    >
                      <Copy className="h-3 w-3" /> Copiar WhatsApp
                    </button>
                    {flashResult.whatsapp_url && (
                      <a
                        href={flashResult.whatsapp_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs bg-green-600 text-white px-3 py-2 rounded-lg hover:bg-green-700 transition-colors"
                      >
                        <ExternalLink className="h-3 w-3" /> Abrir WhatsApp
                      </a>
                    )}
                  </div>
                </div>
                <button onClick={() => { setShowFlashPix(false); setFlashResult(null); }} className="btn-outline w-full text-sm">
                  Fechar
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {(showCreate || editing) && (
        <div className="admin-overlay" onClick={() => { setShowCreate(false); setEditing(null); }}>
          <div className="admin-dialog card-admin p-6 max-w-2xl" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">{editing ? 'Editar Promocao' : 'Nova Promocao'}</h2>
            {error && <div className="bg-[var(--danger-tint)] border border-[var(--danger)]/20 text-[var(--danger)] text-sm p-3 rounded-lg mb-4">{error}</div>}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-ink-500 mb-1">Nome *</label>
                  <input className="input-admin w-full" value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value, coupon_code: form.coupon_code || e.target.value.toLowerCase().replace(/[^a-z0-9]/g, '').toUpperCase().substring(0, 20) })} required />
                </div>
                <div>
                  <label className="block text-sm text-ink-500 mb-1">Tipo</label>
                  <select className="input-admin w-full" value={form.type}
                    onChange={e => setForm({ ...form, type: e.target.value as Promotion['type'] })}>
                    <option value="percentage_discount">Desconto Percentual</option>
                    <option value="fixed_discount">Valor Fixo</option>
                    <option value="free_shipping">Frete Gratis</option>
                    <option value="buy_x_get_y">Compre X Leve Y</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-ink-500 mb-1">Valor do Desconto</label>
                  <input className="input-admin w-full" type="number" step="0.01" value={form.discount_value}
                    onChange={e => setForm({ ...form, discount_value: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="block text-sm text-ink-500 mb-1">Cupom (codigo)</label>
                  <input className="input-admin w-full" value={form.coupon_code}
                    onChange={e => setForm({ ...form, coupon_code: e.target.value.toUpperCase() })} />
                </div>
                <div>
                  <label className="block text-sm text-ink-500 mb-1">Inicio</label>
                  <input className="input-admin w-full" type="datetime-local" value={form.starts_at}
                    onChange={e => setForm({ ...form, starts_at: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm text-ink-500 mb-1">Fim</label>
                  <input className="input-admin w-full" type="datetime-local" value={form.ends_at}
                    onChange={e => setForm({ ...form, ends_at: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm text-ink-500 mb-1">Valor Minimo do Carrinho</label>
                  <input className="input-admin w-full" type="number" step="0.01" value={form.min_cart_total}
                    onChange={e => setForm({ ...form, min_cart_total: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="block text-sm text-ink-500 mb-1">Limite de Uso Total</label>
                  <input className="input-admin w-full" type="number" value={form.usage_limit_total}
                    onChange={e => setForm({ ...form, usage_limit_total: parseInt(e.target.value) || 0 })} />
                </div>
                <div>
                  <label className="block text-sm text-ink-500 mb-1">Prioridade</label>
                  <input className="input-admin w-full" type="number" value={form.priority}
                    onChange={e => setForm({ ...form, priority: parseInt(e.target.value) || 0 })} />
                </div>
              </div>

              {/* Eligibility multi-selects */}
              <div className="space-y-3 pt-2 border-t border-ink-200">
                <p className="text-sm font-medium">Elegibilidade</p>
                <div>
                  <label className="block text-xs text-ink-500 mb-1">Produtos Elegiveis ({form.eligible_product_ids.length})</label>
                  <div className="max-h-32 overflow-y-auto border border-ink-200 rounded-lg p-2 space-y-1 bg-white">
                    {products.slice(0, 50).map(p => (
                      <label key={p.id} className="flex items-center gap-2 text-sm cursor-pointer hover:text-ink-950 py-0.5">
                        <input type="checkbox" className="accent-green-500 rounded"
                          checked={form.eligible_product_ids.includes(p.id)}
                          onChange={() => setForm({ ...form, eligible_product_ids: toggleArrayItem(form.eligible_product_ids, p.id) })} />
                        {p.name}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-ink-500 mb-1">Categorias Elegiveis ({form.eligible_category_ids.length})</label>
                  <div className="max-h-24 overflow-y-auto border border-ink-200 rounded-lg p-2 space-y-1 bg-white">
                    {categories.map(c => (
                      <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer hover:text-ink-950 py-0.5">
                        <input type="checkbox" className="accent-green-500 rounded"
                          checked={form.eligible_category_ids.includes(c.id)}
                          onChange={() => setForm({ ...form, eligible_category_ids: toggleArrayItem(form.eligible_category_ids, c.id) })} />
                        {c.name}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-ink-500 mb-1">Marcas Elegiveis ({form.eligible_brand_ids.length})</label>
                  <div className="max-h-24 overflow-y-auto border border-ink-200 rounded-lg p-2 space-y-1 bg-white">
                    {brands.map(b => (
                      <label key={b.id} className="flex items-center gap-2 text-sm cursor-pointer hover:text-ink-950 py-0.5">
                        <input type="checkbox" className="accent-green-500 rounded"
                          checked={form.eligible_brand_ids.includes(b.id)}
                          onChange={() => setForm({ ...form, eligible_brand_ids: toggleArrayItem(form.eligible_brand_ids, b.id) })} />
                        {b.name}
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 text-sm text-ink-500"><input type="checkbox" className="accent-green-500" checked={form.is_active} onChange={e => setForm({ ...form, is_active: e.target.checked })} /> Ativo</label>
                <label className="flex items-center gap-2 text-sm text-ink-500"><input type="checkbox" className="accent-green-500" checked={form.stackable} onChange={e => setForm({ ...form, stackable: e.target.checked })} /> Acumulavel</label>
                <button type="button" onClick={() => calculatePreview()} className="text-sm text-green-700 hover:underline flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> Preview</button>
              </div>
              <div className="sticky bottom-0 bg-white p-4 -mx-6 -mb-6 border-t border-ink-200 mt-6 flex gap-3 justify-end md:static md:p-0 md:m-0 md:border-none md:bg-transparent md:mt-0">
                <button type="button" onClick={() => { setShowCreate(false); setEditing(null); }} className="btn-outline px-4 py-2 rounded-lg text-sm flex-1 md:flex-none justify-center">Cancelar</button>
                <button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="btn-primary px-4 py-2 rounded-lg text-sm flex-1 md:flex-none justify-center">{editing ? 'Salvar' : 'Criar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {preview && (
        <div className="admin-overlay" onClick={() => setPreview(null)}>
          <div className="card-admin p-6 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">Simulacao de Desconto</h2>
            <div className="space-y-2 mb-4">
              <label className="block text-sm text-ink-500">Valor do Carrinho (R$)</label>
              <input type="number" value={previewSubtotal} onChange={e => setPreviewSubtotal(Number(e.target.value))} className="input-admin w-full" />
              <button onClick={() => calculatePreview()} className="text-xs text-green-700 hover:underline">Recalcular</button>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-ink-500">Subtotal</span><span>R$ {preview.subtotal.toFixed(2)}</span></div>
              <div className="flex justify-between"><span className="text-ink-500">Desconto</span><span className="text-green-700">- R$ {preview.discount.toFixed(2)}</span></div>
              <div className="flex justify-between font-bold text-base pt-2 border-t border-ink-200"><span>Total</span><span className="text-green-700">R$ {preview.final.toFixed(2)}</span></div>
            </div>
            {preview.label && <p className="text-xs text-[#A66A00] mt-3">{preview.label}</p>}
            <button onClick={() => setPreview(null)} className="btn-outline w-full mt-4 text-sm">Fechar</button>
          </div>
        </div>
      )}

      {/* Content: Cards or Table */}
      {viewMode === 'cards' ? (
        isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="card-admin p-5 animate-pulse">
                <div className="h-4 bg-ink-100 rounded w-32 mb-3" />
                <div className="h-8 bg-ink-100 rounded w-24 mb-2" />
                <div className="h-3 bg-ink-100 rounded w-full mb-2" />
                <div className="h-3 bg-ink-100 rounded w-20" />
              </div>
            ))}
          </div>
        ) : promotions.length === 0 ? (
          <div className="card-admin p-12 text-center">
            <Tag className="h-10 w-10 mx-auto mb-3 text-ink-300" />
            <p className="text-ink-500">Nenhuma promocao cadastrada</p>
          </div>
        ) : (
          <PromotionGrid
            promotions={promotions}
            onEdit={startEdit}
            onDelete={(id) => { if (confirm('Excluir promocao?')) deleteMutation.mutate(id); }}
            onPreview={(p) => { setEditing(p); calculatePreview(p); }}
          />
        )
      ) : (
        /* Table view fallback */
        <div className="card-admin overflow-hidden">
          <div className="overflow-x-hidden md:overflow-x-auto">
            <table className="w-full block md:table">
              <thead className="hidden md:table-header-group">
                <tr className="border-b border-ink-200 text-left">
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Nome</th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Tipo</th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Cupom</th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Desconto</th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Usos</th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Status</th>
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase">Acoes</th>
                </tr>
              </thead>
              <tbody className="block md:table-row-group">
                {promotions.map(p => (
                  <tr key={p.id} className="block md:table-row mb-4 md:mb-0 border border-ink-200 md:border-0 md:border-b md:border-ink-200 rounded-lg md:rounded-none p-4 md:p-0 bg-white md:bg-transparent shadow-sm md:shadow-none text-sm hover:bg-ink-50 transition-colors">
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Nome</div>
                      <div className="text-right md:text-left"><p className="font-medium">{p.name}</p><p className="text-xs text-ink-500">{p.description}</p></div>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Tipo</div>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200">{p.type}</span>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Cupom</div>
                      <code className="text-sm font-mono text-green-700">{p.coupon_code || '-'}</code>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Desconto</div>
                      <span>{p.type === 'percentage_discount' ? `${p.discount_value}%` : `R$ ${p.discount_value.toFixed(2)}`}</span>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Usos</div>
                      <span>{p.usage_count}{p.usage_limit_total > 0 ? ` / ${p.usage_limit_total}` : ''}</span>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Status</div>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${p.is_active ? 'bg-green-50 text-green-700' : 'bg-[var(--danger-tint)] text-[var(--danger)]'}`}>{p.is_active ? 'Ativo' : 'Inativo'}</span>
                    </td>
                    <td className="flex md:table-cell items-center justify-between px-0 md:px-4 py-2 md:py-3 border-b border-ink-100 md:border-0 last:border-0">
                      <div className="md:hidden font-medium text-ink-500 mr-4">Acoes</div>
                      <div className="flex gap-1 justify-end md:justify-start">
                        <button onClick={() => startEdit(p)} className="p-1.5 text-ink-500 hover:text-green-700"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => { if (confirm('Excluir promocao?')) deleteMutation.mutate(p.id); }} className="p-1.5 text-ink-500 hover:text-[var(--danger)]"><Trash2 className="h-4 w-4" /></button>
                        <button onClick={() => { setEditing(p); calculatePreview(p); }} className="p-1.5 text-ink-500 hover:text-green-700"><Eye className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <span className="text-xs text-ink-500">Pagina {page} de {pages}</span>
          <div className="flex gap-1">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-1.5 rounded text-ink-500 hover:text-ink-950 disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
            <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={page === pages} className="p-1.5 rounded text-ink-500 hover:text-ink-950 disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
      )}
    </div>
  );
}
