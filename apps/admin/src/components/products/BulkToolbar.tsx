'use client';

import { X, CheckCircle2, Archive, Trash2, DollarSign } from 'lucide-react';
import { PermissionGate } from '@/hooks/usePermission';

interface BulkToolbarProps {
  selectedCount: number;
  onClear: () => void;
  onPublish: () => void;
  onDraft: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onAdjustPrice: () => void;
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
  isPublishPending,
  isDraftPending,
  isArchivePending,
  isDeletePending,
}: BulkToolbarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 mb-4 px-4 py-2 bg-[#C9A84C]/5 border border-[#C9A84C]/20 rounded-xl">
      <span className="text-sm text-gold font-medium">{selectedCount} selecionado(s)</span>
      <button
        onClick={onClear}
        className="text-xs text-[#A0A0A0] hover:text-[#F5F5F5] transition-colors flex items-center gap-1"
        aria-label="Limpar seleção"
      >
        <X className="h-3 w-3" /> Limpar
      </button>
      <div className="flex-1" />
      <PermissionGate permission="manage_products">
        <button
          onClick={onPublish}
          disabled={isPublishPending}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg text-xs font-semibold hover:bg-emerald-500/20 transition-all disabled:opacity-50"
          aria-label="Publicar selecionados"
        >
          <CheckCircle2 className="h-3 w-3" /> Publicar
        </button>
      </PermissionGate>
      <PermissionGate permission="manage_products">
        <button
          onClick={onDraft}
          disabled={isDraftPending}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-orange-500/10 text-orange-400 border border-orange-500/20 rounded-lg text-xs font-semibold hover:bg-orange-500/20 transition-all disabled:opacity-50"
          aria-label="Marcar como rascunho"
        >
          Rascunho
        </button>
      </PermissionGate>
      <PermissionGate permission="manage_products">
        <button
          onClick={onAdjustPrice}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-lg text-xs font-semibold hover:bg-blue-500/20 transition-all"
          aria-label="Ajustar preço em massa"
        >
          <DollarSign className="h-3 w-3" /> Ajustar preço
        </button>
      </PermissionGate>
      <PermissionGate permission="manage_products">
        <button
          onClick={onArchive}
          disabled={isArchivePending}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 rounded-lg text-xs font-semibold hover:bg-yellow-500/20 transition-all disabled:opacity-50"
          aria-label="Arquivar selecionados"
        >
          <Archive className="h-3 w-3" /> Arquivar
        </button>
      </PermissionGate>
      <PermissionGate permission="manage_products">
        <button
          onClick={onDelete}
          disabled={isDeletePending}
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-red-500/10 text-red-400 border border-red-500/20 rounded-lg text-xs font-semibold hover:bg-red-500/20 transition-all disabled:opacity-50"
          aria-label="Excluir selecionados"
        >
          <Trash2 className="h-3 w-3" /> Excluir em massa
        </button>
      </PermissionGate>
    </div>
  );
}
