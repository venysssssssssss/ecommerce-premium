'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save, Plus, Trash2, Star, X, ChevronUp, ChevronDown, Info, Search, Settings as SettingsIcon, Layers, Image as ImageIcon, Clock, Eye, Upload, GripVertical, AlertTriangle } from 'lucide-react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { api } from '@/lib/api';
import ImageUploader from '@/components/ui/ImageUploader';
import { productFormSchema, type ProductFormValues } from '@/lib/validations';
import type { ApiResponse, Product } from '@fastshopping/types';
import { TabsNav, TabPanel, type Tab } from '@/components/ui/TabsNav';
import { Badge } from '@/components/ui/Badge';
import { CountBadge } from '@/components/ui/CountBadge';
import { useToast } from '@/hooks/useToast';
import { ProductHistoryTab } from '@/components/products/ProductHistoryTab';

const PRODUCT_TABS: Tab[] = [
  { key: 'detalhes', label: 'Detalhes', icon: Info },
  { key: 'seo', label: 'SEO', icon: Search },
  { key: 'specs', label: 'Especificacoes', icon: SettingsIcon },
  { key: 'variantes', label: 'Variantes', icon: Layers },
  { key: 'midia', label: 'Midia', icon: ImageIcon },
  { key: 'historico', label: 'Historico', icon: Clock },
];

interface SEOPreviewProps {
  title: string;
  slug: string;
  description: string;
  siteName?: string;
}

function SEOGooglePreview({ title, slug, description, siteName = 'fastshopping.com.br' }: SEOPreviewProps) {
  const titleCount = title.length;
  const descCount = description.length;
  const titleOptimal = titleCount >= 50 && titleCount <= 60;
  const descOptimal = descCount >= 150 && descCount <= 160;

  return (
    <div className="border border-ink-200 rounded-xl p-4 bg-white">
      <p className="text-xs text-ink-500 mb-2 font-medium">Preview do Google</p>
      <div className="space-y-1">
        <p className="text-[#1a0dab] text-lg leading-tight hover:underline cursor-default line-clamp-2">
          {title || 'Titulo SEO aparecera aqui'}
        </p>
        <p className="text-[#006621] text-xs leading-tight">
          https://{siteName}/produtos/{slug || 'slug-do-produto'}
        </p>
        <p className="text-[#545454] text-xs leading-snug line-clamp-2">
          {description || 'A meta descricao aparecera aqui. Mantenha entre 150-160 caracteres para melhor resultado no Google.'}
        </p>
      </div>
      <div className="flex gap-4 mt-3 pt-3 border-t border-ink-100">
        <div className="flex items-center gap-1.5">
          <span className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded ${titleOptimal ? 'bg-green-50 text-green-700' : titleCount > 60 ? 'bg-[var(--danger-tint)] text-[var(--danger)]' : 'bg-ink-100 text-ink-600'}`}>
            {titleCount}
          </span>
          <span className="text-[10px] text-ink-500">Titulo (ideal: 50-60)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded ${descOptimal ? 'bg-green-50 text-green-700' : descCount > 160 ? 'bg-[var(--danger-tint)] text-[var(--danger)]' : 'bg-ink-100 text-ink-600'}`}>
            {descCount}
          </span>
          <span className="text-[10px] text-ink-500">Descricao (ideal: 150-160)</span>
        </div>
      </div>
    </div>
  );
}

