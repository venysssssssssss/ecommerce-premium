import { describe, it, expect } from 'vitest';
import { can, canAccessRoute, isStaffRole, normalizeRole } from '@/lib/rbac';
import { canUsePlanFeature, featureEnabled, getNavItemsForRole, getPlanGateForPath } from '@/lib/nav';

describe('rbac', () => {
  it('owner has all permissions', () => {
    expect(can('owner', 'manage_users')).toBe(true);
    expect(can('owner', 'manage_audit')).toBe(true);
  });

  it('viewer only dashboard', () => {
    expect(can('viewer', 'dashboard')).toBe(true);
    expect(can('viewer', 'manage_products')).toBe(false);
  });

  it('editor can products not users', () => {
    expect(can('editor', 'manage_products')).toBe(true);
    expect(can('editor', 'manage_users')).toBe(false);
  });

  it('admin role is staff', () => {
    expect(isStaffRole('admin')).toBe(true);
    expect(isStaffRole('customer')).toBe(false);
  });

  it('unknown role falls back to customer', () => {
    expect(normalizeRole('unknown')).toBe('customer');
  });

  it('blocks viewer from /produtos route', () => {
    expect(canAccessRoute('viewer', '/produtos')).toBe(false);
    expect(canAccessRoute('editor', '/produtos')).toBe(true);
  });

  it('owner sees 20 nav items including messages and abandoned carts', () => {
    const items = getNavItemsForRole('owner');
    expect(items.length).toBe(20);
    expect(items.some((i: { href: string }) => i.href === '/mensagens')).toBe(true);
    expect(items.some((i: { href: string }) => i.href === '/carrinhos/abandonados')).toBe(true);
  });

  it('support sees orders and customers', () => {
    const items = getNavItemsForRole('support');
    expect(items.some((i: { href: string }) => i.href === '/pedidos')).toBe(true);
    expect(items.some((i: { href: string }) => i.href === '/produtos')).toBe(false);
  });

  it('evaluates plan feature values consistently', () => {
    expect(featureEnabled(true)).toBe(true);
    expect(featureEnabled(1)).toBe(true);
    expect(featureEnabled('true')).toBe(true);
    expect(featureEnabled(false)).toBe(false);
    expect(featureEnabled(0)).toBe(false);
    expect(featureEnabled('false')).toBe(false);
  });

  it('keeps plan-gated routes blocked when the feature is unavailable', () => {
    const features = { coupons: false, data_basic: true };
    expect(canUsePlanFeature(features, 'coupons')).toBe(false);
    expect(getPlanGateForPath('/promocoes', features)?.planFeature).toBe('coupons');
    expect(getPlanGateForPath('/relatorios', features)).toBeNull();
  });
});
