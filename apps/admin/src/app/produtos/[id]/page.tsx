'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft, Save, Plus, Trash2, Star, X, ChevronUp, ChevronDown,
} from 'lucide-react';
import { api } from '@/lib/api';
import ImageUploader from '@/components/ui/ImageUploader';

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const { data: productData, isLoading } = useQuery({
    queryKey: ['admin-product', id],
    queryFn: () => api.get(`/admin/products/${id}`),
    enabled: !!id,
  });

  const product = productData?.data;

  const [form, setForm] = useState({
    name: '', slug: '', short_description: '', description: '',
    brand_id: '', category_id: '', status: 'draft',
    is_featured: false, tags: '', seo_title: '', seo_description: '',
    warranty: '', model_compatible: '', material: '', protection_type: '',
    reinforced_edge: false, accessories_included: '',
  });

  const [variants, setVariants] = useState<any[]>([]);
  const [images, setImages] = useState<any[]>([]);
  const [showUploader, setShowUploader] = useState(false);

  useEffect(() => {
    if (product) {
      setForm({
        name: product.name || '',
        slug: product.slug || '',
        short_description: product.short_description || '',
        description: product.description || '',
        brand_id: product.brand_id || '',
        category_id: product.category_id || '',
        status: product.status || 'draft',
        is_featured: product.is_featured || false,
        tags: product.tags || '',
        seo_title: product.seo_title || '',
        seo_description: product.seo_description || '',
        warranty: product.warranty || '',
        model_compatible: product.model_compatible || '',
        material: product.material || '',
        protection_type: product.protection_type || '',
        reinforced_edge: product.reinforced_edge || false,
        accessories_included: product.accessories_included || '',
      });
      setVariants(
        (product.variants || []).map((v: any) => ({
          id: v.id,
          sku: v.sku || '',
          name: v.name || '',
          color: v.color || '',
          storage: v.storage || '',
          ram: v.ram || '',
          condition: v.condition || 'new',
          price: v.price || 0,
          promotional_price: v.promotional_price ?? null,
          cost_price: v.cost_price ?? null,
          weight_grams: v.weight_grams || 0,
          stock_quantity: v.stock_quantity || 0,
          is_active: v.is_active ?? true,
        }))
      );
      setImages(
        (product.images || []).map((img: any) => ({
          id: img.id,
          url: img.url || '',
          alt_text: img.alt_text || '',
          sort_order: img.sort_order || 0,
          is_primary: img.is_primary || false,
        }))
      );
    }
  }, [product]);

  const updateMutation = useMutation({
    mutationFn: (body: any) => api.patch(`/admin/products/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-product', id] });
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      setSuccess('Produto atualizado com sucesso!');
      setTimeout(() => setSuccess(''), 3000);
    },
    onError: (err: Error) => setError(err.message),
  });

  function updateField(field: string, value: any) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function addVariant() {
    setVariants([...variants, {
      sku: '', name: '', color: '', storage: '', ram: '', condition: 'new',
      price: 0, promotional_price: null, cost_price: null, weight_grams: 0,
      stock_quantity: 10, is_active: true,
    }]);
  }

  function removeVariant(idx: number) {
    setVariants(variants.filter((_, i) => i !== idx));
  }

  function updateVariant(idx: number, field: string, value: any) {
    setVariants(variants.map((v, i) => i === idx ? { ...v, [field]: value } : v));
  }

  function handleUploadComplete(uploadedImage: any) {
    setImages((prev) => [...prev, {
      id: uploadedImage.id,
      url: uploadedImage.url || '',
      alt_text: uploadedImage.alt_text || '',
      sort_order: uploadedImage.sort_order ?? prev.length,
      is_primary: uploadedImage.is_primary || false,
    }]);
    setShowUploader(false);
    setSuccess('Imagem adicionada com sucesso!');
    setTimeout(() => setSuccess(''), 3000);
    // Refresh from server
    qc.invalidateQueries({ queryKey: ['admin-product', id] });
  }

  async function deleteImageLocal(idx: number) {
    const img = images[idx];
    if (!img.id) {
      setImages(images.filter((_, i) => i !== idx));
      return;
    }
    try {
      await api.delete(`/admin/media/images/${img.id}`);
      setImages(images.filter((_, i) => i !== idx));
      qc.invalidateQueries({ queryKey: ['admin-product', id] });
    } catch (err: any) {
      setError(err.message || 'Falha ao deletar imagem');
    }
  }

  async function updateImageMeta(idx: number, field: string, value: any) {
    const img = images[idx];
    if (!img.id) return;

    // Update local state immediately
    setImages(images.map((item, i) => i === idx ? { ...item, [field]: value } : item));

    // If setting primary, also update local state for others
    if (field === 'is_primary' && value) {
      setImages((prev) => prev.map((item, i) => ({
        ...item,
        is_primary: i === idx,
      })));
    }

    try {
      const body: Record<string, any> = {};
      if (field === 'is_primary' || field === 'alt_text' || field === 'sort_order') {
        body[field] = value;
        if (field === 'is_primary' && value) {
          // When setting primary, send only is_primary flag
          await api.patch(`/admin/media/images/${img.id}`, { is_primary: true });
        } else {
          await api.patch(`/admin/media/images/${img.id}`, body);
        }
        qc.invalidateQueries({ queryKey: ['admin-product', id] });
      }
    } catch (err: any) {
      setError(err.message || 'Falha ao atualizar imagem');
    }
  }

  function moveImage(fromIdx: number, direction: 'up' | 'down') {
    const toIdx = direction === 'up' ? fromIdx - 1 : fromIdx + 1;
    if (toIdx < 0 || toIdx >= images.length) return;

    const reordered = [...images];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    const updated = reordered.map((img, i) => ({ ...img, sort_order: i }));
    setImages(updated);

    // Persist reorder
    const imageIds = updated.map((img) => img.id);
    api.post('/admin/media/images/reorder', imageIds).catch((err: any) => {
      setError(err.message || 'Falha ao reordenar');
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const variantPayload = variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      name: v.name,
      color: v.color,
      storage: v.storage,
      ram: v.ram,
      condition: v.condition,
      price: v.price,
      promotional_price: v.promotional_price,
      cost_price: v.cost_price,
      weight_grams: v.weight_grams,
      stock_quantity: v.stock_quantity,
      is_active: v.is_active,
    }));
    // Only include images that have IDs and need metadata updates
    const imagePayload = images
      .filter((img) => img.id)
      .map((img) => ({
        id: img.id,
        url: img.url,
        alt_text: img.alt_text,
        sort_order: img.sort_order,
        is_primary: img.is_primary,
      }));
    updateMutation.mutate({ ...form, variants: variantPayload, images: imagePayload });
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-48" />
        <div className="skeleton h-64 w-full" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="text-center py-12">
        <p className="text-premium-muted">Produto nao encontrado</p>
        <button onClick={() => router.push('/produtos')} className="btn-gold mt-4">
          Voltar para produtos
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/produtos')}
            className="p-2 text-premium-muted hover:text-gold transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold">Editar Produto</h1>
            <p className="text-premium-muted text-sm">{product.name}</p>
          </div>
        </div>
        <button
          onClick={handleSubmit}
          disabled={updateMutation.isPending}
          className="inline-flex items-center gap-2 bg-gold text-surface-black px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {updateMutation.isPending ? 'Salvando...' : 'Salvar'}
        </button>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-400 flex items-center gap-2">
          <span className="status-dot status-error" />
          {error}
          <button onClick={() => setError('')} className="ml-auto text-red-400 hover:text-red-300">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {success && (
        <div className="mb-4 px-4 py-3 bg-green-500/10 border border-green-500/20 rounded-xl text-sm text-green-400 flex items-center gap-2">
          <span className="status-dot status-active" />
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <span className="status-dot status-active" />
            Informacoes Basicas
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs text-premium-muted mb-1">Nome *</label>
              <input
                className="input-admin w-full"
                value={form.name}
                onChange={(e) => {
                  updateField('name', e.target.value);
                  if (!form.slug) {
                    updateField('slug', e.target.value.toLowerCase().replace(/\s+/g, '-'));
                  }
                }}
                required
              />
            </div>
            <div>
              <label className="block text-xs text-premium-muted mb-1">Slug</label>
              <input
                className="input-admin w-full"
                value={form.slug}
                onChange={(e) => updateField('slug', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-premium-muted mb-1">Status</label>
              <select
                className="input-admin w-full"
                value={form.status}
                onChange={(e) => updateField('status', e.target.value)}
              >
                <option value="draft">Rascunho</option>
                <option value="published">Publicado</option>
                <option value="archived">Arquivado</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-premium-muted mb-1">Descricao Curta</label>
              <textarea
                className="input-admin w-full h-20 resize-none"
                value={form.short_description}
                onChange={(e) => updateField('short_description', e.target.value)}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-premium-muted mb-1">Descricao Completa</label>
              <textarea
                className="input-admin w-full h-32 resize-none"
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-premium-muted mb-1">Categoria ID</label>
              <input
                className="input-admin w-full"
                value={form.category_id}
                onChange={(e) => updateField('category_id', e.target.value)}
                placeholder="UUID da categoria"
              />
            </div>
            <div>
              <label className="block text-xs text-premium-muted mb-1">Marca ID</label>
              <input
                className="input-admin w-full"
                value={form.brand_id}
                onChange={(e) => updateField('brand_id', e.target.value)}
                placeholder="UUID da marca"
              />
            </div>
          </div>
        </div>

        {/* SEO */}
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4">SEO</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs text-premium-muted mb-1">Titulo SEO</label>
              <input
                className="input-admin w-full"
                value={form.seo_title}
                onChange={(e) => updateField('seo_title', e.target.value)}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-premium-muted mb-1">Descricao SEO</label>
              <textarea
                className="input-admin w-full h-16 resize-none"
                value={form.seo_description}
                onChange={(e) => updateField('seo_description', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs text-premium-muted mb-1">Tags (separadas por virgula)</label>
              <input
                className="input-admin w-full"
                value={form.tags}
                onChange={(e) => updateField('tags', e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2 pt-6">
              <input
                type="checkbox"
                id="is_featured"
                checked={form.is_featured}
                onChange={(e) => updateField('is_featured', e.target.checked)}
                className="accent-gold"
              />
              <label htmlFor="is_featured" className="text-sm text-premium-muted">Produto em Destaque</label>
            </div>
          </div>
        </div>

        {/* Specs */}
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4">Especificacoes</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-premium-muted mb-1">Garantia</label>
              <input className="input-admin w-full" value={form.warranty} onChange={(e) => updateField('warranty', e.target.value)} />
            </div>
            <div>
              <label className="block text-xs text-premium-muted mb-1">Modelo Compativel</label>
              <input className="input-admin w-full" value={form.model_compatible} onChange={(e) => updateField('model_compatible', e.target.value)} />
            </div>
            <div>
              <label className="block text-xs text-premium-muted mb-1">Material</label>
              <input className="input-admin w-full" value={form.material} onChange={(e) => updateField('material', e.target.value)} />
            </div>
            <div>
              <label className="block text-xs text-premium-muted mb-1">Tipo de Protecao</label>
              <input className="input-admin w-full" value={form.protection_type} onChange={(e) => updateField('protection_type', e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="reinforced_edge" checked={form.reinforced_edge} onChange={(e) => updateField('reinforced_edge', e.target.checked)} className="accent-gold" />
              <label htmlFor="reinforced_edge" className="text-sm text-premium-muted">Borda Reforcada</label>
            </div>
            <div>
              <label className="block text-xs text-premium-muted mb-1">Acessorios Inclusos</label>
              <input className="input-admin w-full" value={form.accessories_included} onChange={(e) => updateField('accessories_included', e.target.value)} />
            </div>
          </div>
        </div>

        {/* Variants */}
        <div className="card-admin p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Variantes ({variants.length})</h2>
            <button
              type="button"
              onClick={addVariant}
              className="inline-flex items-center gap-1 text-xs text-gold hover:text-gold-light transition-colors"
            >
              <Plus className="h-3 w-3" /> Adicionar
            </button>
          </div>
          <div className="space-y-4">
            {variants.map((v, idx) => (
              <div key={idx} className="border border-border rounded-xl p-4 bg-surface/30">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs text-premium-muted font-mono">
                    {v.id ? `ID: ${v.id.slice(0, 8)}...` : 'Nova variante'}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeVariant(idx)}
                    className="text-premium-muted hover:text-red-400 transition-colors"
                    disabled={variants.length <= 1}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs text-premium-muted mb-0.5">SKU</label>
                    <input className="input-admin w-full text-sm" value={v.sku} onChange={(e) => updateVariant(idx, 'sku', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-premium-muted mb-0.5">Nome</label>
                    <input className="input-admin w-full text-sm" value={v.name} onChange={(e) => updateVariant(idx, 'name', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-premium-muted mb-0.5">Cor</label>
                    <input className="input-admin w-full text-sm" value={v.color} onChange={(e) => updateVariant(idx, 'color', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-premium-muted mb-0.5">Armazenamento</label>
                    <input className="input-admin w-full text-sm" value={v.storage} onChange={(e) => updateVariant(idx, 'storage', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-premium-muted mb-0.5">RAM</label>
                    <input className="input-admin w-full text-sm" value={v.ram} onChange={(e) => updateVariant(idx, 'ram', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs text-premium-muted mb-0.5">Condicao</label>
                    <select className="input-admin w-full text-sm" value={v.condition} onChange={(e) => updateVariant(idx, 'condition', e.target.value)}>
                      <option value="new">Novo</option>
                      <option value="used">Usado</option>
                      <option value="refurbished">Recondicionado</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-premium-muted mb-0.5">Preco</label>
                    <input type="number" step="0.01" className="input-admin w-full text-sm" value={v.price} onChange={(e) => updateVariant(idx, 'price', parseFloat(e.target.value) || 0)} />
                  </div>
                  <div>
                    <label className="block text-xs text-premium-muted mb-0.5">Preco Promocional</label>
                    <input type="number" step="0.01" className="input-admin w-full text-sm" value={v.promotional_price ?? ''} onChange={(e) => updateVariant(idx, 'promotional_price', e.target.value ? parseFloat(e.target.value) : null)} />
                  </div>
                  <div>
                    <label className="block text-xs text-premium-muted mb-0.5">Preco de Custo</label>
                    <input type="number" step="0.01" className="input-admin w-full text-sm" value={v.cost_price ?? ''} onChange={(e) => updateVariant(idx, 'cost_price', e.target.value ? parseFloat(e.target.value) : null)} />
                  </div>
                  <div>
                    <label className="block text-xs text-premium-muted mb-0.5">Peso (g)</label>
                    <input type="number" className="input-admin w-full text-sm" value={v.weight_grams} onChange={(e) => updateVariant(idx, 'weight_grams', parseInt(e.target.value) || 0)} />
                  </div>
                  <div>
                    <label className="block text-xs text-premium-muted mb-0.5">Estoque</label>
                    <input type="number" className="input-admin w-full text-sm" value={v.stock_quantity} onChange={(e) => updateVariant(idx, 'stock_quantity', parseInt(e.target.value) || 0)} />
                  </div>
                  <div className="flex items-center gap-2 pt-4">
                    <input type="checkbox" id={`active-${idx}`} checked={v.is_active} onChange={(e) => updateVariant(idx, 'is_active', e.target.checked)} className="accent-gold" />
                    <label htmlFor={`active-${idx}`} className="text-xs text-premium-muted">Ativo</label>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Images */}
        <div className="card-admin p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Imagens ({images.length})</h2>
            <button
              type="button"
              onClick={() => setShowUploader(!showUploader)}
              className="inline-flex items-center gap-1 text-xs text-gold hover:text-gold-light transition-colors"
            >
              <Plus className="h-3 w-3" /> Adicionar Imagem
            </button>
          </div>

          {/* Uploader inline */}
          {showUploader && (
            <div className="mb-4">
              <ImageUploader
                productId={id}
                onUploadComplete={handleUploadComplete}
                onCancel={() => setShowUploader(false)}
              />
            </div>
          )}

          {images.length === 0 && !showUploader && (
            <div className="text-center py-8 border border-dashed border-border rounded-xl">
              <p className="text-premium-muted text-sm">Nenhuma imagem cadastrada</p>
              <p className="text-premium-muted/50 text-xs mt-1">
                Clique em &ldquo;Adicionar Imagem&rdquo; para fazer upload
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {images.map((img, idx) => (
              <div key={img.id || idx} className={`relative rounded-xl border-2 overflow-hidden bg-surface-dark ${
                img.is_primary ? 'border-gold shadow-[0_0_12px_rgba(201,168,76,0.15)]' : 'border-border hover:border-border-light'
              }`}>
                {/* Thumbnail */}
                <div className="relative aspect-square bg-surface-dark">
                  {img.url ? (
                    <img src={img.url} alt={img.alt_text} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-premium-muted">
                      Sem imagem
                    </div>
                  )}
                  {/* Primary badge */}
                  {img.is_primary && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 bg-gold text-surface-black text-[10px] font-bold rounded-full flex items-center gap-1">
                      <Star className="h-2.5 w-2.5 fill-current" />
                      Principal
                    </span>
                  )}
                </div>

                {/* Controls */}
                <div className="p-2 space-y-2">
                  <input
                    className="input-admin w-full text-xs py-1 px-2"
                    placeholder="Alt text"
                    value={img.alt_text}
                    onChange={(e) => updateImageMeta(idx, 'alt_text', e.target.value)}
                  />
                  <div className="flex items-center justify-between gap-1">
                    {/* Sort order */}
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => moveImage(idx, 'up')}
                        disabled={idx === 0}
                        className="p-1 text-premium-muted hover:text-gold transition-colors disabled:opacity-30"
                        title="Mover para cima"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImage(idx, 'down')}
                        disabled={idx === images.length - 1}
                        className="p-1 text-premium-muted hover:text-gold transition-colors disabled:opacity-30"
                        title="Mover para baixo"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-[10px] text-premium-muted/50 ml-1">
                        {img.sort_order}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateImageMeta(idx, 'is_primary', !img.is_primary)}
                        className={`p-1 rounded transition-colors ${
                          img.is_primary
                            ? 'text-gold bg-gold/10'
                            : 'text-premium-muted hover:text-gold hover:bg-gold/5'
                        }`}
                        title={img.is_primary ? 'Imagem principal' : 'Definir como principal'}
                      >
                        <Star className={`h-3.5 w-3.5 ${img.is_primary ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteImageLocal(idx)}
                        className="p-1 text-premium-muted hover:text-red-400 transition-colors"
                        title="Remover imagem"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </form>
    </div>
  );
}
