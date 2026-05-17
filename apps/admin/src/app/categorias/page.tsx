'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, FolderTree, Pencil, Trash2, ChevronRight, ChevronDown, Eye, EyeOff, ArrowUp, ArrowDown, GripVertical } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/useToast';
import { SkeletonForm } from '@/components/ui/Skeletons';
import { AdminEmptyState } from '@/components/ui/AdminEmptyState';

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
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '', slug: '', description: '', parent_id: '' as string | null,
    seo_title: '', seo_description: '', image_url: '', sort_order: 0,
  });
  const [error, setError] = useState('');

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
      toast.success('Categoria excluída');
    },
    onError: (err: any) => {
      if (err?.status === 409 || err?.message?.includes('409') || err?.message?.includes('possui')) {
        setDeleteError(err.message || 'Esta categoria possui produtos vinculados. Remova ou mova os produtos antes de excluir.');
      } else {
        setDeleteError(err.message || 'Erro ao excluir categoria.');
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
  }

  function startEdit(cat: Category) {
    setEditing(cat);
    setForm({
      name: cat.name, slug: cat.slug, description: cat.description,
      parent_id: cat.parent_id, seo_title: cat.seo_title || '',
      seo_description: cat.seo_description || '', image_url: cat.image_url || '',
      sort_order: cat.sort_order,
    });
  }

  function toggleExpand(id: string) {
    setExpanded(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload = { ...form, parent_id: form.parent_id || null };
    if (editing) {
      updateMutation.mutate({ id: editing.id, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  }

  function moveCategoryInList(nodes: Category[], catId: string, direction: 'up' | 'down') {
    const idx = nodes.findIndex(n => n.id === catId);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= nodes.length) return;

    const currentOrder = nodes[idx].sort_order;
    const swapOrder = nodes[swapIdx].sort_order;

    // Swap sort_order values
    reorderMutation.mutate({ id: nodes[idx].id, sort_order: swapOrder });
    reorderMutation.mutate({ id: nodes[swapIdx].id, sort_order: currentOrder });
    toast.info('Ordem atualizada');
  }

  function getSiblings(catId: string, tree: Category[]): Category[] {
    for (const node of tree) {
      if (node.children.some(c => c.id === catId)) return node.children;
      const found = getSiblings(catId, node.children);
      if (found.length > 0) return found;
    }
    // Check if it's a root category
    if (tree.some(c => c.id === catId)) return tree;
    return [];
  }

  function renderTree(nodes: Category[], depth: number = 0): React.ReactNode {
    const sortedNodes = [...nodes].sort((a, b) => a.sort_order - b.sort_order);
    return sortedNodes.map((cat, idx) => {
      const hasChildren = cat.children && cat.children.length > 0;
      const isExpanded = expanded.has(cat.id);
      const isFirst = idx === 0;
      const isLast = idx === sortedNodes.length - 1;
      return (
        <div key={cat.id}>
          <div
            className={`flex items-center gap-2 px-3 py-2.5 hover:bg-surface/50 transition-colors group border-b border-border/50`}
            style={{ paddingLeft: `${depth * 24 + 12}px` }}
          >
            {/* Reorder controls */}
            <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={(e) => { e.stopPropagation(); moveCategoryInList(sortedNodes, cat.id, 'up'); }}
                disabled={isFirst || reorderMutation.isPending}
                className="p-0.5 text-premium-muted hover:text-gold disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                title="Mover para cima"
                aria-label={`Mover ${cat.name} para cima`}
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); moveCategoryInList(sortedNodes, cat.id, 'down'); }}
                disabled={isLast || reorderMutation.isPending}
                className="p-0.5 text-premium-muted hover:text-gold disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                title="Mover para baixo"
                aria-label={`Mover ${cat.name} para baixo`}
              >
                <ArrowDown className="h-3 w-3" />
              </button>
            </div>

            {hasChildren ? (
              <button onClick={() => toggleExpand(cat.id)} className="text-premium-muted hover:text-gold transition-colors">
                {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
            ) : (
              <span className="w-4" />
            )}
            <span className="flex-1 font-medium text-sm flex items-center gap-2">
              {cat.name}
              {cat.product_count != null && cat.product_count > 0 && (
                <span className="text-xs bg-gold/10 text-gold px-1.5 py-0.5 rounded-full font-normal">
                  {cat.product_count} prod.
                </span>
              )}
              <span className="text-[10px] text-premium-muted/40 font-mono">#{cat.sort_order}</span>
            </span>
            <span className="text-xs text-premium-muted">{cat.slug}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full ${cat.is_active ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
              {cat.is_active ? 'Ativo' : 'Inativo'}
            </span>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={() => toggleActiveMutation.mutate({ id: cat.id, is_active: !cat.is_active })}
                className="p-1 text-premium-muted hover:text-gold transition-colors"
                title={cat.is_active ? 'Desativar' : 'Ativar'}
              >
                {cat.is_active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
              <button onClick={() => startEdit(cat)} className="p-1 text-premium-muted hover:text-gold transition-colors"><Pencil className="h-3.5 w-3.5" /></button>
              <button onClick={() => deleteMutation.mutate(cat.id)} className="p-1 text-premium-muted hover:text-red-400 transition-colors"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          </div>
          {hasChildren && isExpanded && renderTree(cat.children, depth + 1)}
        </div>
      );
    });
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Categorias</h1>
          <p className="text-premium-muted text-sm">Gerencie a árvore de categorias — use as setas para reordenar</p>
        </div>
        <button
          onClick={() => { setShowCreate(true); setEditing(null); resetForm(); }}
          className="inline-flex items-center gap-2 bg-gold text-surface-black px-4 py-2 rounded-xl text-sm font-semibold hover:shadow-gold transition-all"
        >
          <Plus className="h-4 w-4" /> Nova Categoria
        </button>
      </div>

      {/* Create/Edit Modal */}
      {(showCreate || editing) && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => { setShowCreate(false); setEditing(null); }}>
          <div className="card-admin p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-4">{editing ? 'Editar Categoria' : 'Nova Categoria'}</h2>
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
                <label className="block text-sm text-premium-muted mb-1">Categoria Pai</label>
                <select className="input-admin w-full" value={form.parent_id || ''} onChange={e => setForm({ ...form, parent_id: e.target.value || null })}>
                  <option value="">Nenhuma (raiz)</option>
                  {allCategories.filter(c => c.id !== editing?.id).map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Título SEO</label>
                  <input className="input-admin w-full" value={form.seo_title} onChange={e => setForm({ ...form, seo_title: e.target.value })} />
                </div>
                <div>
                  <label className="block text-sm text-premium-muted mb-1">Ordem</label>
                  <input className="input-admin w-full" type="number" value={form.sort_order} onChange={e => setForm({ ...form, sort_order: parseInt(e.target.value) || 0 })} />
                </div>
              </div>
              <div>
                <label className="block text-sm text-premium-muted mb-1">Descrição SEO</label>
                <textarea className="input-admin w-full h-16" value={form.seo_description} onChange={e => setForm({ ...form, seo_description: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm text-premium-muted mb-1">URL da Imagem</label>
                <input className="input-admin w-full" value={form.image_url} onChange={e => setForm({ ...form, image_url: e.target.value })} placeholder="https://..." />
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

      {/* Delete blocked modal */}
      {deleteError && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setDeleteError(null)}>
          <div className="card-admin p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold mb-3">Não foi possível excluir</h2>
            <p className="text-sm text-premium-muted mb-6">{deleteError}</p>
            <div className="flex justify-end">
              <button onClick={() => setDeleteError(null)} className="btn-gold px-4 py-2 rounded-lg text-sm">Entendi</button>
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
                className="bg-gold text-[#0A0A0A] px-4 py-2 rounded-xl text-sm font-semibold"
              >
                Nova Categoria
              </button>
            }
          />
        ) : (
          renderTree(categories)
        )}
      </div>
    </div>
  );
}
