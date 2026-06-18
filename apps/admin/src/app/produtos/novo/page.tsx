'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save, Plus, Trash2, ImagePlus, Package, Eye } from 'lucide-react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { api } from '@/lib/api';
import { productFormSchema, type ProductFormValues } from '@/lib/validations';
import ImageUploader from '@/components/ui/ImageUploader';
import { Badge } from '@/components/ui/Badge';

const DRAFT_KEY = 'product_draft';

export default function NovoProdutoPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [serverError, setServerError] = useState('');
  const [uploadedImageIds, setUploadedImageIds] = useState<string[]>([]);
  const [showUploader, setShowUploader] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const autoSaveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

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

  // Load draft from localStorage
  const loadDraft = useCallback(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch { /* ignore */ }
    return null;
  }, []);

  const savedDraft = loadDraft();

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors, isDirty },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: savedDraft || {
      name: '',
      slug: '',
      status: 'published',
      short_description: '',
      description: '',
      category_id: undefined,
      brand_id: undefined,
      tags: '',
      seo: { meta_title: '', meta_description: '', meta_keywords: '' },
      warranty: '',
      model_compatible: '',
      material: '',
      protection_type: '',
      accessories_included: '',
      min_stock: 0,
      variants: [{ sku: '', name: '', color: '', storage: '', price: 0, promotional_price: 0, initial_stock: 10, condition: 'new' }],
    },
  });

  const { fields: variantFields, append, remove } = useFieldArray({ control, name: 'variants' });

  const watchedValues = watch();

  // Auto-save draft every 30s
  useEffect(() => {
    autoSaveTimerRef.current = setInterval(() => {
      if (isDirty) {
        const data = watch();
        localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
        setDraftSavedAt(new Date().toLocaleTimeString('pt-BR'));
      }
    }, 10000); // 10s for responsive feel

    return () => {
      if (autoSaveTimerRef.current) clearInterval(autoSaveTimerRef.current);
    };
  }, [isDirty, watch]);

  // Save draft on form changes (debounced)
  useEffect(() => {
    if (!isDirty) return;
    const timer = setTimeout(() => {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(watchedValues));
      setDraftSavedAt(new Date().toLocaleTimeString('pt-BR'));
    }, 2000);
    return () => clearTimeout(timer);
  }, [watchedValues, isDirty]);

  // Unsaved changes guard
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

  const createMutation = useMutation({
    mutationFn: (body: any) => api.post('/admin/products', body),
    onSuccess: () => {
      localStorage.removeItem(DRAFT_KEY);
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      router.push('/produtos');
    },
    onError: (err: Error) => setServerError(err.message),
  });

  const onSubmit = (values: ProductFormValues) => {
    setServerError('');
    createMutation.mutate({
      ...values,
      slug: values.slug || values.name.toLowerCase().replace(/\s+/g, '-'),
      category_id: values.category_id || null,
      brand_id: values.brand_id || null,
      variants: values.variants.map((v) => ({ ...v, price: Number(v.price) })),
      image_ids: uploadedImageIds,
    });
  };

  function handleUploadComplete(uploaded: any) {
    setUploadedImageIds((prev) => [...prev, uploaded.id]);
    setShowUploader(false);
  }

  function clearDraft() {
    if (confirm('Deseja limpar o rascunho? Esta acao nao pode ser desfeita.')) {
      localStorage.removeItem(DRAFT_KEY);
      window.location.reload();
    }
  }

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => {
          if (isDirty && !confirm('Voce tem um rascunho nao salvo. Deseja sair?')) return;
          router.back();
        }} className="p-2 text-ink-500 hover:text-green-700 transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Novo Produto</h1>
          <p className="text-ink-500 text-sm">Preencha os dados do produto</p>
        </div>
        {savedDraft && (
          <button
            onClick={clearDraft}
            className="text-xs text-ink-500 hover:text-[var(--danger)] transition-colors"
            title="Limpar rascunho"
          >
            Limpar rascunho
          </button>
        )}
        {draftSavedAt && (
          <span className="text-xs text-ink-400 bg-ink-50 px-2 py-1 rounded-full flex items-center gap-1">
            <Eye className="h-3 w-3" /> Rascunho salvo as {draftSavedAt}
          </span>
        )}
        <div className="hidden md:block">
          <button
            onClick={handleSubmit(onSubmit)}
            disabled={createMutation.isPending}
            data-tour="product-submit"
            className="inline-flex items-center gap-2 bg-accent text-ink-950 px-6 py-2 rounded-pill text-sm font-semibold hover:shadow-md transition-all disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {createMutation.isPending ? 'Salvando...' : 'Salvar Produto'}
          </button>
        </div>
      </div>

      {serverError && (
        <div className="bg-[var(--danger-tint)] border border-[var(--danger)]/20 text-[var(--danger)] text-sm p-4 rounded-xl mb-6">{serverError}</div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_280px] gap-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Basic Info */}
          <div className="card-admin p-6" data-tour="product-form">
            <h2 className="text-lg font-semibold mb-4">Informacoes Basicas</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-ink-500 mb-1">Nome *</label>
                <input className={`input-admin w-full ${errors.name ? 'border-[var(--danger)]' : ''}`} {...register('name')} />
                {errors.name && <p className="text-[var(--danger)] text-xs mt-1">{errors.name.message}</p>}
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Slug</label>
                <input className="input-admin w-full" {...register('slug')} placeholder="auto-gerado" />
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Status</label>
                <select className="input-admin w-full" {...register('status')}>
                  <option value="draft">Rascunho</option>
                  <option value="published">Publicado</option>
                  <option value="archived">Arquivado</option>
                </select>
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Marca</label>
                <select className="input-admin w-full" {...register('brand_id')}>
                  <option value="">Nenhuma</option>
                  {brands.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Categoria</label>
                <select className="input-admin w-full" {...register('category_id')}>
                  <option value="">Nenhuma</option>
                  {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Tags (separadas por virgula)</label>
                <input className="input-admin w-full" {...register('tags')} />
              </div>
              <div className="col-span-2">
                <label className="block text-sm text-ink-500 mb-1">Descricao Curta</label>
                <input className="input-admin w-full" {...register('short_description')} />
              </div>
              <div className="col-span-2">
                <label className="block text-sm text-ink-500 mb-1">Descricao Completa</label>
                <textarea className="input-admin w-full h-32" {...register('description')} />
              </div>
            </div>
          </div>

          {/* SEO */}
          <div className="card-admin p-6">
            <h2 className="text-lg font-semibold mb-4">SEO</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-ink-500 mb-1">Titulo SEO</label>
                <input className="input-admin w-full" {...register('seo.meta_title')} />
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Descricao SEO</label>
                <input className="input-admin w-full" {...register('seo.meta_description')} />
              </div>
            </div>
          </div>

          {/* Specifications */}
          <div className="card-admin p-6">
            <h2 className="text-lg font-semibold mb-4">Especificacoes</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div><label className="block text-sm text-ink-500 mb-1">Garantia</label><input className="input-admin w-full" {...register('warranty')} /></div>
              <div><label className="block text-sm text-ink-500 mb-1">Modelo Compativel</label><input className="input-admin w-full" {...register('model_compatible')} /></div>
              <div><label className="block text-sm text-ink-500 mb-1">Material</label><input className="input-admin w-full" {...register('material')} /></div>
              <div><label className="block text-sm text-ink-500 mb-1">Tipo de Protecao</label><input className="input-admin w-full" {...register('protection_type')} /></div>
              <div><label className="block text-sm text-ink-500 mb-1">Acessorios Inclusos</label><input className="input-admin w-full" {...register('accessories_included')} /></div>
              <div><label className="block text-sm text-ink-500 mb-1">Estoque Minimo</label><input type="number" className="input-admin w-full" {...register('min_stock')} /></div>
            </div>
          </div>

          {/* Images */}
          <div className="card-admin p-6" data-tour="product-media">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Imagens ({uploadedImageIds.length})</h2>
              <button type="button" onClick={() => setShowUploader(!showUploader)} className="inline-flex items-center gap-1 text-sm text-green-700 hover:underline">
                <ImagePlus className="h-4 w-4" /> Adicionar Imagem
              </button>
            </div>
            {showUploader && (
              <div className="mb-4">
                <ImageUploader productId="" onUploadComplete={handleUploadComplete} onCancel={() => setShowUploader(false)} />
              </div>
            )}
            {uploadedImageIds.length === 0 && !showUploader && (
              <p className="text-ink-500 text-sm text-center py-4 border border-dashed border-ink-200 rounded-xl">
                As imagens podem ser adicionadas apos salvar o produto.
              </p>
            )}
          </div>

          {/* Variants */}
          <div className="card-admin p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Variantes</h2>
              <button type="button" onClick={() => append({ sku: '', name: '', color: '', storage: '', price: 0, promotional_price: 0, initial_stock: 10, condition: 'new' })} className="inline-flex items-center gap-1 text-sm text-green-700 hover:underline">
                <Plus className="h-4 w-4" /> Adicionar Variante
              </button>
            </div>
            {errors.variants && !Array.isArray(errors.variants) && (
              <p className="text-[var(--danger)] text-xs mb-3">{(errors.variants as any)?.root?.message || (errors.variants as any)?.message || 'Verifique as variantes'}</p>
            )}
            <div className="space-y-4">
              {variantFields.map((field, idx) => (
                <div key={field.id} className="bg-ink-50 rounded-xl p-4 border border-ink-200 relative">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-ink-950">Variante {idx + 1}</span>
                    {variantFields.length > 1 && (
                      <button type="button" onClick={() => remove(idx)} className="p-1 text-ink-500 hover:text-[var(--danger)]"><Trash2 className="h-4 w-4" /></button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                    <div>
                      <label className="block text-xs text-ink-500 mb-1">SKU *</label>
                      <input className={`input-admin w-full text-sm ${errors.variants?.[idx]?.sku ? 'border-[var(--danger)]' : ''}`} {...register(`variants.${idx}.sku`)} />
                      {errors.variants?.[idx]?.sku && <p className="text-[var(--danger)] text-[10px] mt-0.5">{errors.variants[idx]?.sku?.message}</p>}
                    </div>
                    <div><label className="block text-xs text-ink-500 mb-1">Nome</label><input className="input-admin w-full text-sm" {...register(`variants.${idx}.name`)} /></div>
                    <div><label className="block text-xs text-ink-500 mb-1">Cor</label><input className="input-admin w-full text-sm" {...register(`variants.${idx}.color`)} /></div>
                    <div><label className="block text-xs text-ink-500 mb-1">Armazenamento</label><input className="input-admin w-full text-sm" {...register(`variants.${idx}.storage`)} /></div>
                    <div data-tour="product-price">
                      <label className="block text-xs text-ink-500 mb-1">Preco *</label>
                      <input type="number" step="0.01" className="input-admin w-full text-sm" {...register(`variants.${idx}.price`)} />
                      {errors.variants?.[idx]?.price && <p className="text-[var(--danger)] text-[10px] mt-0.5">{errors.variants[idx]?.price?.message}</p>}
                    </div>
                    <div><label className="block text-xs text-ink-500 mb-1">Preco Promocional</label><input type="number" step="0.01" className="input-admin w-full text-sm" {...register(`variants.${idx}.promotional_price`)} /></div>
                    <div data-tour="product-inventory"><label className="block text-xs text-ink-500 mb-1">Estoque Inicial</label><input type="number" className="input-admin w-full text-sm" {...register(`variants.${idx}.initial_stock`)} /></div>
                    <div>
                      <label className="block text-xs text-ink-500 mb-1">Condicao</label>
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

          {/* Sticky Mobile Submit */}
          <div className="sticky bottom-0 bg-white p-4 -mx-4 border-t border-ink-200 z-50 md:hidden mt-8">
            <button
              onClick={handleSubmit(onSubmit)}
              disabled={createMutation.isPending}
              className="w-full inline-flex items-center justify-center gap-2 bg-accent text-ink-950 px-6 py-3 rounded-pill text-sm font-semibold hover:shadow-md transition-all disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {createMutation.isPending ? 'Salvando...' : 'Salvar Produto'}
            </button>
          </div>
        </form>

        {/* Live Preview Sidebar */}
        <div className="hidden xl:block">
          <div className="sticky top-6 space-y-4">
            <div className="card-admin p-4">
              <div className="flex items-center gap-1 text-xs text-ink-500 mb-3">
                <Eye className="h-3 w-3" />
                Preview do Produto
              </div>
              <div className="aspect-square bg-ink-50 rounded-xl mb-3 overflow-hidden border border-ink-200 flex items-center justify-center text-ink-400">
                <Package className="h-8 w-8" />
              </div>
              <h3 className="font-semibold text-ink-950 text-sm mb-1">
                {watch('name') || 'Nome do produto'}
              </h3>
              <div className="flex items-center justify-between mb-2">
                <span className="text-green-700 font-bold text-lg">
                  R$ {Number(watch('variants.0.price') || 0).toFixed(2)}
                </span>
                <Badge variant={watch('status') === 'published' ? 'accent' : watch('status') === 'draft' ? 'warning' : 'danger'}>
                  {watch('status') === 'published' ? 'Publicado' : watch('status') === 'draft' ? 'Rascunho' : 'Arquivado'}
                </Badge>
              </div>
              {isDirty && (
                <p className="text-[10px] text-[var(--warning)] mt-2 flex items-center gap-1">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--warning)]" />
                  Alteracoees nao salvas
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
