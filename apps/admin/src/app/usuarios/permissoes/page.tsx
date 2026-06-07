'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Shield, RotateCcw, Check, Loader2, Eye } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { ALL_PERMISSIONS, type Permission } from '@/hooks/usePermission';
import { PermissionGate } from '@/hooks/usePermission';
import { api } from '@/lib/api';
import { Tooltip } from '@/components/ui/Tooltip';
import { Badge } from '@/components/ui/Badge';

const ROLES = ['owner', 'admin', 'manager', 'editor', 'support', 'viewer'] as const;
type RoleKey = (typeof ROLES)[number];

const ROLE_LABELS: Record<string, string> = {
  owner: 'Owner', admin: 'Admin', manager: 'Manager',
  editor: 'Editor', support: 'Suporte', viewer: 'Viewer',
};

const PERM_DESCRIPTIONS: Record<Permission, string> = {
  dashboard: 'Acesso ao dashboard principal com KPIs e graficos',
  manage_products: 'Criar, editar e excluir produtos e variantes',
  manage_orders: 'Visualizar e gerenciar pedidos, status e pagamentos',
  manage_promotions: 'Criar e gerenciar promocoes e cupons',
  manage_inventory: 'Gerenciar estoque e ajustes de quantidade',
  manage_customers: 'Visualizar e gerenciar dados de clientes',
  manage_reviews: 'Moderar e responder avaliacoes de produtos',
  manage_settings: 'Acessar configuracoes da loja e integracoes',
  manage_audit: 'Acessar logs de auditoria e acoes LGPD',
  manage_users: 'Convidar e gerenciar usuarios e permissoes',
};

const PERM_LABELS: Record<Permission, string> = {
  dashboard: 'Dashboard', manage_products: 'Produtos',
  manage_orders: 'Pedidos', manage_promotions: 'Promocoes',
  manage_inventory: 'Estoque', manage_customers: 'Clientes',
  manage_reviews: 'Reviews', manage_settings: 'Configuracoes',
  manage_audit: 'Auditoria', manage_users: 'Usuarios',
};

interface PermissionMatrixItem {
  permission: string;
  default: boolean;
  granted: boolean;
  override: boolean;
}

interface RoleMatrixItem {
  role: string;
  editable: boolean;
  permissions: PermissionMatrixItem[];
}

