'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, FolderTree, X, Upload, Info, Eye } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { SkeletonForm } from '@/components/ui/Skeletons';
import { AdminEmptyState } from '@/components/ui/AdminEmptyState';
import { CategoryTree } from '@/components/categories/CategoryTree';

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  parent_id: string | null;
  sort_order: number;
  is_active: boolean;
  seo_title: string;
  seo_description: string;
  product_count?: number;
  children: Category[];
}

export default function CategoriasPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [deleteError, setDeleteError] = useState<{ message: string; affectedProducts?: string[]; subcategories?: string[] } | null>(null);
  const [form, setForm] = useState({
    name: '', slug: '', description: '', parent_id: '' as string | null,
    seo_title: '', seo_description: '', image_url: '', sort_order: 0,
  });
  const [error, setError] = useState('');
  const [slugPreview, setSlugPreview] = useState('');

  const { data: treeData, isLoading } = useQuery({
    queryKey: ['admin-categories-tree'],
    queryFn: () => api.get<{ data: Category[] }>('/admin/categories/tree'),
  });

  const { data: allCatsData } = useQuery({
    queryKey: ['admin-categories-all'],
    queryFn: () => api.get<{ data: Category[] }>('/admin/categories', { include_inactive: true } as any),
  });

  const categories = treeData?.data || [];
  const allCategories = allCatsData?.data || [];

  const createMutation = useMutation({
    mutationFn: (body: any) => api.post('/admin/categories', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      setShowCreate(false);
      resetForm();
      toast.success('Categoria criada com sucesso');
    },
    onError: (err: Error) => setError(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...body }: any) => api.patch(`/admin/categories/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      setEditing(null);
      resetForm();
      toast.success('Categoria atualizada');
    },
    onError: (err: Error) => setError(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/admin/categories/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      setDeleteError(null);
      toast.success('Categoria excluida');
    },
    onError: (err: any) => {
      const msg = err.message || '';
      if (err?.status === 409 || msg.includes('409') || msg.includes('possui') || msg.includes('subcategor')) {
        // Try to parse detail
        setDeleteError({ message: msg || 'Esta categoria possui itens vinculados.' });
      } else {
        setDeleteError({ message: msg || 'Erro ao excluir categoria.' });
      }
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      api.patch(`/admin/categories/${id}`, { is_active }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      toast.success('Status atualizado');
    },
  });

  const reorderMutation = useMutation({
    mutationFn: ({ id, sort_order }: { id: string; sort_order: number }) =>
      api.patch(`/admin/categories/${id}`, { sort_order }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
    },
  });

  function resetForm() {
    setForm({ name: '', slug: '', description: '', parent_id: null, seo_title: '', seo_description: '', image_url: '', sort_order: 0 });
    setError('');
    setSlugPreview('');
  }

  function startEdit(cat: Category) {
    setEditing(cat);
    setForm({
      name: cat.name, slug: cat.slug, description: cat.description || '',
      parent_id: cat.parent_id, seo_title: cat.seo_title || '',
      seo_description: cat.seo_description || '', image_url: cat.image_url || '',
      sort_order: cat.sort_order,
    });
    setSlugPreview(cat.slug);
  }

  function toggleExpand(id: string) {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function handleNameChange(name: string) {
    const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    setForm({ ...form, name, slug });
    setSlugPreview(slug);
  }

  function handleSlugChange(slug: string) {
    setForm({ ...form, slug });
    setSlugPreview(slug);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload = { ...form, parent_id: form.parent_id || null, slug: form.slug || form.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') };
    if (editing) {
      updateMutation.mutate({ id: editing.id, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  }

  function handleMove(catId: string, direction: 'up' | 'down') {
    const findSiblings = (nodes: Category[], target: string): Category[] | null => {
      for (const node of nodes) {
        if (node.id === target) return nodes;
        if (node.children) {
          const found = findSiblings(node.children, target);
          if (found) return found;
        }
      }
      return null;
    };

    const siblings = findSiblings(categories, catId);
    if (!siblings) return;

    const sortedNodes = [...siblings].sort((a, b) => a.sort_order - b.sort_order);
    const idx = sortedNodes.findIndex(n => n.id === catId);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sortedNodes.length) return;

    const currentOrder = sortedNodes[idx].sort_order;
    const swapOrder = sortedNodes[swapIdx].sort_order;
    reorderMutation.mutate({ id: sortedNodes[idx].id, sort_order: swapOrder });
    reorderMutation.mutate({ id: sortedNodes[swapIdx].id, sort_order: currentOrder });
  }

  function handleReorder(catId: string, newIndex: number) {
    const findSiblings = (nodes: Category[], target: string): Category[] | null => {
      for (const node of nodes) {
        if (node.id === target) return nodes;
        if (node.children) {
          const found = findSiblings(node.children, target);
          if (found) return found;
        }
      }
      return null;
    };

    const siblings = findSiblings(categories, catId);
    if (!siblings) return;

    const sortedNodes = [...siblings].sort((a, b) => a.sort_order - b.sort_order);
    const draggedIdx = sortedNodes.findIndex(n => n.id === catId);
    if (draggedIdx < 0 || draggedIdx === newIndex) return;

    const dragged = sortedNodes[draggedIdx];
    sortedNodes.splice(draggedIdx, 1);
    sortedNodes.splice(newIndex, 0, dragged);

    sortedNodes.forEach((node, i) => {
      reorderMutation.mutate({ id: node.id, sort_order: i });
    });
  }

  async function handleDelete(catId: string) {
    const cat = allCategories.find(c => c.id === catId);
    if (!cat) {
      deleteMutation.mutate(catId);
      return;
    }

    const hasChildren = cat.children && cat.children.length > 0;
    const hasProducts = (cat.product_count ?? 0) > 0;

    if (hasChildren || hasProducts) {
      setDeleteError({
        message: `Nao foi possivel excluir "${cat.name}".`,
        subcategories: hasChildren ? cat.children.map(c => c.name) : undefined,
        affectedProducts: hasProducts ? [`${cat.product_count} produto(s) vinculado(s)`] : undefined,
      });
      return;
    }

    deleteMutation.mutate(catId);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Categorias</h1>
          <p className="text-ink-500 text-sm">Gerencie a arvore de categorias — arraste para reordenar</p>
        </div>
        <button
          onClick={() => { setShowCreate(true); setEditing(null); resetForm(); }}
          className="inline-flex items-center gap-2 bg-accent text-ink-950 px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-md transition-all"
        >
          <Plus className="h-4 w-4" /> Nova Categoria
        </button>
      </div>

      {/* Create/Edit Modal */}
      {(showCreate || editing) && (
        <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50" onClick={() => { setShowCreate(false); setEditing(null); }}>
          <div className="card-admin p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">{editing ? 'Editar Categoria' : 'Nova Categoria'}</h2>
            {error && <div className="bg-[var(--danger-tint)] border border-[var(--danger)]/20 text-[var(--danger)] text-sm p-3 rounded-lg mb-4">{error}</div>}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-ink-500 mb-1">Nome *</label>
                <input className="input-admin w-full" value={form.name} onChange={e => handleNameChange(e.target.value)} required />
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">
                  Slug
                  {slugPreview && (
                    <span className="ml-2 text-xs text-ink-400">
                      Preview: <span className="font-mono text-green-700">{slugPreview}</span>
                    </span>
                  )}
                </label>
                <input className="input-admin w-full" value={form.slug} onChange={e => handleSlugChange(e.target.value)} />
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Categoria Pai</label>
                <select className="input-admin w-full" value={form.parent_id || ''} onChange={e => setForm({ ...form, parent_id: e.target.value || null })}>
                  <option value="">Nenhuma (raiz)</option>
                  {allCategories.filter(c => c.id !== editing?.id).map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Descricao</label>
                <textarea className="input-admin w-full h-16" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-ink-500 mb-1">Titulo SEO</label>
                  <input className="input-admin w-full" value={form.seo_title} onChange={e => setForm({ ...form, seo_title: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm text-ink-500 mb-1">Ordem</label>
                  <input className="input-admin w-full" type="number" value={form.sort_order} onChange={e => setForm({ ...form, sort_order: parseInt(e.target.value) || 0 })} />
                </div>
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">Descricao SEO</label>
                <textarea className="input-admin w-full h-16" value={form.seo_description} onChange={e => setForm({ ...form, seo_description: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm text-ink-500 mb-1">URL da Imagem</label>
                <div className="flex items-center gap-2">
                  <input className="input-admin w-full" value={form.image_url} onChange={e => setForm({ ...form, image_url: e.target.value })} placeholder="https://..." />
                  {form.image_url && (
                    <div className="w-10 h-10 rounded-lg border border-ink-200 overflow-hidden shrink-0 bg-ink-50">
                      <img src={form.image_url} alt="Preview" className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                    </div>
                  )}
                </div>
              </div>
              <div className="sticky bottom-0 bg-white p-4 -mx-6 -mb-6 border-t border-ink-200 mt-6 flex gap-3 justify-end md:static md:p-0 md:m-0 md:border-none md:bg-transparent md:mt-0">
                <button type="button" onClick={() => { setShowCreate(false); setEditing(null); }} className="btn-outline px-4 py-2 rounded-lg text-sm flex-1 md:flex-none justify-center">Cancelar</button>
                <button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="btn-primary px-4 py-2 rounded-lg text-sm flex-1 md:flex-none justify-center">
                  {editing ? 'Salvar' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete blocked modal - cascading warning */}
      {deleteError && (
        <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50" onClick={() => setDeleteError(null)}>
          <div className="card-admin p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-3">
              <div className="p-2 rounded-full bg-[var(--warning-tint)]">
                <Info className="h-5 w-5 text-[var(--warning)]" />
              </div>
              <h2 className="text-lg font-bold">Nao foi possivel excluir</h2>
            </div>
            <p className="text-sm text-ink-500 mb-4">{deleteError.message}</p>

            {deleteError.subcategories && deleteError.subcategories.length > 0 && (
              <div className="mb-4">
                <p className="text-xs text-ink-500 font-semibold mb-2">
                  Subcategorias afetadas ({deleteError.subcategories.length}):
                </p>
                <div className="bg-ink-50 rounded-lg p-3 max-h-32 overflow-y-auto">
                  {deleteError.subcategories.map((name, i) => (
                    <p key={i} className="text-xs text-ink-700 py-0.5">{name}</p>
                  ))}
                </div>
              </div>
            )}

            {deleteError.affectedProducts && deleteError.affectedProducts.length > 0 && (
              <div className="mb-4">
                <p className="text-xs text-ink-500 font-semibold mb-2">Produtos afetados:</p>
                <div className="bg-ink-50 rounded-lg p-3">
                  {deleteError.affectedProducts.map((name, i) => (
                    <p key={i} className="text-xs text-ink-700 py-0.5">{name}</p>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs text-ink-500 mb-4">
              Remova os vinculos antes de excluir esta categoria.
            </p>
            <div className="flex justify-end">
              <button onClick={() => setDeleteError(null)} className="btn-primary px-4 py-2 rounded-lg text-sm">Entendi</button>
            </div>
          </div>
        </div>
      )}

      {/* Tree */}
      <div className="card-admin overflow-hidden">
        {isLoading ? (
          <SkeletonForm fields={5} />
        ) : categories.length === 0 ? (
          <AdminEmptyState
            icon={<FolderTree className="h-12 w-12" />}
            title="Nenhuma categoria cadastrada"
            description="Crie sua primeira categoria para organizar os produtos."
            action={
              <button
                onClick={() => { setShowCreate(true); setEditing(null); resetForm(); }}
                className="bg-accent text-ink-950 px-4 py-2 rounded-xl text-sm font-semibold"
              >
                Nova Categoria
              </button>
            }
          />
        ) : (
          <CategoryTree
            nodes={categories}
            expanded={expanded}
            onToggleExpand={toggleExpand}
            onEdit={startEdit}
            onDelete={handleDelete}
            onToggleActive={(id, active) => toggleActiveMutation.mutate({ id, is_active: active })}
            onMove={handleMove}
            onReorder={handleReorder}
            isReorderingPending={reorderMutation.isPending}
          />
        )}
      </div>
    </div>
  );
}
