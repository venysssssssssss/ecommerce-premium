'use client';

import { useEffect, useState } from 'react';
import { Shield, Save, RotateCcw, Check } from 'lucide-react';
import { useToast } from '@/hooks/useToast';
import { ALL_PERMISSIONS, ROLE_PERMISSIONS, type Permission } from '@/hooks/usePermission';
import { PermissionGate } from '@/hooks/usePermission';

const ROLES = ['owner', 'admin', 'manager', 'editor', 'support', 'viewer'] as const;
type RoleKey = (typeof ROLES)[number];

const ROLE_LABELS: Record<RoleKey, string> = {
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

const STORAGE_KEY = 'thuram_admin_permission_matrix';

type Matrix = Record<RoleKey, Record<Permission, boolean>>;

function defaultMatrix(): Matrix {
  const m = {} as Matrix;
  for (const r of ROLES) {
    const seed = (ROLE_PERMISSIONS as any)[r] as readonly Permission[] | undefined;
    const seedSet = new Set<Permission>(seed || []);
    m[r] = {} as Record<Permission, boolean>;
    for (const p of ALL_PERMISSIONS) m[r][p] = r === 'owner' || r === 'admin' ? true : seedSet.has(p);
  }
  // owner always full
  for (const p of ALL_PERMISSIONS) m.owner[p] = true;
  return m;
}

function loadMatrix(): Matrix {
  if (typeof window === 'undefined') return defaultMatrix();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultMatrix();
    const parsed = JSON.parse(raw) as Matrix;
    // ensure all keys
    for (const r of ROLES) {
      parsed[r] = parsed[r] || ({} as Record<Permission, boolean>);
      for (const p of ALL_PERMISSIONS) if (parsed[r][p] == null) parsed[r][p] = false;
    }
    for (const p of ALL_PERMISSIONS) parsed.owner[p] = true;
    return parsed;
  } catch {
    return defaultMatrix();
  }
}

export default function PermissoesPage() {
  const toast = useToast();
  const [matrix, setMatrix] = useState<Matrix>(() => defaultMatrix());
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setMatrix(loadMatrix());
  }, []);

  function toggle(role: RoleKey, perm: Permission) {
    if (role === 'owner') return; // owner locked full
    setMatrix((m) => ({ ...m, [role]: { ...m[role], [perm]: !m[role][perm] } }));
    setDirty(true);
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(matrix));
    setDirty(false);
    toast.success('Matriz de permissões salva');
  }

  function reset() {
    if (!confirm('Restaurar valores padrão?')) return;
    const def = defaultMatrix();
    setMatrix(def);
    localStorage.removeItem(STORAGE_KEY);
    setDirty(false);
    toast.success('Padrões restaurados');
  }

  return (
    <PermissionGate permission="manage_users" fallback={<p className="text-[#A0A0A0]">Sem permissão</p>}>
      <div>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-gold" />
            <div>
              <h1 className="text-2xl font-bold">Matriz de Permissões</h1>
              <p className="text-xs text-[#A0A0A0]">Configure quais papéis acessam cada recurso</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={reset}
              className="inline-flex items-center gap-1 px-3 py-2 bg-[#1A1A1A] border border-[#2E2E2E] rounded-lg text-xs text-[#A0A0A0] hover:text-[#F5F5F5]"
            >
              <RotateCcw className="h-3 w-3" /> Restaurar padrão
            </button>
            <button
              onClick={save}
              disabled={!dirty}
              className="inline-flex items-center gap-1 px-3 py-2 bg-gold text-[#0A0A0A] rounded-lg text-xs font-semibold disabled:opacity-50"
            >
              <Save className="h-3 w-3" /> Salvar
            </button>
          </div>
        </div>

        <div className="card-admin overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#2E2E2E] bg-[#0A0A0A]/40">
                  <th className="px-4 py-3 text-xs font-medium text-[#A0A0A0] uppercase text-left">Permissão</th>
                  {ROLES.map((r) => (
                    <th key={r} className="px-3 py-3 text-xs font-medium uppercase text-center text-gold">
                      {ROLE_LABELS[r]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ALL_PERMISSIONS.map((p) => (
                  <tr key={p} className="border-b border-[#2E2E2E] hover:bg-surface/30">
                    <td className="px-4 py-3 text-sm">{PERM_LABELS[p]}</td>
                    {ROLES.map((r) => {
                      const checked = matrix[r]?.[p] ?? false;
                      const locked = r === 'owner';
                      return (
                        <td key={r} className="px-3 py-3 text-center">
                          <button
                            onClick={() => toggle(r, p)}
                            disabled={locked}
                            className={`w-6 h-6 rounded-md border transition-all inline-flex items-center justify-center ${
                              checked
                                ? 'bg-gold border-gold text-[#0A0A0A]'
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
          Owner sempre tem acesso total. Mudanças aplicam-se localmente até o backend RBAC dinâmico estar disponível.
        </p>
      </div>
    </PermissionGate>
  );
}
