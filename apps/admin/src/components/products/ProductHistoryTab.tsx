'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Clock, ArrowRight, User, GitBranch, FileText, ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { SkeletonTable } from '@/components/ui/Skeletons';
import { AdminEmptyState } from '@/components/ui/AdminEmptyState';

interface AuditEntry {
  id: string;
  user_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  old_values: Record<string, any>;
  new_values: Record<string, any>;
  created_at: string;
  ip_address: string;
}

interface ProductHistoryTabProps {
  productId: string;
}

const ACTION_LABELS: Record<string, string> = {
  create: 'Criado',
  update: 'Atualizado',
  delete: 'Removido',
  publish: 'Publicado',
  archive: 'Arquivado',
  restore: 'Restaurado',
};

const FIELD_LABELS: Record<string, string> = {
  name: 'Nome',
  description: 'Descrição',
  status: 'Status',
  price: 'Preço',
  compare_at_price: 'Preço Original',
  sku: 'SKU',
  stock: 'Estoque',
  weight: 'Peso',
  seo_title: 'Título SEO',
  seo_description: 'Descrição SEO',
  category_id: 'Categoria',
  brand_id: 'Marca',
  is_active: 'Ativo',
};

export function ProductHistoryTab({ productId }: ProductHistoryTabProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-audit', 'product', productId],
    queryFn: () =>
      api.get<{ data: AuditEntry[] }>('/admin/audit-logs', {
        entity_type: 'product',
        entity_id: productId,
        per_page: 50,
      }),
    staleTime: 60_000,
  });

  const entries = data?.data || [];

  if (isLoading) {
    return <SkeletonTable rows={5} columns={4} />;
  }

  if (entries.length === 0) {
    return (
      <AdminEmptyState
        icon={<Clock className="h-12 w-12" />}
        title="Sem histórico"
        description="Ainda não há registros de alterações para este produto."
      />
    );
  }

  return (
    <div className="space-y-3">
      {entries.map((entry) => {
        const isExpanded = expandedId === entry.id;
        const changes = getChanges(entry.old_values, entry.new_values);

        return (
          <div key={entry.id} className="card-admin overflow-hidden">
            <button
              onClick={() => setExpandedId(isExpanded ? null : entry.id)}
              className="w-full flex items-center gap-3 p-4 text-left hover:bg-surface/50 transition-colors"
              aria-expanded={isExpanded}
              aria-label={`${ACTION_LABELS[entry.action] || entry.action} em ${new Date(entry.created_at).toLocaleString('pt-BR')}`}
            >
              <div className={`p-1.5 rounded-lg ${
                entry.action === 'create' ? 'bg-green-500/10 text-green-400' :
                entry.action === 'delete' ? 'bg-red-500/10 text-red-400' :
                'bg-blue-500/10 text-blue-400'
              }`}>
                <GitBranch className="h-3.5 w-3.5" />
              </div>

              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">
                  {ACTION_LABELS[entry.action] || entry.action}
                  {changes.length > 0 && (
                    <span className="text-xs text-[#707070] ml-2">
                      ({changes.length} campo{changes.length > 1 ? 's' : ''})
                    </span>
                  )}
                </p>
                <p className="text-xs text-[#A0A0A0] flex items-center gap-1">
                  <User className="h-3 w-3" />
                  {entry.user_email}
                </p>
              </div>

              <div className="text-right shrink-0">
                <p className="text-xs text-[#707070]">
                  {new Date(entry.created_at).toLocaleDateString('pt-BR')}
                </p>
                <p className="text-[10px] text-[#707070]">
                  {new Date(entry.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>

              {changes.length > 0 && (
                isExpanded
                  ? <ChevronDown className="h-4 w-4 text-[#707070]" />
                  : <ChevronRight className="h-4 w-4 text-[#707070]" />
              )}
            </button>

            {/* Diff view */}
            {isExpanded && changes.length > 0 && (
              <div className="border-t border-[#2E2E2E] bg-surface/30 px-4 py-3">
                <div className="space-y-2">
                  {changes.map(({ field, oldVal, newVal }) => (
                    <div key={field} className="flex items-start gap-2 text-xs">
                      <span className="w-24 shrink-0 text-[#A0A0A0] font-medium">
                        {FIELD_LABELS[field] || field}
                      </span>
                      <div className="flex-1 flex items-center gap-2 min-w-0">
                        {oldVal !== undefined && (
                          <span className="bg-red-500/10 text-red-400 px-2 py-0.5 rounded truncate max-w-[200px]">
                            - {formatValue(oldVal)}
                          </span>
                        )}
                        <ArrowRight className="h-3 w-3 text-[#707070] shrink-0" />
                        <span className="bg-green-500/10 text-green-400 px-2 py-0.5 rounded truncate max-w-[200px]">
                          + {formatValue(newVal)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function getChanges(
  oldValues: Record<string, any>,
  newValues: Record<string, any>
): Array<{ field: string; oldVal: any; newVal: any }> {
  if (!oldValues && !newValues) return [];
  if (!oldValues) {
    return Object.entries(newValues || {}).map(([field, newVal]) => ({ field, oldVal: undefined, newVal }));
  }

  const changes: Array<{ field: string; oldVal: any; newVal: any }> = [];
  const allKeys = new Set([...Object.keys(oldValues || {}), ...Object.keys(newValues || {})]);

  for (const key of allKeys) {
    const oldV = oldValues?.[key];
    const newV = newValues?.[key];
    if (JSON.stringify(oldV) !== JSON.stringify(newV)) {
      changes.push({ field: key, oldVal: oldV, newVal: newV });
    }
  }

  return changes;
}

function formatValue(val: any): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'boolean') return val ? 'Sim' : 'Não';
  if (typeof val === 'number') return val.toLocaleString('pt-BR');
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}
