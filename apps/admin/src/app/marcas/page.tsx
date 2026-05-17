'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Tag, Pencil, Trash2, Search, Upload, ChevronLeft, ChevronRight } from 'lucide-react';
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
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [form, setForm] = useState({ name: '', slug: '', description: '' });
  const [error, setError] = useState('');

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
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-brands'] }); setShowCreate(false); resetForm(); },
    onError: (err: Error) => setError(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...body }: any) => api.patch(`/admin/brands/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-brands'] }); setEditing(null); resetForm(); },
    onError: (err: Error) => setError(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/brands/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-brands'] }),
    onError: (err: Error) => setError(err.message),
  });

  function resetForm() { setForm({ name: '', slug: '', description: '' }); setError(''); }
  function startEdit(brand: Brand) { setEditing(brand); setForm({ name: brand.name, slug: brand.slug, description: brand.description }); }

  async function handleLogoUpload(brandId: string, file: File) {
    const fd = new FormData();
    fd.append('file', file);
    await api.upload(`/admin/brands/${brandId}/logo`, fd);
    qc.invalidateQueries({ queryKey: ['admin-brands'] });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (editing) {
      updateMutation.mutate({ id: editing.id, ...form });
    } else {
      createMutation.mutate(form);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Marcas</h1>
          <p className="text-premium-muted text-sm">{meta?.total ?? brands.length} marcas</p>
        </div>
        <button
          onClick={() => { setShowCreate(true); setEditing(null); resetForm(); }}
          className="inline-flex items-center gap-2 bg-gold text-surface-black px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all"
        >
          <Plus className="h-4 w-4" /> Nova Marca
        </button>
      </div>

      {/* Create/Edit Modal */}
      {(showCreate || editing) && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => { setShowCreate(false); setEditing(null); }}>
          <div className="card-admin p-6 w-full max-w-lg" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">{editing ? 'Editar Marca' : 'Nova Marca'}</h2>
            {error && <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-3 rounded-lg mb-4">{error}</div>}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-premium-muted mb-1">Nome *</label>
                <input className="input-admin w-full" value={form.name} onChange={e => setForm({ ...form, name: e.target.value, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })} required />
              </div>
              <div>
                <label className="block text-sm text-premium-muted mb-1">Slug</label>
                <input className="input-admin w-full" value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm text-premium-muted mb-1">Descrição</label>
                <textarea className="input-admin w-full h-20" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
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

      {/* Search + Filters */}
      <div className="flex flex-wrap gap-3 mb-6 items-center">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
          <input placeholder="Buscar marcas..." className="input-admin pl-10 w-full" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <div className="flex gap-1 bg-surface rounded-xl p-1">
          {(['all', 'active', 'inactive'] as const).map(f => (
            <button
              key={f}
              onClick={() => { setStatusFilter(f); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                statusFilter === f ? 'bg-gold/10 text-gold' : 'text-premium-muted hover:text-premium-text'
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
                  className="bg-gold text-[#0A0A0A] px-4 py-2 rounded-xl text-sm font-semibold"
                >
                  Nova Marca
                </button>
              }
            />
          </div>
        ) : (
          brands.map(brand => (
            <div key={brand.id} className="card-admin p-5 hover:border-gold/30 transition-all group">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  {brand.logo_url ? (
                    <img src={brand.logo_url} alt={brand.name} className="w-12 h-12 rounded-lg object-cover bg-surface" />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-surface flex items-center justify-center">
                      <Tag className="h-5 w-5 text-premium-muted" />
                    </div>
                  )}
                  <div>
                    <h3 className="font-semibold text-premium-text flex items-center gap-2">
                      {brand.name}
                      {brand.product_count != null && brand.product_count > 0 && (
                        <span className="text-xs bg-gold/10 text-gold px-1.5 py-0.5 rounded-full font-normal">
                          {brand.product_count}
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-premium-muted">{brand.slug}</p>
                  </div>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full ${brand.is_active ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                  {brand.is_active ? 'Ativo' : 'Inativo'}
                </span>
              </div>
              {brand.description && <p className="text-sm text-premium-muted mb-3 line-clamp-2">{brand.description}</p>}
              <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button onClick={() => startEdit(brand)} className="p-1.5 text-premium-muted hover:text-gold transition-colors" title="Editar"><Pencil className="h-4 w-4" /></button>
                <label className="p-1.5 text-premium-muted hover:text-gold transition-colors cursor-pointer" title="Upload logo">
                  <Upload className="h-4 w-4" />
                  <input type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleLogoUpload(brand.id, f); }} />
                </label>
                <button onClick={() => { if (confirm('Excluir marca?')) deleteMutation.mutate(brand.id); }} className="p-1.5 text-premium-muted hover:text-red-400 transition-colors" title="Excluir"><Trash2 className="h-4 w-4" /></button>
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
            className="p-2 rounded-lg bg-surface text-premium-muted hover:text-gold disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm text-premium-muted">
            Página {page} de {totalPages}
          </span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="p-2 rounded-lg bg-surface text-premium-muted hover:text-gold disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
