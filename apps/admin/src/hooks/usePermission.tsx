'use client';

import { createContext, useCallback, useContext } from 'react';
import {
  ALL_PERMISSIONS,
  type Permission,
  type Role,
  can as rbacCan,
  canAny as rbacCanAny,
  normalizeRole,
  ROLE_PERMISSIONS,
} from '@/lib/rbac';

export { ALL_PERMISSIONS, ROLE_PERMISSIONS };
export type { Permission, Role };

interface PermissionContextValue {
  role: Role;
  permissions: readonly Permission[];
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (permissions: Permission[]) => boolean;
}

const PermissionContext = createContext<PermissionContextValue | null>(null);

interface PermissionProviderProps {
  role: string;
  children: React.ReactNode;
}

export function PermissionProvider({ role, children }: PermissionProviderProps) {
  const normalized = normalizeRole(role);
  const permissions = ROLE_PERMISSIONS[normalized];

  const hasPermission = useCallback(
    (permission: Permission) => rbacCan(normalized, permission),
    [normalized],
  );

  const hasAnyPermission = useCallback(
    (perms: Permission[]) => rbacCanAny(normalized, perms),
    [normalized],
  );

  return (
    <PermissionContext.Provider
      value={{ role: normalized, permissions, hasPermission, hasAnyPermission }}
    >
      {children}
    </PermissionContext.Provider>
  );
}

export function usePermission(): PermissionContextValue {
  const ctx = useContext(PermissionContext);
  if (!ctx) {
    throw new Error('usePermission must be used within a <PermissionProvider>');
  }
  return ctx;
}

interface PermissionGateProps {
  permission?: Permission;
  anyOf?: Permission[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function PermissionGate({
  permission,
  anyOf,
  children,
  fallback = null,
}: PermissionGateProps) {
  const { hasPermission, hasAnyPermission } = usePermission();

  let allowed = false;
  if (permission) {
    allowed = hasPermission(permission);
  } else if (anyOf && anyOf.length > 0) {
    allowed = hasAnyPermission(anyOf);
  } else {
    allowed = true;
  }

  return <>{allowed ? children : fallback}</>;
}
