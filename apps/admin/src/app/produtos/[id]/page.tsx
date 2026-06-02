'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save, Plus, Trash2, Star, X, ChevronUp, ChevronDown, Info, Search, Settings as SettingsIcon, Layers, Image as ImageIcon, Clock } from 'lucide-react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { api } from '@/lib/api';
import ImageUploader from '@/components/ui/ImageUploader';
import { productFormSchema, type ProductFormValues } from '@/lib/validations';
import type { ApiResponse, Product } from '@fastshopping/types';
import { TabsNav, TabPanel, type Tab } from '@/components/ui/TabsNav';
import { useToast } from '@/hooks/useToast';
import { ProductHistoryTab } from '@/components/products/ProductHistoryTab';

const PRODUCT_TABS: Tab[] = [
  { key: 'detalhes', label: 'Detalhes', icon: Info },
  { key: 'seo', label: 'SEO', icon: Search },
  { key: 'specs', label: 'Especificações', icon: SettingsIcon },
  { key: 'variantes', label: 'Variantes', icon: Layers },
  { key: 'midia', label: 'Mídia', icon: ImageIcon },
  { key: 'historico', label: 'Histórico', icon: Clock },
];

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<string>('detalhes');
  const [serverError, setServerError] = useState('');
  const [success, setSuccess] = useState('');
  const [images, setImages] = useState<any[]>([]);
  const [showUploader, setShowUploader] = useState(false);

  const { data: productData, isLoading: productLoading } = useQuery<ApiResponse<Product>>({
    queryKey: ['admin-product', id],
    queryFn: () => api.get<ApiResponse<Product>>(`/admin/products/${id}`),
    enabled: !!id,
  });

  const { data: brandsData } = useQuery<{ data: any[] }>({
    queryKey: ['brands-list'],
    queryFn: () => api.get('/admin/brands', { per_page: 200 }),
  });
  const brands = brandsData?.data || [];

  const { data: categoriesData } = useQuery<{ data: any[] }>({
    queryKey: ['categories-list'],
    queryFn: () => api.get('/admin/categories', { per_page: 200 }),
  });
  const categories = categoriesData?.data || [];

  const product = productData?.data;

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: '', slug: '', status: 'draft', short_description: '', description: '',
      category_id: undefined, brand_id: undefined, tags: '',
      seo: { meta_title: '', meta_description: '', meta_keywords: '' },
      warranty: '', model_compatible: '', material: '', protection_type: '', accessories_included: '',
      min_stock: 0,
      variants: [{ sku: '', name: '', color: '', storage: '', price: 0, promotional_price: 0, initial_stock: 0, condition: 'new' }],
    },
  });

  const { fields: variantFields, append, remove } = useFieldArray({ control, name: 'variants' });

  useEffect(() => {
    if (product) {
      reset({
        name: product.name || '',
        slug: product.slug || '',
        status: (product.status as any) || 'draft',
        short_description: product.short_description || '',
        description: product.description || '',
        category_id: (product as any).category_id || null,
        brand_id: (product as any).brand_id || null,
        tags: Array.isArray(product.tags) ? product.tags.join(', ') : (product.tags || ''),
        seo: {
          meta_title: product.seo_title || '',
          meta_description: product.seo_description || '',
          meta_keywords: '',
        },
        warranty: product.warranty || '',
        model_compatible: product.model_compatible || '',
        material: product.material || '',
        protection_type: product.protection_type || '',
        accessories_included: product.accessories_included || '',
        min_stock: (product as any).min_stock || 0,
        variants: (product.variants || []).length > 0
          ? (product.variants || []).map((v: any) => ({
              id: v.id,
              sku: v.sku || '',
              name: v.name || '',
              color: v.color || '',
              storage: v.storage || '',
              price: v.price || 0,
              promotional_price: v.promotional_price ?? 0,
              initial_stock: v.stock_quantity || 0,
              condition: v.condition || 'new',
            }))
          : [{ sku: '', name: '', color: '', storage: '', price: 0, promotional_price: 0, initial_stock: 0, condition: 'new' }],
      });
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
  }, [product, reset]);

  useEffect(() => {
    function handleBeforeUnload(e: BeforeUnloadEvent) {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const updateMutation = useMutation({
    mutationFn: (body: any) => api.patch(`/admin/products/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-product', id] });
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      toast.success('Produto atualizado com sucesso!');
    },
    onError: (err: Error) => {
      setServerError(err.message);
      toast.error(err.message);
    },
  });

  const onSubmit = (values: ProductFormValues) => {
    setServerError('');
    const variantPayload = values.variants.map((v) => ({
      id: (v as any).id,
      sku: v.sku,
      name: v.name,
      color: v.color,
      storage: v.storage,
      condition: v.condition,
      price: Number(v.price),
      promotional_price: v.promotional_price || null,
      stock_quantity: v.initial_stock,
      is_active: true,
    }));
    const imagePayload = images
      .filter((img) => img.id)
      .map((img) => ({
        id: img.id,
        url: img.url,
        alt_text: img.alt_text,
        sort_order: img.sort_order,
        is_primary: img.is_primary,
      }));
    updateMutation.mutate({
      ...values,
      category_id: values.category_id || null,
      brand_id: values.brand_id || null,
      variants: variantPayload,
      images: imagePayload,
    });
  };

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
    qc.invalidateQueries({ queryKey: ['admin-product', id] });
  }

  async function deleteImageLocal(idx: number) {
    const img = images[idx];
    if (!img.id) { setImages(images.filter((_, i) => i !== idx)); return; }
    try {
      await api.delete(`/admin/media/images/${img.id}`);
      setImages(images.filter((_, i) => i !== idx));
      qc.invalidateQueries({ queryKey: ['admin-product', id] });
    } catch (err: any) {
      setServerError(err.message || 'Falha ao deletar imagem');
    }
  }

  async function updateImageMeta(idx: number, field: string, value: any) {
    const img = images[idx];
    if (!img.id) return;
    setImages(images.map((item, i) => i === idx ? { ...item, [field]: value } : item));
    if (field === 'is_primary' && value) {
      setImages((prev) => prev.map((item, i) => ({ ...item, is_primary: i === idx })));
    }
    try {
      await api.patch(`/admin/media/images/${img.id}`, { [field]: value });
      qc.invalidateQueries({ queryKey: ['admin-product', id] });
    } catch (err: any) {
      setServerError(err.message || 'Falha ao atualizar imagem');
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
    const imageIds = updated.map((img) => img.id);
    api.post('/admin/media/images/reorder', imageIds).catch((err: any) => {
      setServerError(err.message || 'Falha ao reordenar');
    });
  }

  if (productLoading) {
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
        <p className="text-[#A0A0A0]">Produto nao encontrado</p>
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
            onClick={() => {
              if (isDirty && !confirm('Voce tem alteracoes nao salvas. Deseja sair?')) return;
              router.push('/produtos');
            }}
            className="p-2 text-[#A0A0A0] hover:text-gold transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold">Editar Produto</h1>
            <p className="text-[#A0A0A0] text-sm">{product.name}</p>
          </div>
        </div>
        <button
          onClick={handleSubmit(onSubmit)}
          disabled={updateMutation.isPending}
          className="inline-flex items-center gap-2 bg-gold text-[#0A0A0A] px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {updateMutation.isPending ? 'Salvando...' : 'Salvar'}
        </button>
      </div>

      {serverError && (
        <div className="mb-4 px-4 py-3 bg-red-500/10 border border-red-500/20 rounded-xl text-sm text-red-400 flex items-center gap-2">
          <span className="status-dot status-error" />{serverError}
          <button onClick={() => setServerError('')} className="ml-auto text-red-400 hover:text-red-300"><X className="h-4 w-4" /></button>
        </div>
      )}

      {success && (
        <div className="mb-4 px-4 py-3 bg-green-500/10 border border-green-500/20 rounded-xl text-sm text-green-400 flex items-center gap-2">
          <span className="status-dot status-active" />{success}
        </div>
      )}

      <TabsNav tabs={PRODUCT_TABS} activeTab={activeTab} onTabChange={setActiveTab} />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <TabPanel tabKey="detalhes" activeTab={activeTab}>
        {/* Basic Info */}
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <span className="status-dot status-active" /> Informacoes Basicas
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs text-[#A0A0A0] mb-1">Nome *</label>
              <input className="input-admin w-full" {...register('name')} />
              {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name.message}</p>}
            </div>
            <div>
              <label className="block text-xs text-[#A0A0A0] mb-1">Slug</label>
              <input className="input-admin w-full" {...register('slug')} />
            </div>
            <div>
              <label className="block text-xs text-[#A0A0A0] mb-1">Status</label>
              <select className="input-admin w-full" {...register('status')}>
                <option value="draft">Rascunho</option>
                <option value="published">Publicado</option>
                <option value="archived">Arquivado</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#A0A0A0] mb-1">Marca</label>
              <select className="input-admin w-full" {...register('brand_id')}>
                <option value="">Nenhuma</option>
                {brands.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#A0A0A0] mb-1">Categoria</label>
              <select className="input-admin w-full" {...register('category_id')}>
                <option value="">Nenhuma</option>
                {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-[#A0A0A0] mb-1">Descricao Curta</label>
              <textarea className="input-admin w-full h-20 resize-none" {...register('short_description')} />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-[#A0A0A0] mb-1">Descricao Completa</label>
              <textarea className="input-admin w-full h-32 resize-none" {...register('description')} />
            </div>
            <div>
              <label className="block text-xs text-[#A0A0A0] mb-1">Tags (separadas por virgula)</label>
              <input className="input-admin w-full" {...register('tags')} />
            </div>
          </div>
        </div>
        </TabPanel>

        <TabPanel tabKey="seo" activeTab={activeTab}>
        {/* SEO */}
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4">SEO</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs text-[#A0A0A0] mb-1">Titulo SEO</label>
              <input className="input-admin w-full" {...register('seo.meta_title')} />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-[#A0A0A0] mb-1">Descricao SEO</label>
              <input className="input-admin w-full" {...register('seo.meta_description')} />
            </div>
          </div>
        </div>
        </TabPanel>

        <TabPanel tabKey="specs" activeTab={activeTab}>
        {/* Specs */}
        <div className="card-admin p-6">
          <h2 className="text-sm font-semibold mb-4">Especificacoes</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label className="block text-xs text-[#A0A0A0] mb-1">Garantia</label><input className="input-admin w-full" {...register('warranty')} /></div>
            <div><label className="block text-xs text-[#A0A0A0] mb-1">Modelo Compativel</label><input className="input-admin w-full" {...register('model_compatible')} /></div>
            <div><label className="block text-xs text-[#A0A0A0] mb-1">Material</label><input className="input-admin w-full" {...register('material')} /></div>
            <div><label className="block text-xs text-[#A0A0A0] mb-1">Tipo de Protecao</label><input className="input-admin w-full" {...register('protection_type')} /></div>
            <div><label className="block text-xs text-[#A0A0A0] mb-1">Acessorios Inclusos</label><input className="input-admin w-full" {...register('accessories_included')} /></div>
            <div><label className="block text-xs text-[#A0A0A0] mb-1">Estoque Minimo (alerta)</label><input type="number" className="input-admin w-full" {...register('min_stock')} /></div>
          </div>
        </div>
        </TabPanel>

        <TabPanel tabKey="variantes" activeTab={activeTab}>
        {/* Variants */}
        <div className="card-admin p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Variantes ({variantFields.length})</h2>
            <button type="button" onClick={() => append({ sku: '', name: '', color: '', storage: '', price: 0, promotional_price: 0, initial_stock: 10, condition: 'new' })} className="inline-flex items-center gap-1 text-xs text-gold hover:text-gold-light transition-colors">
              <Plus className="h-3 w-3" /> Adicionar
            </button>
          </div>
          {errors.variants && !Array.isArray(errors.variants) && (
            <p className="text-red-400 text-xs mb-3">{(errors.variants as any)?.root?.message || 'Verifique as variantes'}</p>
          )}
          <div className="space-y-4">
            {variantFields.map((field, idx) => (
              <div key={field.id} className="border border-[#2E2E2E] rounded-xl p-4 bg-surface/30">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs text-[#A0A0A0] font-mono">
                    {(field as any).id ? `ID: ${(field as any).id?.slice(0, 8)}...` : 'Nova variante'}
                  </span>
                  <button type="button" onClick={() => remove(idx)} className="text-[#A0A0A0] hover:text-red-400 transition-colors" disabled={variantFields.length <= 1}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs text-[#A0A0A0] mb-0.5">SKU *</label>
                    <input className="input-admin w-full text-sm" {...register(`variants.${idx}.sku`)} />
                    {errors.variants?.[idx]?.sku && <p className="text-red-400 text-[10px] mt-0.5">{errors.variants[idx]?.sku?.message}</p>}
                  </div>
                  <div><label className="block text-xs text-[#A0A0A0] mb-0.5">Nome</label><input className="input-admin w-full text-sm" {...register(`variants.${idx}.name`)} /></div>
                  <div><label className="block text-xs text-[#A0A0A0] mb-0.5">Cor</label><input className="input-admin w-full text-sm" {...register(`variants.${idx}.color`)} /></div>
                  <div><label className="block text-xs text-[#A0A0A0] mb-0.5">Armazenamento</label><input className="input-admin w-full text-sm" {...register(`variants.${idx}.storage`)} /></div>
                  <div>
                    <label className="block text-xs text-[#A0A0A0] mb-0.5">Preco *</label>
                    <input type="number" step="0.01" className="input-admin w-full text-sm" {...register(`variants.${idx}.price`)} />
                    {errors.variants?.[idx]?.price && <p className="text-red-400 text-[10px] mt-0.5">{errors.variants[idx]?.price?.message}</p>}
                  </div>
                  <div><label className="block text-xs text-[#A0A0A0] mb-0.5">Preco Promocional</label><input type="number" step="0.01" className="input-admin w-full text-sm" {...register(`variants.${idx}.promotional_price`)} /></div>
                  <div><label className="block text-xs text-[#A0A0A0] mb-0.5">Estoque</label><input type="number" className="input-admin w-full text-sm" {...register(`variants.${idx}.initial_stock`)} /></div>
                  <div>
                    <label className="block text-xs text-[#A0A0A0] mb-0.5">Condicao</label>
                    <select className="input-admin w-full text-sm" {...register(`variants.${idx}.condition`)}>
                      <option value="new">Novo</option>
                      <option value="seminovo">Seminovo</option>
                      <option value="vitrine">Vitrine</option>
                      <option value="open_box">Open Box</option>
                      <option value="desbloqueado">Desbloqueado</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        </TabPanel>

        <TabPanel tabKey="midia" activeTab={activeTab}>
        {/* Images */}
        <div className="card-admin p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Imagens ({images.length})</h2>
            <button type="button" onClick={() => setShowUploader(!showUploader)} className="inline-flex items-center gap-1 text-xs text-gold hover:text-gold-light transition-colors">
              <Plus className="h-3 w-3" /> Adicionar Imagem
            </button>
          </div>

          {showUploader && (
            <div className="mb-4">
              <ImageUploader productId={id} onUploadComplete={handleUploadComplete} onCancel={() => setShowUploader(false)} />
            </div>
          )}

          {images.length === 0 && !showUploader && (
            <div className="text-center py-8 border border-dashed border-[#2E2E2E] rounded-xl">
              <p className="text-[#A0A0A0] text-sm">Nenhuma imagem cadastrada</p>
              <p className="text-[#A0A0A0]/50 text-xs mt-1">Clique em &ldquo;Adicionar Imagem&rdquo; para fazer upload</p>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {images.map((img, idx) => (
              <div key={img.id || idx} className={`relative rounded-xl border-2 overflow-hidden bg-[#121212] ${img.is_primary ? 'border-gold shadow-[0_0_12px_rgba(201,168,76,0.15)]' : 'border-[#2E2E2E] hover:border-[#3E3E3E]'}`}>
                <div className="relative aspect-square bg-[#121212]">
                  {img.url ? (
                    <img src={img.url} alt={img.alt_text} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#A0A0A0]">Sem imagem</div>
                  )}
                  {img.is_primary && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 bg-gold text-[#0A0A0A] text-[10px] font-bold rounded-full flex items-center gap-1">
                      <Star className="h-2.5 w-2.5 fill-current" /> Principal
                    </span>
                  )}
                </div>
                <div className="p-2 space-y-2">
                  <input className="input-admin w-full text-xs py-1 px-2" placeholder="Alt text" value={img.alt_text} onChange={(e) => updateImageMeta(idx, 'alt_text', e.target.value)} />
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-0.5">
                      <button type="button" onClick={() => moveImage(idx, 'up')} disabled={idx === 0} className="p-1 text-[#A0A0A0] hover:text-gold transition-colors disabled:opacity-30"><ChevronUp className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => moveImage(idx, 'down')} disabled={idx === images.length - 1} className="p-1 text-[#A0A0A0] hover:text-gold transition-colors disabled:opacity-30"><ChevronDown className="h-3.5 w-3.5" /></button>
                      <span className="text-[10px] text-[#A0A0A0]/50 ml-1">{img.sort_order}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => updateImageMeta(idx, 'is_primary', !img.is_primary)} className={`p-1 rounded transition-colors ${img.is_primary ? 'text-gold bg-[#C9A84C]/10' : 'text-[#A0A0A0] hover:text-gold hover:bg-[#C9A84C]/5'}`}><Star className={`h-3.5 w-3.5 ${img.is_primary ? 'fill-current' : ''}`} /></button>
                      <button type="button" onClick={() => deleteImageLocal(idx)} className="p-1 text-[#A0A0A0] hover:text-red-400 transition-colors"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        </TabPanel>

        <TabPanel tabKey="historico" activeTab={activeTab}>
          <ProductHistoryTab productId={id} />
        </TabPanel>
      </form>
    </div>
  );
}
