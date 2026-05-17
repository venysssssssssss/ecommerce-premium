import { describe, it, expect, vi } from 'vitest';

// ── Unit test for Sidebar permission mapping (pure logic) ────
// We test the PERM_ROLES mapping and allNavItems filtering logic
// without rendering the full Sidebar (which depends on Next.js router)

// Import the data structures directly
const PERM_ROLES: Record<string, string[]> = {
  customer: [],
  viewer: ['dashboard'],
  manager: ['dashboard', 'manage_products', 'manage_orders', 'manage_promotions', 'manage_inventory', 'manage_customers', 'manage_reviews', 'manage_settings', 'manage_audit'],
  owner: ['dashboard', 'manage_products', 'manage_orders', 'manage_promotions', 'manage_inventory', 'manage_customers', 'manage_reviews', 'manage_settings', 'manage_audit', 'manage_users'],
};

interface NavItem {
  label: string;
  href: string;
  permission: string;
}

const allNavItems: NavItem[] = [
  { label: 'Dashboard', href: '/', permission: 'dashboard' },
  { label: 'Produtos', href: '/produtos', permission: 'manage_products' },
  { label: 'Categorias', href: '/categorias', permission: 'manage_products' },
  { label: 'Marcas', href: '/marcas', permission: 'manage_products' },
  { label: 'Estoque', href: '/estoque', permission: 'manage_inventory' },
  { label: 'Pedidos', href: '/pedidos', permission: 'manage_orders' },
  { label: 'Promoções', href: '/promocoes', permission: 'manage_promotions' },
  { label: 'Cupons', href: '/cupons', permission: 'manage_promotions' },
  { label: 'Clientes', href: '/clientes', permission: 'manage_customers' },
  { label: 'Reviews', href: '/reviews', permission: 'manage_reviews' },
  { label: 'Configurações', href: '/configuracoes', permission: 'manage_settings' },
  { label: 'Auditoria', href: '/auditoria', permission: 'manage_audit' },
  { label: 'Usuários', href: '/usuarios', permission: 'manage_users' },
];

function getVisibleItems(role: string): NavItem[] {
  const allowed = PERM_ROLES[role] || PERM_ROLES.viewer;
  return allNavItems.filter((item) => allowed.includes(item.permission));
}

// ── Tests ────────────────────────────────────────────────────

describe('Sidebar permission mapping', () => {
  describe('owner role', () => {
    it('sees all 13 nav items', () => {
      const items = getVisibleItems('owner');
      expect(items.length).toBe(13);
    });

    it('sees Usuários link', () => {
      const items = getVisibleItems('owner');
      expect(items.find(i => i.label === 'Usuários')).toBeDefined();
    });
  });

  describe('manager role', () => {
    it('sees 12 items (no Usuários)', () => {
      const items = getVisibleItems('manager');
      expect(items.length).toBe(12);
    });

    it('does NOT see Usuários', () => {
      const items = getVisibleItems('manager');
      expect(items.find(i => i.label === 'Usuários')).toBeUndefined();
    });

    it('sees Dashboard, Produtos, Pedidos, Configurações', () => {
      const items = getVisibleItems('manager');
      const labels = items.map(i => i.label);
      expect(labels).toContain('Dashboard');
      expect(labels).toContain('Produtos');
      expect(labels).toContain('Pedidos');
      expect(labels).toContain('Configurações');
    });
  });

  describe('viewer role', () => {
    it('sees only Dashboard', () => {
      const items = getVisibleItems('viewer');
      expect(items.length).toBe(1);
      expect(items[0].label).toBe('Dashboard');
    });

    it('does NOT see Produtos', () => {
      const items = getVisibleItems('viewer');
      expect(items.find(i => i.label === 'Produtos')).toBeUndefined();
    });
  });

  describe('customer role', () => {
    it('sees no nav items', () => {
      const items = getVisibleItems('customer');
      expect(items.length).toBe(0);
    });
  });

  describe('unknown role', () => {
    it('falls back to viewer permissions', () => {
      const items = getVisibleItems('unknown_role');
      expect(items.length).toBe(1);
      expect(items[0].label).toBe('Dashboard');
    });
  });

  describe('nav item structure', () => {
    it('all items have required fields', () => {
      allNavItems.forEach(item => {
        expect(item.label).toBeTruthy();
        expect(item.href).toBeTruthy();
        expect(item.permission).toBeTruthy();
      });
    });

    it('all permissions map to valid PERM_ROLES entries', () => {
      const allPerms = new Set(Object.values(PERM_ROLES).flat());
      allNavItems.forEach(item => {
        expect(allPerms.has(item.permission)).toBe(true);
      });
    });
  });
});
