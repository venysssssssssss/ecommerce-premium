'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Shield, RotateCcw, Check, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { ALL_PERMISSIONS, type Permission } from '@/hooks/usePermission';
import { PermissionGate } from '@/hooks/usePermission';
import { api } from '@/lib/api';

const ROLES = ['owner', 'admin', 'manager', 'editor', 'support', 'viewer'] as const;
type RoleKey = (typeof ROLES)[number];

const ROLE_LABELS: Record<string, string> = {
  owner: 'Owner',
  admin: 'Admin',
  manager: 'Manager',
  editor: 'Editor',
  support: 'Suporte',
  viewer: 'Viewer',
};

const PERM_LABELS: Record<Permission, string> = {
  dashboard: 'Ver Dashboard',
  manage_products: 'Gerenciar Produtos',
  manage_orders: 'Gerenciar Pedidos',
  manage_promotions: 'Gerenciar Promoções',
  manage_inventory: 'Gerenciar Estoque',
  manage_customers: 'Gerenciar Clientes',
  manage_reviews: 'Gerenciar Reviews',
  manage_settings: 'Configurações',
  manage_audit: 'Auditoria',
  manage_users: 'Gerenciar Usuários',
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

  const { data: matrixData, isLoading, isError, refetch } = useQuery<{ data: RoleMatrixItem[] }>({
    queryKey: ['admin', 'roles'],
    queryFn: () => api.get('/admin/roles'),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ role, perm, granted, isDefault }: { role: string; perm: string; granted: boolean; isDefault: boolean }) => {
      if (granted === isDefault) {
        return api.delete(`/admin/roles/${role}/permissions/${perm}`);
      } else {
        return api.patch(`/admin/roles/${role}/permissions`, { permission: perm, granted });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
      toast.success('Permissão atualizada');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const resetMutation = useMutation({
    mutationFn: (role: string) => api.delete(`/admin/roles/${role}/permissions`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
      toast.success('Matriz de permissões resetada para padrões');
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function handleToggle(role: string, perm: string, currentGranted: boolean, isDefault: boolean) {
    if (role === 'owner') return;
    toggleMutation.mutate({
      role,
      perm,
      granted: !currentGranted,
      isDefault,
    });
  }

  function handleResetAll() {
    if (!confirm('Deseja restaurar as permissões de todos os papéis para o padrão original?')) return;
    
    // Reset all editable roles sequentially
    const editableRoles = matrixData?.data.filter(r => r.role !== 'owner') ?? [];
    Promise.all(editableRoles.map(r => api.delete(`/admin/roles/${r.role}/permissions`)))
      .then(() => {
        qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
        toast.success('Todos os papéis restaurados para o padrão');
      })
      .catch((err) => {
        toast.error(err.message || 'Erro ao restaurar padrões');
      });
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-[#A0A0A0]">
        <Loader2 className="h-8 w-8 animate-spin text-gold mb-4" />
        <p className="text-sm">Carregando permissões...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="card-admin p-8 text-center">
        <p className="text-sm text-red-400 mb-3">Erro ao carregar matriz de permissões</p>
        <button
          onClick={() => refetch()}
          className="px-4 py-2 bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg text-sm hover:border-gold"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const roleMatrices = matrixData?.data ?? [];

  return (
    <PermissionGate permission="manage_users" fallback={<p className="text-[#A0A0A0]">Sem permissão</p>}>
      <div>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-gold" />
            <div>
              <h1 className="text-2xl font-bold">Matriz de Permissões</h1>
              <p className="text-xs text-[#A0A0A0]">Configure quais papéis acessam cada recurso da loja</p>
            </div>
          </div>
          <button
            onClick={handleResetAll}
            className="inline-flex items-center gap-1 px-3 py-2 bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg text-xs text-[#A0A0A0] hover:text-[#F5F5F5] transition-colors"
          >
            <RotateCcw className="h-3 w-3" /> Restaurar todos os padrões
          </button>
        </div>

        <div className="card-admin overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#2E2E2E] bg-[#0A0A0A]/40">
                  <th className="px-4 py-3 text-xs font-medium text-[#A0A0A0] uppercase text-left">Permissão</th>
                  {roleMatrices.map((rm) => (
                    <th key={rm.role} className="px-3 py-3 text-xs font-medium uppercase text-center text-gold">
                      {ROLE_LABELS[rm.role] || rm.role}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ALL_PERMISSIONS.map((p) => (
                  <tr key={p} className="border-b border-[#2E2E2E] hover:bg-surface/30">
                    <td className="px-4 py-3 text-sm">{PERM_LABELS[p]}</td>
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
                            title={`${hasOverride ? 'Personalizado (Override)' : 'Padrão'}`}
                            className={`w-6 h-6 rounded-md border transition-all inline-flex items-center justify-center ${
                              checked
                                ? hasOverride
                                  ? 'bg-gold border-gold text-[#0A0A0A] ring-1 ring-gold/45'
                                  : 'bg-gold border-gold text-[#0A0A0A]'
                                : hasOverride
                                  ? 'bg-[#1A1A1A] border-gold/40 text-[#A0A0A0]'
                                  : 'bg-[#1A1A1A] border-[#2E2E2E] text-[#A0A0A0]'
                            } ${locked ? 'opacity-60 cursor-not-allowed' : 'hover:border-gold'}`}
                          >
                            {checked && <Check className="h-3 w-3" />}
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

        <p className="mt-4 text-xs text-[#A0A0A0]">
          Owner sempre tem acesso total. Quadrados com bordas destacadas indicam que a permissão foi personalizada (override) especificamente para este papel no seu tenant.
        </p>
      </div>
    </PermissionGate>
  );
}
