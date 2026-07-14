/** Single source of truth for admin RBAC (Sprint 9). */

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

export type Role =
  | 'owner'
  | 'admin'
  | 'manager'
  | 'editor'
  | 'support'
  | 'viewer'
  | 'customer';

export const STAFF_ROLES: readonly Role[] = [
  'owner',
  'admin',
  'manager',
  'editor',
  'support',
  'viewer',
];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS,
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
  editor: ['dashboard', 'manage_products', 'manage_orders'],
  support: ['dashboard', 'manage_orders', 'manage_customers'],
  viewer: ['dashboard'],
  customer: [],
};

/** Route → required permission */
export const ROUTE_PERMISSIONS: Record<string, Permission> = {
  '/': 'dashboard',
  '/perfil': 'dashboard',
  '/plano': 'manage_settings',
  '/produtos': 'manage_products',
  '/produtos/novo': 'manage_products',
  '/categorias': 'manage_products',
  '/marcas': 'manage_products',
  '/estoque': 'manage_inventory',
  '/pedidos': 'manage_orders',
  '/carrinhos/abandonados': 'manage_orders',
  '/pedidos/print': 'manage_orders',
  '/promocoes': 'manage_promotions',
  '/cupons': 'manage_promotions',
  '/cupons/novo': 'manage_promotions',
  '/clientes': 'manage_customers',
  '/reviews': 'manage_reviews',
  '/relatorios': 'manage_settings',
  '/integracoes': 'manage_settings',
  '/notificacoes': 'manage_settings',
  '/configuracoes': 'manage_settings',
  '/configuracoes/aparencia': 'manage_settings',
  '/auditoria': 'manage_audit',
  '/usuarios': 'manage_users',
  '/usuarios/permissoes': 'manage_users',
};

export function normalizeRole(role: string | undefined | null): Role {
  const r = (role || 'customer') as Role;
  if (r in ROLE_PERMISSIONS) return r;
  return 'customer';
}

export function can(role: string | undefined | null, permission: Permission): boolean {
  const r = normalizeRole(role);
  return ROLE_PERMISSIONS[r].includes(permission);
}

export function canAny(role: string | undefined | null, permissions: Permission[]): boolean {
  return permissions.some((p) => can(role, p));
}

export function getVisibleNavItems(role: string | undefined | null) {
  const r = normalizeRole(role);
  const perms = ROLE_PERMISSIONS[r];
  return Object.entries(ROUTE_PERMISSIONS).filter(([, perm]) => perms.includes(perm));
}

export function canAccessRoute(role: string | undefined | null, pathname: string): boolean {
  if (pathname === '/login' || pathname.startsWith('/login/')) return true;
  if (pathname === '/403') return true;

  // Match longest prefix
  const sorted = Object.keys(ROUTE_PERMISSIONS).sort((a, b) => b.length - a.length);
  for (const route of sorted) {
    if (pathname === route || (route !== '/' && pathname.startsWith(route + '/'))) {
      return can(role, ROUTE_PERMISSIONS[route]);
    }
    if (pathname === route) {
      return can(role, ROUTE_PERMISSIONS[route]);
    }
  }
  if (pathname.startsWith('/produtos/')) return can(role, 'manage_products');
  if (pathname.startsWith('/clientes/')) return can(role, 'manage_customers');
  return can(role, 'dashboard');
}

export function isStaffRole(role: string | undefined | null): boolean {
  return STAFF_ROLES.includes(normalizeRole(role));
}