export default function PermissoesPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const [showDiff, setShowDiff] = useState(false);
  const [resetTarget, setResetTarget] = useState<string | null>(null);

  const { data: matrixData, isLoading, isError, refetch } = useQuery<{ data: RoleMatrixItem[] }>({
    queryKey: ['admin', 'roles'],
    queryFn: () => api.get('/admin/roles'),
  });

  const roleMatrices = matrixData?.data ?? [];

  const toggleMutation = useMutation({
    mutationFn: ({ role, perm, granted, isDefault }: { role: string; perm: string; granted: boolean; isDefault: boolean }) => {
      if (granted === isDefault) return api.delete(`/admin/roles/${role}/permissions/${perm}`);
      else return api.patch(`/admin/roles/${role}/permissions`, { permission: perm, granted });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
      toast.success('Permissao atualizada');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const resetMutation = useMutation({
    mutationFn: (role: string) => api.delete(`/admin/roles/${role}/permissions`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
      toast.success('Permissoes restauradas para padrao');
      setResetTarget(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function handleToggle(role: string, perm: string, currentGranted: boolean, isDefault: boolean) {
    if (role === 'owner') return;
    toggleMutation.mutate({ role, perm, granted: !currentGranted, isDefault });
  }

  function hasOverrides(roleItem: RoleMatrixItem): boolean {
    return roleItem.permissions.some(p => p.override);
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-ink-500">
        <Loader2 className="h-8 w-8 animate-spin text-green-700 mb-4" />
        <p className="text-sm">Carregando permissoes...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="card-admin p-8 text-center">
        <p className="text-sm text-[var(--danger)] mb-3">Erro ao carregar matriz de permissoes</p>
        <button onClick={() => refetch()} className="px-4 py-2 bg-white border border-ink-200 rounded-lg text-sm">Tentar novamente</button>
      </div>
    );
  }

  return (
    <PermissionGate permission="manage_users" fallback={<p className="text-ink-500">Sem permissao</p>}>
      <div>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-green-700" />
            <div>
              <h1 className="text-2xl font-bold">Matriz de Permissoes</h1>
              <p className="text-xs text-ink-500">Configure quais papeis acessam cada recurso da loja</p>
            </div>
          </div>
        </div>

        {/* Sticky header table */}
        <div className="card-admin overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-ink-200 bg-white">
                  <th className="px-4 py-3 text-xs font-medium text-ink-500 uppercase text-left sticky left-0 bg-white z-20 min-w-[160px]">
                    Permissao
                  </th>
                  {roleMatrices.map((rm) => (
                    <th key={rm.role} className="px-3 py-3 text-xs font-medium uppercase text-center text-green-700 min-w-[80px]">
                      <div className="flex flex-col items-center gap-1">
                        <span>{ROLE_LABELS[rm.role] || rm.role}</span>
                        {hasOverrides(rm) && rm.role !== 'owner' && (
                          <button
                            onClick={() => setResetTarget(rm.role)}
                            className="text-[10px] text-green-700 hover:underline"
                          >
                            Resetar
                          </button>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ALL_PERMISSIONS.map((p) => (
                  <tr key={p} className="border-b border-ink-200 hover:bg-ink-50 transition-colors group">
                    <td className="px-4 py-3 text-sm sticky left-0 bg-white group-hover:bg-ink-50 z-10">
                      <Tooltip content={PERM_DESCRIPTIONS[p]}>
                        <span className="cursor-help border-b border-dotted border-ink-300">{PERM_LABELS[p]}</span>
                      </Tooltip>
                    </td>
                    {roleMatrices.map((rm) => {
                      const permItem = rm.permissions.find((item) => item.permission === p);
                      const checked = permItem?.granted ?? false;
                      const isDefault = permItem?.default ?? false;
                      const hasOverride = permItem?.override ?? false;
                      const locked = rm.role === 'owner';

                      return (
                        <td key={rm.role} className="px-3 py-3 text-center">
                          <button
                            onClick={() => handleToggle(rm.role, p, checked, isDefault)}
                            disabled={locked || toggleMutation.isPending}
                            className={`w-7 h-7 rounded-lg border-2 transition-all inline-flex items-center justify-center
                              ${checked
                                ? hasOverride
                                  ? 'bg-accent border-accent text-ink-950 ring-2 ring-accent/30 scale-110'
                                  : 'bg-accent border-accent text-ink-950'
                                : hasOverride
                                  ? 'bg-white border-accent/50 text-ink-400'
                                  : 'bg-white border-ink-200 text-ink-400'
                              }
                              ${locked ? 'opacity-50 cursor-not-allowed' : 'hover:border-accent hover:scale-105'}
                              group-hover:shadow-sm`}
                            title={hasOverride ? 'Personalizado (override)' : 'Padrao'}
                          >
                            {checked && <Check className="h-3.5 w-3.5" />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <p className="mt-4 text-xs text-ink-500">
          Owner sempre tem acesso total. Celulas em destaque indicam permissoes personalizadas (override).
        </p>

        {/* Reset to defaults diff modal */}
        {resetTarget && (
          <div className="fixed inset-0 bg-ink-950/28 flex items-center justify-center z-50 p-4">
            <div className="bg-white border border-ink-200 rounded-xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto shadow-2xl">
              <h3 className="text-lg font-bold mb-2">Restaurar permissoes padrao</h3>
              <p className="text-sm text-ink-500 mb-4">
                O papel <strong>{ROLE_LABELS[resetTarget]}</strong> sera restaurado para as permissoes padrao. As seguintes alteracoes serao perdidas:
              </p>

              {(() => {
                const roleItem = roleMatrices.find(rm => rm.role === resetTarget);
                if (!roleItem) return null;
                const overrides = roleItem.permissions.filter(p => p.override);
                if (overrides.length === 0) return <p className="text-sm text-ink-500">Nenhuma alteracao encontrada. As permissoes ja estao no padrao.</p>;

                return (
                  <div className="space-y-2 mb-4">
                    {overrides.map(p => (
                      <div key={p.permission} className="flex items-center justify-between p-2.5 rounded-lg border border-ink-200 bg-ink-50 text-sm">
                        <span>{PERM_LABELS[p.permission as Permission] || p.permission}</span>
                        <div className="flex items-center gap-3">
                          <span className={`text-xs ${p.granted ? 'text-green-700' : 'text-[var(--danger)]'}`}>
                            Atual: {p.granted ? 'Permitido' : 'Negado'}
                          </span>
                          <span className="text-xs text-ink-400">&rarr;</span>
                          <Badge variant={p.default ? 'accent' : 'danger'} size="sm">
                            Padrao: {p.default ? 'Permitido' : 'Negado'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}

              <div className="flex justify-end gap-2 mt-4">
                <button onClick={() => setResetTarget(null)} className="px-4 py-2 text-sm text-ink-500 hover:text-ink-950">Cancelar</button>
                <button
                  onClick={() => resetMutation.mutate(resetTarget)}
                  disabled={resetMutation.isPending}
                  className="px-4 py-2 bg-accent text-ink-950 rounded-lg text-sm font-semibold"
                >
                  {resetMutation.isPending ? 'Restaurando...' : 'Restaurar para padrao'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </PermissionGate>
  );
}
