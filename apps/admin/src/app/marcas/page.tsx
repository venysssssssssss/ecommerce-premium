'use client';

import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag, Pencil, Trash2, Search, Upload, ChevronLeft, ChevronRight, Check, X, Camera } from 'lucide-react';
import { api } from '@/lib/api';
import { SkeletonCards } from '@/components/ui/Skeletons';
import { AdminEmptyState } from '@/components/ui/AdminEmptyState';
import { useToast } from '@/hooks/useToast';

interface Brand {
  id: string;
  name: string;
  slug: string;
  description: string;
  logo_url: string;
  is_active: boolean;
  product_count?: number;
  created_at: string;
}

interface BrandMeta {
  page: number;
  per_page: number;
  total: number;
}

export default function MarcasPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [form, setForm] = useState({ name: '', slug: '', description: '' });
  const [error, setError] = useState('');
  const [slugUniquenessError, setSlugUniquenessError] = useState<string | null>(null);
  const [uploadingLogoFor, setUploadingLogoFor] = useState<string | null>(null);
  const slugCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const perPage = 12;

  const { data, isLoading } = useQuery({
    queryKey: ['admin-brands', search, page, statusFilter],
    queryFn: () => api.get<{ data: Brand[]; meta: BrandMeta }>('/admin/brands', {
      search: search || undefined,
      page,
      per_page: perPage,
      is_active: statusFilter === 'all' ? undefined : statusFilter === 'active',
    }),
  });

  const brands = data?.data || [];
  const meta = data?.meta;
  const totalPages = meta ? Math.ceil(meta.total / perPage) : 1;

  const createMutation = useMutation({
    mutationFn: (body: any) => api.post('/admin/brands', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-brands'] }); setShowCreate(false); resetForm(); toast.success('Marca criada!'); },
    onError: (err: any) => {
      if (err.message?.includes('slug') || err.message?.includes('unique') || err.message?.includes('exist')) {
        setSlugUniquenessError('Este slug ja esta em uso. Tente outro.');
      }
      setError(err.message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...body }: any) => api.patch(`/admin/brands/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-brands'] }); setEditing(null); resetForm(); toast.success('Marca atualizada!'); },
    onError: (err: any) => {
      if (err.message?.includes('slug') || err.message?.includes('unique') || err.message?.includes('exist')) {
        setSlugUniquenessError('Este slug ja esta em uso. Tente outro.');
      }
      setError(err.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/brands/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-brands'] }); toast.success('Marca excluida'); },
    onError: (err: Error) => setError(err.message),
  });

  const logoUploadMutation = useMutation({
    mutationFn: async ({ brandId, file }: { brandId: string; file: File }) => {
      const fd = new FormData();
      fd.append('file', file);
      return api.upload(`/admin/brands/${brandId}/logo`, fd);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-brands'] });
      setUploadingLogoFor(null);
      toast.success('Logo atualizado');
    },
    onError: (err: Error) => {
      setUploadingLogoFor(null);
      toast.error('Erro no upload: ' + err.message);
    },
  });

  function resetForm() { setForm({ name: '', slug: '', description: '' }); setError(''); setSlugUniquenessError(null); }
  function startEdit(brand: Brand) { setEditing(brand); setForm({ name: brand.name, slug: brand.slug, description: brand.description || '' }); }

  function handleNameChange(name: string) {
    const autoSlug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    setForm({ ...form, name, slug: autoSlug });
    setSlugUniquenessError(null);
  }

  function handleSlugChange(slug: string) {
    setForm({ ...form, slug });
    setSlugUniquenessError(null);

    // Debounced uniqueness check
    if (slugCheckTimerRef.current) clearTimeout(slugCheckTimerRef.current);
    slugCheckTimerRef.current = setTimeout(async () => {
      if (!slug || slug === editing?.slug) return;
      try {
        const res = await api.get<{ data: Brand[] }>('/admin/brands', { search: slug, per_page: 1 });
        const exists = res?.data?.some(b => b.slug === slug && b.id !== editing?.id);
        if (exists) {
          setSlugUniquenessError('Este slug ja esta em uso. Tente outro.');
        } else {
          setSlugUniquenessError(null);
        }
      } catch { /* ignore */ }
    }, 500);
  }

  async function handleLogoUpload(brandId: string, file: File) {
    setUploadingLogoFor(brandId);
    logoUploadMutation.mutate({ brandId, file });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (slugUniquenessError) return;
    const payload = { ...form, slug: form.slug || form.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') };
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
          <h1 className="text-2xl font-bold">Marcas</h1>
          <p className="text-ink-500 text-sm">{meta?.total ?? brands.length} marcas</p>
        </div>
        <button
          onClick={() => { setShowCreate(true); setEditing(null); resetForm(); }}
          className="inline-flex items-center gap-2 bg-accent text-ink-950 px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-md transition-all"
        >
          <Plus className="h-4 w-4" /> Nova Marca
        </button>
      </div>

      {/* Create/Edit Modal */}
      {(showCreate || editing) && (
        <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50" onClick={() => { setShowCreate(false); setEditing(null); }}>
          <div className="card-admin p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">{editing ? 'Editar Marca' : 'Nova Marca'}</h2>
            {error && <div className="bg-[var(--danger-tint)] border border-[var(--danger)]/20 text-[var(--danger)] text-sm p-3 rounded-lg mb-4">{error}</div>}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-ink-500 mb-1">Nome *</label>
                <input className="input-admin w-full" value={form.name} onChange={e => handleNameChange(e.target.value)} required />
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">
                  Slug
                  {!editing && form.slug && (
                    <span className="ml-2 text-xs text-ink-400">auto-gerado do nome</span>
                  )}
                </label>
                <input
                  className={`input-admin w-full ${slugUniquenessError ? 'border-[var(--danger)]' : ''}`}
                  value={form.slug}
                  onChange={e => handleSlugChange(e.target.value)}
                />
                {slugUniquenessError && (
                  <p className="text-[var(--danger)] text-xs mt-1 flex items-center gap-1">
                    <X className="h-3 w-3" /> {slugUniquenessError}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Descricao</label>
                <textarea className="input-admin w-full h-20" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
                <p className="text-[10px] text-ink-400 text-right mt-0.5">{form.description.length}/500</p>
              </div>
              <div className="sticky bottom-0 bg-white p-4 -mx-6 -mb-6 border-t border-ink-200 mt-6 flex gap-3 justify-end md:static md:p-0 md:m-0 md:border-none md:bg-transparent md:mt-0">
                <button type="button" onClick={() => { setShowCreate(false); setEditing(null); }} className="btn-outline px-4 py-2 rounded-lg text-sm flex-1 md:flex-none justify-center">Cancelar</button>
                <button type="submit" disabled={createMutation.isPending || updateMutation.isPending || !!slugUniquenessError} className="btn-primary px-4 py-2 rounded-lg text-sm disabled:opacity-50 flex-1 md:flex-none justify-center">
                  {editing ? 'Salvar' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Search + Filters */}
      <div className="flex flex-wrap gap-3 mb-6 items-center">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-500" />
          <input placeholder="Buscar marcas..." className="input-admin pl-10 w-full" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <div className="flex gap-1 bg-white rounded-xl p-1">
          {(['all', 'active', 'inactive'] as const).map(f => (
            <button
              key={f}
              onClick={() => { setStatusFilter(f); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                statusFilter === f ? 'bg-green-50 text-green-700' : 'text-ink-500 hover:text-ink-950'
              }`}
            >
              {f === 'all' ? 'Todos' : f === 'active' ? 'Ativos' : 'Inativos'}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          <SkeletonCards count={6} columns={3} />
        ) : brands.length === 0 ? (
          <div className="col-span-full">
            <AdminEmptyState
              icon={<Tag className="h-12 w-12" />}
              title="Nenhuma marca encontrada"
              description="Cadastre a primeira marca da sua loja."
              action={
                <button
                  onClick={() => { setShowCreate(true); setEditing(null); resetForm(); }}
                  className="bg-accent text-ink-950 px-4 py-2 rounded-xl text-sm font-semibold"
                >
                  Nova Marca
                </button>
              }
            />
          </div>
        ) : (
          brands.map(brand => (
            <div
              key={brand.id}
              className="card-admin p-5 hover:border-green-300 hover:shadow-md transition-all duration-200 group cursor-pointer"
              onClick={() => startEdit(brand)}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  {/* Circular logo */}
                  <div className="relative w-12 h-12 shrink-0">
                    {brand.logo_url ? (
                      <img src={brand.logo_url} alt={brand.name} className="w-12 h-12 rounded-full object-cover border-2 border-ink-100 bg-white" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-accent flex items-center justify-center font-bold text-ink-950 text-lg">
                        {brand.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    {/* Quick logo upload overlay */}
                    <label
                      className="absolute inset-0 rounded-full bg-ink-950/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Alterar logo de ${brand.name}`}
                    >
                      {uploadingLogoFor === brand.id ? (
                        <span className="text-white text-[10px]">carregando...</span>
                      ) : (
                        <Camera className="h-4 w-4 text-white" />
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={e => { const f = e.target.files?.[0]; if (f) handleLogoUpload(brand.id, f); }}
                      />
                    </label>
                  </div>
                  <div>
                    <h3 className="font-semibold text-ink-950 flex items-center gap-2">
                      {brand.name}
                      {brand.product_count != null && brand.product_count > 0 && (
                        <span className="text-xs bg-green-50 text-green-700 px-1.5 py-0.5 rounded-full font-normal">
                          {brand.product_count}
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-ink-500 font-mono">{brand.slug}</p>
                  </div>
                </div>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium border min-w-[52px] text-center`}
                  style={{
                    backgroundColor: brand.is_active ? 'var(--green-50)' : 'var(--danger-tint)',
                    color: brand.is_active ? 'var(--green-700)' : 'var(--danger)',
                    borderColor: brand.is_active ? 'var(--green-200)' : 'transparent',
                  }}
                >
                  {brand.is_active ? 'Ativo' : 'Inativo'}
                </span>
              </div>
              {brand.description && (
                <p className="text-sm text-ink-500 mb-3 line-clamp-2">{brand.description}</p>
              )}
              <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                <button onClick={() => startEdit(brand)} className="p-1.5 text-ink-500 hover:text-green-700 transition-colors" title="Editar"><Pencil className="h-4 w-4" /></button>
                <label className="p-1.5 text-ink-500 hover:text-green-700 transition-colors cursor-pointer" title="Upload logo">
                  <Upload className="h-4 w-4" />
                  <input type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleLogoUpload(brand.id, f); }} />
                </label>
                <button onClick={() => { if (confirm('Excluir marca?')) deleteMutation.mutate(brand.id); }} className="p-1.5 text-ink-500 hover:text-[var(--danger)] transition-colors" title="Excluir"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="p-2 rounded-lg bg-white text-ink-500 hover:text-green-700 disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm text-ink-500">
            Pagina {page} de {totalPages}
          </span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="p-2 rounded-lg bg-white text-ink-500 hover:text-green-700 disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
