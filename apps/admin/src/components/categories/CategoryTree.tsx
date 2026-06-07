'use client';

import { useState } from 'react';
import { ChevronRight, ChevronDown, ArrowUp, ArrowDown, Pencil, Trash2, Eye, EyeOff } from 'lucide-react';
import { CountBadge } from '@/components/ui/CountBadge';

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

interface CategoryTreeProps {
  nodes: Category[];
  expanded: Set<string>;
  onToggleExpand: (id: string) => void;
  onEdit: (cat: Category) => void;
  onDelete: (id: string) => void;
  onToggleActive: (id: string, is_active: boolean) => void;
  onMove: (catId: string, direction: 'up' | 'down') => void;
  onReorder: (catId: string, newIndex: number) => void;
  isReorderingPending: boolean;
  depth?: number;
  siblings?: Category[];
}

export function CategoryTree({
  nodes,
  expanded,
  onToggleExpand,
  onEdit,
  onDelete,
  onToggleActive,
  onMove,
  onReorder,
  isReorderingPending,
  depth = 0,
  siblings,
}: CategoryTreeProps) {
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const sortedNodes = [...nodes].sort((a, b) => a.sort_order - b.sort_order);

  function handleDragStart(e: React.DragEvent, catId: string) {
    setDraggedId(catId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', catId);
  }

  function handleDragOver(e: React.DragEvent, catId: string) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverId(catId);
  }

  function handleDragLeave() {
    setDragOverId(null);
  }

  function handleDrop(e: React.DragEvent, targetId: string) {
    e.preventDefault();
    setDragOverId(null);
    if (!draggedId || draggedId === targetId) return;
    const targetIndex = sortedNodes.findIndex(n => n.id === targetId);
    if (targetIndex >= 0) {
      onReorder(draggedId, targetIndex);
    }
    setDraggedId(null);
  }

  function handleDragEnd() {
    setDraggedId(null);
    setDragOverId(null);
  }

  return sortedNodes.map((cat, idx) => {
    const hasChildren = cat.children && cat.children.length > 0;
    const isExpanded = expanded.has(cat.id);
    const isFirst = idx === 0;
    const isLast = idx === sortedNodes.length - 1;
    const isDragOver = dragOverId === cat.id;

    return (
      <div key={cat.id}>
        <div
          draggable
          onDragStart={(e) => handleDragStart(e, cat.id)}
          onDragOver={(e) => handleDragOver(e, cat.id)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, cat.id)}
          onDragEnd={handleDragEnd}
          className={`flex items-center gap-2 px-3 py-2.5 hover:bg-ink-50 transition-colors group border-b border-ink-200/50 ${
            isDragOver ? 'bg-green-50 border-green-200' : ''
          } ${!cat.is_active ? 'opacity-60' : ''}`}
          style={{ paddingLeft: `${depth * 24 + 12}px` }}
        >
          {/* Drag handle + reorder */}
          <div className="flex flex-col gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={(e) => { e.stopPropagation(); onMove(cat.id, 'up'); }}
              disabled={isFirst || isReorderingPending}
              className="p-0.5 text-ink-500 hover:text-green-700 disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
              title="Mover para cima"
              aria-label={`Mover ${cat.name} para cima`}
            >
              <ArrowUp className="h-3 w-3" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onMove(cat.id, 'down'); }}
              disabled={isLast || isReorderingPending}
              className="p-0.5 text-ink-500 hover:text-green-700 disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
              title="Mover para baixo"
              aria-label={`Mover ${cat.name} para baixo`}
            >
              <ArrowDown className="h-3 w-3" />
            </button>
          </div>

          {/* Expand/Collapse */}
          {hasChildren ? (
            <button
              onClick={() => onToggleExpand(cat.id)}
              className="text-ink-500 hover:text-green-700 transition-all duration-200"
              aria-label={isExpanded ? 'Recolher' : 'Expandir'}
            >
              <span className={`inline-block transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}>
                <ChevronRight className="h-4 w-4" />
              </span>
            </button>
          ) : (
            <span className="w-4" />
          )}

          {/* Content */}
          <span className="flex-1 font-medium text-sm flex items-center gap-2">
            {cat.name}
            {cat.product_count != null && cat.product_count > 0 && (
              <CountBadge count={cat.product_count} variant="accent" />
            )}
          </span>

          <span className="text-xs text-ink-500 hidden md:inline">{cat.slug}</span>

          <span className="text-xs px-2 py-0.5 rounded-full font-medium border min-w-[52px] text-center"
            style={{
              backgroundColor: cat.is_active ? 'var(--green-50)' : 'var(--danger-tint)',
              color: cat.is_active ? 'var(--green-700)' : 'var(--danger)',
              borderColor: cat.is_active ? 'var(--green-200)' : 'transparent',
            }}
          >
            {cat.is_active ? 'Ativo' : 'Inativo'}
          </span>

          {/* Actions */}
          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => onToggleActive(cat.id, !cat.is_active)}
              className="p-1 text-ink-500 hover:text-green-700 transition-colors"
              title={cat.is_active ? 'Desativar' : 'Ativar'}
            >
              {cat.is_active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => onEdit(cat)}
              className="p-1 text-ink-500 hover:text-green-700 transition-colors"
              title="Editar"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => onDelete(cat.id)}
              className="p-1 text-ink-500 hover:text-[var(--danger)] transition-colors"
              title="Excluir"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Children */}
        {hasChildren && isExpanded && (
          <CategoryTree
            nodes={cat.children}
            expanded={expanded}
            onToggleExpand={onToggleExpand}
            onEdit={onEdit}
            onDelete={onDelete}
            onToggleActive={onToggleActive}
            onMove={onMove}
            onReorder={onReorder}
            isReorderingPending={isReorderingPending}
            depth={depth + 1}
            siblings={cat.children}
          />
        )}
      </div>
    );
  });
}