function RichTextEditor({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const exec = (cmd: string, val?: string) => {
    document.execCommand(cmd, false, val);
    const el = document.querySelector('[data-rte]') as HTMLElement;
    if (el) onChange(el.innerHTML);
  };

  return (
    <div className="border border-ink-200 rounded-xl overflow-hidden focus-within:border-accent transition-colors">
      <div className="flex gap-1 px-2 py-1.5 border-b border-ink-100 bg-ink-50">
        <button type="button" onClick={() => exec('bold')} className="p-1.5 rounded hover:bg-ink-200 transition-colors text-ink-700" title="Negrito"><strong>B</strong></button>
        <button type="button" onClick={() => exec('italic')} className="p-1.5 rounded hover:bg-ink-200 transition-colors text-ink-700" title="Italico"><em>I</em></button>
        <button type="button" onClick={() => exec('insertUnorderedList')} className="p-1.5 rounded hover:bg-ink-200 transition-colors text-ink-700" title="Lista">&bull;</button>
        <button type="button" onClick={() => {
          const url = prompt('URL do link:');
          if (url) exec('createLink', url);
        }} className="p-1.5 rounded hover:bg-ink-200 transition-colors text-ink-700" title="Link">&#128279;</button>
      </div>
      <div
        data-rte
        contentEditable
        suppressContentEditableWarning
        className="p-3 min-h-[120px] text-sm text-ink-950 focus:outline-none"
        dangerouslySetInnerHTML={{ __html: value }}
        onInput={(e) => onChange((e.target as HTMLElement).innerHTML)}
        {...({ 'data-placeholder': placeholder } as any)}
        role="textbox"
        aria-label={placeholder || 'Editor de texto rico'}
      />
    </div>
  );
}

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
  const [bulkUploadFiles, setBulkUploadFiles] = useState<File[]>([]);
  const [uploadingBulk, setUploadingBulk] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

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
    watch,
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

  const { fields: variantFields, append, remove, swap } = useFieldArray({ control, name: 'variants' });

  const watchedName = watch('name');
  const watchedSlug = watch('slug');
  const watchedStatus = watch('status');
  const watchedSeoTitle = watch('seo.meta_title');
  const watchedSeoDesc = watch('seo.meta_description');
  const watchedPrice = watch('variants.0.price');
  const watchedDescription = watch('description');

  // Track variant tab errors
  const variantTabErrors = errors.variants ? (Array.isArray(errors.variants) ? errors.variants.length : 1) : 0;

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

  const scrollToFirstError = useCallback(() => {
    const firstErrorEl = formRef.current?.querySelector('[data-error]');
    if (firstErrorEl) {
      firstErrorEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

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

  const onInvalidSubmit = () => {
    scrollToFirstError();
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
    qc.invalidateQueries({ queryKey: ['admin-product', id] });
  }

  async function handleBulkUpload() {
    if (bulkUploadFiles.length === 0) return;
    setUploadingBulk(true);
    for (const file of bulkUploadFiles) {
      try {
        const formData = new FormData();
        formData.append('file', file);
        const res = await api.upload<{ data: any }>('/admin/media/upload', formData);
        if (res?.data) {
          setImages((prev) => [...prev, {
            id: res.data.id,
            url: res.data.url || '',
            alt_text: file.name,
            sort_order: prev.length,
            is_primary: prev.length === 0,
          }]);
        }
      } catch {
        // skip failed uploads
      }
    }
    setUploadingBulk(false);
    setBulkUploadFiles([]);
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

  function handleImageDragStart(e: React.DragEvent, idx: number) {
    e.dataTransfer.setData('text/plain', String(idx));
  }

  function handleImageDragOver(e: React.DragEvent) {
    e.preventDefault();
  }

  function handleImageDrop(e: React.DragEvent, dropIdx: number) {
    e.preventDefault();
    const dragIdx = parseInt(e.dataTransfer.getData('text/plain'));
    if (isNaN(dragIdx) || dragIdx === dropIdx) return;
    const reordered = [...images];
    const [moved] = reordered.splice(dragIdx, 1);
    reordered.splice(dropIdx, 0, moved);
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
        <p className="text-ink-500">Produto nao encontrado</p>
        <button onClick={() => router.push('/produtos')} className="btn-primary mt-4">
          Voltar para produtos
        </button>
      </div>
    );
  }

  const primaryImage = images.find((img) => img.is_primary) || images[0];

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
            className="p-2 text-ink-500 hover:text-green-700 transition-colors"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold">Editar Produto</h1>
            <p className="text-ink-500 text-sm">{product.name}</p>
          </div>
        </div>
        <div className="hidden md:block">
          <button
            onClick={handleSubmit(onSubmit, onInvalidSubmit)}
            disabled={updateMutation.isPending}
            className="inline-flex items-center gap-2 bg-accent text-ink-950 px-4 py-2 rounded-pill text-sm font-semibold hover:shadow-md transition-all disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {updateMutation.isPending ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </div>

      {serverError && (
        <div className="mb-4 px-4 py-3 bg-[var(--danger-tint)] border border-[var(--danger)]/20 rounded-xl text-sm text-[var(--danger)] flex items-center gap-2">
          <span className="status-dot status-error" />{serverError}
          <button onClick={() => setServerError('')} className="ml-auto text-[var(--danger)] hover:text-[var(--danger)]"><X className="h-4 w-4" /></button>
        </div>
      )}

      {success && (
        <div className="mb-4 px-4 py-3 bg-green-50 border border-green-200 rounded-xl text-sm text-green-700 flex items-center gap-2">
          <span className="status-dot status-active" />{success}
        </div>
      )}

      <div className="flex gap-6">
        {/* Main content */}
        <div className="flex-1 min-w-0">
          <TabsNav
            tabs={PRODUCT_TABS.map((tab) => {
              let badge: React.ReactNode = undefined;
              if (tab.key === 'variantes' && variantTabErrors > 0) {
                badge = <CountBadge count={variantTabErrors} variant="danger" />;
              }
              return { ...tab, badge };
            })}
            activeTab={activeTab}
            onTabChange={setActiveTab}
          />

          <form ref={formRef} onSubmit={handleSubmit(onSubmit, onInvalidSubmit)} className="space-y-6 mt-4">
            <TabPanel tabKey="detalhes" activeTab={activeTab}>
              <div className="card-admin p-6">
                <h2 className="text-sm font-semibold mb-4 flex items-center gap-2">
                  <span className="status-dot status-active" /> Informacoes Basicas
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2" data-error={errors.name ? 'true' : undefined}>
                    <label className="block text-xs text-ink-500 mb-1">Nome *</label>
                    <input className={`input-admin w-full ${errors.name ? 'border-[var(--danger)]' : ''}`} {...register('name')} />
                    {errors.name && <p className="text-[var(--danger)] text-xs mt-1">{errors.name.message}</p>}
                  </div>
                  <div>
                    <label className="block text-xs text-ink-500 mb-1">Slug</label>
                    <input className="input-admin w-full" {...register('slug')} />
                  </div>
                  <div>
                    <label className="block text-xs text-ink-500 mb-1">Status</label>
                    <select className="input-admin w-full" {...register('status')}>
                      <option value="draft">Rascunho</option>
                      <option value="published">Publicado</option>
                      <option value="archived">Arquivado</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-ink-500 mb-1">Marca</label>
                    <select className="input-admin w-full" {...register('brand_id')}>
                      <option value="">Nenhuma</option>
                      {brands.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-ink-500 mb-1">Categoria</label>
                    <select className="input-admin w-full" {...register('category_id')}>
                      <option value="">Nenhuma</option>
                      {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-ink-500 mb-1">Descricao Curta</label>
                    <textarea className="input-admin w-full h-20 resize-none" {...register('short_description')} />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-ink-500 mb-1">Descricao Completa</label>
                    <RichTextEditor value={watchedDescription || ''} onChange={(v) => {
                      const input = formRef.current?.querySelector('[name="description"]') as HTMLInputElement;
                      if (input) {
                        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
                        nativeInputValueSetter?.call(input, v);
                        input.dispatchEvent(new Event('input', { bubbles: true }));
                      }
                    }} placeholder="Descreva o produto..." />
                    <textarea className="hidden" {...register('description')} />
                  </div>
                  <div>
                    <label className="block text-xs text-ink-500 mb-1">Tags (separadas por virgula)</label>
                    <input className="input-admin w-full" {...register('tags')} />
                  </div>
                </div>
              </div>
            </TabPanel>

            <TabPanel tabKey="seo" activeTab={activeTab}>
              <div className="card-admin p-6">
                <h2 className="text-sm font-semibold mb-4">SEO</h2>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-xs text-ink-500 mb-1">Titulo SEO</label>
                    <input className="input-admin w-full" {...register('seo.meta_title')} />
                  </div>
                  <div>
                    <label className="block text-xs text-ink-500 mb-1">Descricao SEO</label>
                    <input className="input-admin w-full" {...register('seo.meta_description')} />
                  </div>
                  <div className="mt-2">
                    <SEOGooglePreview
                      title={watchedSeoTitle || watchedName || ''}
                      slug={watchedSlug || ''}
                      description={watchedSeoDesc || watchedDescription?.replace(/<[^>]*>/g, '').substring(0, 160) || ''}
                    />
                  </div>
                </div>
              </div>
            </TabPanel>

            <TabPanel tabKey="specs" activeTab={activeTab}>
              <div className="card-admin p-6">
                <h2 className="text-sm font-semibold mb-4">Especificacoes</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div><label className="block text-xs text-ink-500 mb-1">Garantia</label><input className="input-admin w-full" {...register('warranty')} /></div>
                  <div><label className="block text-xs text-ink-500 mb-1">Modelo Compativel</label><input className="input-admin w-full" {...register('model_compatible')} /></div>
                  <div><label className="block text-xs text-ink-500 mb-1">Material</label><input className="input-admin w-full" {...register('material')} /></div>
                  <div><label className="block text-xs text-ink-500 mb-1">Tipo de Protecao</label><input className="input-admin w-full" {...register('protection_type')} /></div>
                  <div><label className="block text-xs text-ink-500 mb-1">Acessorios Inclusos</label><input className="input-admin w-full" {...register('accessories_included')} /></div>
                  <div><label className="block text-xs text-ink-500 mb-1">Estoque Minimo (alerta)</label><input type="number" className="input-admin w-full" {...register('min_stock')} /></div>
                </div>
              </div>
            </TabPanel>

            <TabPanel tabKey="variantes" activeTab={activeTab}>
              <div className="card-admin p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold">Variantes ({variantFields.length})</h2>
                  <button type="button" onClick={() => append({ sku: '', name: '', color: '', storage: '', price: 0, promotional_price: 0, initial_stock: 10, condition: 'new' })} className="inline-flex items-center gap-1 text-xs text-green-700 hover:text-green-700 transition-colors">
                    <Plus className="h-3 w-3" /> Adicionar
                  </button>
                </div>
                {errors.variants && !Array.isArray(errors.variants) && (
                  <p className="text-[var(--danger)] text-xs mb-3">{(errors.variants as any)?.root?.message || 'Verifique as variantes'}</p>
                )}
                <div className="space-y-4">
                  {variantFields.map((field, idx) => (
                    <div key={field.id} className="border border-ink-200 rounded-xl p-4 bg-ink-50 group">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-ink-500 font-mono">
                            {(field as any).id ? `ID: ${(field as any).id?.slice(0, 8)}...` : 'Nova variante'}
                          </span>
                          {(watch(`variants.${idx}.initial_stock`) || 0) <= 0 && (
                            <span className="text-[10px] bg-[var(--danger-tint)] text-[var(--danger)] px-1.5 py-0.5 rounded-full inline-flex items-center gap-1">
                              <AlertTriangle className="h-2.5 w-2.5" /> sem estoque
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          {idx > 0 && (
                            <button type="button" onClick={() => swap(idx, idx - 1)} className="p-1 text-ink-500 hover:text-green-700" title="Mover para cima">
                              <ChevronUp className="h-3 w-3" />
                            </button>
                          )}
                          {idx < variantFields.length - 1 && (
                            <button type="button" onClick={() => swap(idx, idx + 1)} className="p-1 text-ink-500 hover:text-green-700" title="Mover para baixo">
                              <ChevronDown className="h-3 w-3" />
                            </button>
                          )}
                          <button type="button" onClick={() => remove(idx)} className="p-1 text-ink-500 hover:text-[var(--danger)] transition-colors" disabled={variantFields.length <= 1}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-xs text-ink-500 mb-0.5">SKU *</label>
                          <input className={`input-admin w-full text-sm ${errors.variants?.[idx]?.sku ? 'border-[var(--danger)]' : ''}`} {...register(`variants.${idx}.sku`)} />
                          {errors.variants?.[idx]?.sku && <p className="text-[var(--danger)] text-[10px] mt-0.5">{errors.variants[idx]?.sku?.message}</p>}
                        </div>
                        <div><label className="block text-xs text-ink-500 mb-0.5">Nome</label><input className="input-admin w-full text-sm" {...register(`variants.${idx}.name`)} /></div>
                        <div><label className="block text-xs text-ink-500 mb-0.5">Cor</label><input className="input-admin w-full text-sm" {...register(`variants.${idx}.color`)} /></div>
                        <div><label className="block text-xs text-ink-500 mb-0.5">Armazenamento</label><input className="input-admin w-full text-sm" {...register(`variants.${idx}.storage`)} /></div>
                        <div>
                          <label className="block text-xs text-ink-500 mb-0.5">Preco *</label>
                          <input type="number" step="0.01" className="input-admin w-full text-sm" {...register(`variants.${idx}.price`)} />
                          {errors.variants?.[idx]?.price && <p className="text-[var(--danger)] text-[10px] mt-0.5">{errors.variants[idx]?.price?.message}</p>}
                        </div>
                        <div><label className="block text-xs text-ink-500 mb-0.5">Preco Promocional</label><input type="number" step="0.01" className="input-admin w-full text-sm" {...register(`variants.${idx}.promotional_price`)} /></div>
                        <div><label className="block text-xs text-ink-500 mb-0.5">Estoque</label><input type="number" className="input-admin w-full text-sm" {...register(`variants.${idx}.initial_stock`)} /></div>
                        <div>
                          <label className="block text-xs text-ink-500 mb-0.5">Condicao</label>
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
              <div className="card-admin p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-semibold">Imagens ({images.length})</h2>
                  <div className="flex items-center gap-2">
                    {/* Bulk upload */}
                    <label className="inline-flex items-center gap-1 text-xs text-green-700 hover:text-green-700 transition-colors cursor-pointer">
                      <Upload className="h-3 w-3" /> Upload em lote
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files) setBulkUploadFiles(Array.from(e.target.files));
                        }}
                      />
                    </label>
                    {bulkUploadFiles.length > 0 && (
                      <button
                        type="button"
                        onClick={handleBulkUpload}
                        disabled={uploadingBulk}
                        className="text-xs bg-accent text-ink-950 px-2 py-1 rounded font-semibold disabled:opacity-50"
                      >
                        {uploadingBulk ? 'Enviando...' : `Enviar ${bulkUploadFiles.length}`}
                      </button>
                    )}
                    <button type="button" onClick={() => setShowUploader(!showUploader)} className="inline-flex items-center gap-1 text-xs text-green-700 hover:text-green-700 transition-colors">
                      <Plus className="h-3 w-3" /> Adicionar Imagem
                    </button>
                  </div>
                </div>

                {showUploader && (
                  <div className="mb-4">
                    <ImageUploader productId={id} onUploadComplete={handleUploadComplete} onCancel={() => setShowUploader(false)} />
                  </div>
                )}

                {images.length === 0 && !showUploader && (
                  <div className="text-center py-8 border border-dashed border-ink-200 rounded-xl">
                    <p className="text-ink-500 text-sm">Nenhuma imagem cadastrada</p>
                    <p className="text-ink-400 text-xs mt-1">Clique em &ldquo;Adicionar Imagem&rdquo; para fazer upload</p>
                  </div>
                )}

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {images.map((img, idx) => (
                    <div
                      key={img.id || idx}
                      draggable
                      onDragStart={(e) => handleImageDragStart(e, idx)}
                      onDragOver={handleImageDragOver}
                      onDrop={(e) => handleImageDrop(e, idx)}
                      className={`relative rounded-xl border-2 overflow-hidden bg-ink-50 cursor-grab active:cursor-grabbing transition-shadow ${
                        img.is_primary ? 'border-accent shadow-sm ring-1 ring-accent' : 'border-ink-200 hover:border-ink-300'
                      }`}
                    >
                      <div className="relative aspect-square bg-ink-50">
                        {img.url ? (
                          <img src={img.url} alt={img.alt_text} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-ink-500">Sem imagem</div>
                        )}
                        <div className="absolute top-1 left-1 flex items-center gap-1">
                          {img.is_primary && (
                            <span className="px-2 py-0.5 bg-accent text-ink-950 text-[10px] font-bold rounded-full flex items-center gap-1">
                              <Star className="h-2.5 w-2.5 fill-current" /> Principal
                            </span>
                          )}
                        </div>
                        <div className="absolute top-1 right-1 opacity-0 hover:opacity-100 transition-opacity">
                          <button type="button" onClick={() => deleteImageLocal(idx)} className="p-1 bg-white rounded-full text-ink-500 hover:text-[var(--danger)] shadow-sm">
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <div className="p-2 space-y-2">
                        <input className="input-admin w-full text-xs py-1 px-2" placeholder="Alt text" value={img.alt_text} onChange={(e) => updateImageMeta(idx, 'alt_text', e.target.value)} />
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-0.5">
                            <button type="button" onClick={() => moveImage(idx, 'up')} disabled={idx === 0} className="p-1 text-ink-500 hover:text-green-700 transition-colors disabled:opacity-30"><ChevronUp className="h-3.5 w-3.5" /></button>
                            <button type="button" onClick={() => moveImage(idx, 'down')} disabled={idx === images.length - 1} className="p-1 text-ink-500 hover:text-green-700 transition-colors disabled:opacity-30"><ChevronDown className="h-3.5 w-3.5" /></button>
                            <span className="text-[10px] text-ink-400 ml-1">{img.sort_order}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => updateImageMeta(idx, 'is_primary', !img.is_primary)} className={`p-1 rounded transition-colors ${img.is_primary ? 'text-green-700 bg-green-50' : 'text-ink-500 hover:text-green-700 hover:bg-green-50/60'}`}>
                              <Star className={`h-3.5 w-3.5 ${img.is_primary ? 'fill-current' : ''}`} />
                            </button>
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

            {/* Sticky Mobile Submit */}
            <div className="sticky bottom-0 bg-white p-4 -mx-4 border-t border-ink-200 z-50 md:hidden mt-8">
              <button
                type="submit"
                disabled={updateMutation.isPending}
                className="w-full inline-flex items-center justify-center gap-2 bg-accent text-ink-950 px-6 py-3 rounded-pill text-sm font-semibold hover:shadow-md transition-all disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {updateMutation.isPending ? 'Salvando...' : 'Salvar Produto'}
              </button>
            </div>
          </form>
        </div>

        {/* Live Preview Sidebar */}
        <div className="hidden xl:block w-72 shrink-0">
          <div className="sticky top-6 space-y-4">
            <div className="card-admin p-4">
              <div className="flex items-center gap-1 text-xs text-ink-500 mb-3">
                <Eye className="h-3 w-3" />
                Preview do Produto
              </div>

              {/* Preview image */}
              <div className="aspect-square bg-ink-50 rounded-xl mb-3 overflow-hidden border border-ink-200">
                {primaryImage?.url ? (
                  <img src={primaryImage.url} alt={watchedName || 'Preview'} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-ink-400">
                    <ImageIcon className="h-8 w-8" />
                  </div>
                )}
              </div>

              <h3 className="font-semibold text-ink-950 text-sm mb-1">
                {watchedName || 'Nome do produto'}
              </h3>

              <div className="flex items-center justify-between mb-2">
                <span className="text-green-700 font-bold text-lg">
                  {watchedPrice ? `R$ ${Number(watchedPrice).toFixed(2)}` : 'R$ 0,00'}
                </span>
                <Badge variant={watchedStatus === 'published' ? 'accent' : watchedStatus === 'draft' ? 'warning' : 'danger'}>
                  {watchedStatus === 'published' ? 'Publicado' : watchedStatus === 'draft' ? 'Rascunho' : 'Arquivado'}
                </Badge>
              </div>

              {watchedDescription && (
                <p className="text-xs text-ink-500 line-clamp-3 mt-2">
                  {watchedDescription.replace(/<[^>]*>/g, '').substring(0, 120)}
                </p>
              )}

              {images.length > 0 && (
                <div className="flex gap-1 mt-3">
                  {images.slice(0, 4).map((img, i) => (
                    <div key={i} className="w-10 h-10 rounded-md bg-ink-50 border border-ink-200 overflow-hidden">
                      {img.url ? (
                        <img src={img.url} alt="" className="w-full h-full object-cover" />
                      ) : null}
                    </div>
                  ))}
                  {images.length > 4 && (
                    <div className="w-10 h-10 rounded-md bg-ink-100 border border-ink-200 flex items-center justify-center text-[10px] text-ink-500">
                      +{images.length - 4}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
