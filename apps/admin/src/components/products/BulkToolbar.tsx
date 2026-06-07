'use client';

import { X, CheckCircle2, Archive, Trash2, DollarSign, Tag, Layers } from 'lucide-react';
import { PermissionGate } from '@/hooks/usePermission';

interface BulkToolbarProps {
  selectedCount: number;
  onClear: () => void;
  onPublish: () => void;
  onDraft: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onAdjustPrice: () => void;
  onChangeCategory: () => void;
  onChangeStatus: (status: string) => void;
  isPublishPending?: boolean;
  isDraftPending?: boolean;
  isArchivePending?: boolean;
  isDeletePending?: boolean;
}

export function ProductBulkToolbar({
  selectedCount,
  onClear,
  onPublish,
  onDraft,
  onArchive,
  onDelete,
  onAdjustPrice,
  onChangeCategory,
  onChangeStatus,
  isPublishPending,
  isDraftPending,
  isArchivePending,
  isDeletePending,
}: BulkToolbarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 mb-4 px-4 py-2 bg-green-50 border border-green-200 rounded-xl" role="toolbar" aria-label="Ferramentas em massa">
      <span className="text-sm text-green-700 font-medium">{selectedCount} selecionado(s)</span>
      <button
        onClick={onClear}
        className="text-xs text-ink-500 hover:text-ink-950 transition-colors flex items-center gap-1"
        aria-label="Limpar selecao"
      >
        <X className="h-3 w-3" /> Limpar
      </button>
      <div className="flex-1" />

      <PermissionGate permission="manage_products">
        <button
          onClick={onPublish}
          disabled={isPublishPending}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-green-50 text-green-700 border border-green-200 rounded-lg text-xs font-semibold hover:bg-green-100 transition-all disabled:opacity-50"
          aria-label="Publicar selecionados"
        >
          <CheckCircle2 className="h-3 w-3" /> Publicar
        </button>
      </PermissionGate>

      <PermissionGate permission="manage_products">
        <button
          onClick={onDraft}
          disabled={isDraftPending}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[var(--warning-tint)] text-[var(--warning)] border border-[var(--warning)]/20 rounded-lg text-xs font-semibold hover:opacity-80 transition-all disabled:opacity-50"
          aria-label="Marcar como rascunho"
        >
          Rascunho
        </button>
      </PermissionGate>

      <PermissionGate permission="manage_products">
        <button
          onClick={onChangeCategory}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-ink-100 text-ink-700 border border-ink-200 rounded-lg text-xs font-semibold hover:bg-ink-200 transition-all"
          aria-label="Alterar categoria em massa"
        >
          <Tag className="h-3 w-3" /> Alterar categoria
        </button>
      </PermissionGate>

      <PermissionGate permission="manage_products">
        <button
          onClick={onAdjustPrice}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-ink-100 text-ink-700 border border-ink-200 rounded-lg text-xs font-semibold hover:bg-ink-200 transition-all"
          aria-label="Ajustar preco em massa"
        >
          <DollarSign className="h-3 w-3" /> Ajustar preco
        </button>
      </PermissionGate>

      <PermissionGate permission="manage_products">
        <button
          onClick={onArchive}
          disabled={isArchivePending}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[var(--warning-tint)] text-[var(--warning)] border border-[var(--warning)]/20 rounded-lg text-xs font-semibold hover:opacity-80 transition-all disabled:opacity-50"
          aria-label="Arquivar selecionados"
        >
          <Archive className="h-3 w-3" /> Arquivar
        </button>
      </PermissionGate>

      <PermissionGate permission="manage_products">
        <button
          onClick={onDelete}
          disabled={isDeletePending}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[var(--danger-tint)] text-[var(--danger)] border border-[var(--danger)]/20 rounded-lg text-xs font-semibold hover:opacity-80 transition-all disabled:opacity-50"
          aria-label="Excluir selecionados"
        >
          <Trash2 className="h-3 w-3" /> Excluir em massa
        </button>
      </PermissionGate>
    </div>
  );
}
