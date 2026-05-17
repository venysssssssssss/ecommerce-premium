'use client';

import { createContext, useCallback, useContext } from 'react';

// ── Permission definitions ───────────────────────────────────

export const ALL_PERMISSIONS = [
  'dashboard',
  'manage_products',
  'manage_orders',
  'manage_promotions',
  'manage_inventory',
  'manage_customers',
  'manage_reviews',
  'manage_settings',
  'manage_audit',
  'manage_users',
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

export type Role = 'owner' | 'manager' | 'viewer' | 'customer';

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: ALL_PERMISSIONS,
  manager: [
    'dashboard',
    'manage_products',
    'manage_orders',
    'manage_promotions',
    'manage_inventory',
    'manage_customers',
    'manage_reviews',
    'manage_settings',
    'manage_audit',
  ],
  viewer: ['dashboard'],
  customer: [],
};

// ── Context ──────────────────────────────────────────────────

interface PermissionContextValue {
  role: Role;
  permissions: readonly Permission[];
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (permissions: Permission[]) => boolean;
}

const PermissionContext = createContext<PermissionContextValue | null>(null);

// ── Provider ─────────────────────────────────────────────────

interface PermissionProviderProps {
  role: Role;
  children: React.ReactNode;
}

export function PermissionProvider({ role, children }: PermissionProviderProps) {
  const permissions = ROLE_PERMISSIONS[role] ?? ROLE_PERMISSIONS.customer;

  const hasPermission = useCallback(
    (permission: Permission) => permissions.includes(permission),
    [permissions],
  );

  const hasAnyPermission = useCallback(
    (perms: Permission[]) => perms.some((p) => permissions.includes(p)),
    [permissions],
  );

  return (
    <PermissionContext.Provider value={{ role, permissions, hasPermission, hasAnyPermission }}>
      {children}
    </PermissionContext.Provider>
  );
}

// ── Hook ─────────────────────────────────────────────────────

export function usePermission(): PermissionContextValue {
  const ctx = useContext(PermissionContext);
  if (!ctx) {
    throw new Error('usePermission must be used within a <PermissionProvider>');
  }
  return ctx;
}

// ── Gate Component ───────────────────────────────────────────

interface PermissionGateProps {
  /** Single permission required */
  permission?: Permission;
  /** Any of these permissions grants access */
  anyOf?: Permission[];
  /** Content shown when permitted */
  children: React.ReactNode;
  /** Optional fallback when NOT permitted (default: null) */
  fallback?: React.ReactNode;
}

export function PermissionGate({ permission, anyOf, children, fallback = null }: PermissionGateProps) {
  const { hasPermission, hasAnyPermission } = usePermission();

  let allowed = false;
  if (permission) {
    allowed = hasPermission(permission);
  } else if (anyOf && anyOf.length > 0) {
    allowed = hasAnyPermission(anyOf);
  } else {
    // No permission specified = always show
    allowed = true;
  }

  return <>{allowed ? children : fallback}</>;
}
