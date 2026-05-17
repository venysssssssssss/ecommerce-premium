import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import {
  PermissionProvider,
  PermissionGate,
  usePermission,
  ROLE_PERMISSIONS,
  type Role,
  type Permission,
} from '@/hooks/usePermission';

// ── Helper ───────────────────────────────────────────────────

function PermissionTester({ role }: { role: Role }) {
  return (
    <PermissionProvider role={role}>
      <PermissionGate permission="manage_products">
        <button data-testid="edit-product">Editar Produto</button>
      </PermissionGate>
      <PermissionGate permission="manage_users">
        <button data-testid="manage-users">Gerenciar Usuários</button>
      </PermissionGate>
      <PermissionGate permission="dashboard">
        <span data-testid="dashboard-visible">Dashboard</span>
      </PermissionGate>
      <PermissionGate permission="manage_settings" fallback={<span data-testid="no-settings">Sem permissão</span>}>
        <span data-testid="settings-visible">Settings</span>
      </PermissionGate>
      <PermissionGate anyOf={['manage_products', 'manage_orders']}>
        <span data-testid="any-of-visible">Catálogo ou Pedidos</span>
      </PermissionGate>
      <PermissionGate>
        <span data-testid="no-perm-specified">Sempre visível</span>
      </PermissionGate>
      <HookTester />
    </PermissionProvider>
  );
}

function HookTester() {
  const { role, permissions, hasPermission, hasAnyPermission } = usePermission();
  return (
    <div>
      <span data-testid="hook-role">{role}</span>
      <span data-testid="hook-perm-count">{permissions.length}</span>
      <span data-testid="hook-has-dashboard">{hasPermission('dashboard').toString()}</span>
      <span data-testid="hook-has-manage-users">{hasPermission('manage_users').toString()}</span>
      <span data-testid="hook-any-products-orders">
        {hasAnyPermission(['manage_products', 'manage_orders']).toString()}
      </span>
    </div>
  );
}

// ── Tests ────────────────────────────────────────────────────

describe('usePermission', () => {
  it('throws when used outside PermissionProvider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<HookTester />)).toThrow(
      'usePermission must be used within a <PermissionProvider>',
    );
    spy.mockRestore();
  });
});

describe('ROLE_PERMISSIONS mapping', () => {
  it('owner has all permissions', () => {
    expect(ROLE_PERMISSIONS.owner.length).toBe(10);
  });

  it('manager has 9 permissions (no manage_users)', () => {
    expect(ROLE_PERMISSIONS.manager).not.toContain('manage_users');
    expect(ROLE_PERMISSIONS.manager.length).toBe(9);
  });

  it('viewer has only dashboard', () => {
    expect(ROLE_PERMISSIONS.viewer).toEqual(['dashboard']);
  });

  it('customer has no permissions', () => {
    expect(ROLE_PERMISSIONS.customer).toEqual([]);
  });
});

describe('PermissionGate with owner role', () => {
  it('shows all gated content', () => {
    render(<PermissionTester role="owner" />);

    expect(screen.getByTestId('edit-product')).toBeInTheDocument();
    expect(screen.getByTestId('manage-users')).toBeInTheDocument();
    expect(screen.getByTestId('dashboard-visible')).toBeInTheDocument();
    expect(screen.getByTestId('settings-visible')).toBeInTheDocument();
    expect(screen.getByTestId('any-of-visible')).toBeInTheDocument();
    expect(screen.getByTestId('no-perm-specified')).toBeInTheDocument();
  });

  it('does NOT show fallback', () => {
    render(<PermissionTester role="owner" />);
    expect(screen.queryByTestId('no-settings')).not.toBeInTheDocument();
  });
});

describe('PermissionGate with viewer role', () => {
  it('shows only dashboard content', () => {
    render(<PermissionTester role="viewer" />);

    expect(screen.getByTestId('dashboard-visible')).toBeInTheDocument();
    expect(screen.queryByTestId('edit-product')).not.toBeInTheDocument();
    expect(screen.queryByTestId('manage-users')).not.toBeInTheDocument();
  });

  it('shows fallback for settings', () => {
    render(<PermissionTester role="viewer" />);
    expect(screen.getByTestId('no-settings')).toBeInTheDocument();
    expect(screen.queryByTestId('settings-visible')).not.toBeInTheDocument();
  });

  it('hides anyOf content (no products or orders)', () => {
    render(<PermissionTester role="viewer" />);
    expect(screen.queryByTestId('any-of-visible')).not.toBeInTheDocument();
  });

  it('always shows content without permission specified', () => {
    render(<PermissionTester role="viewer" />);
    expect(screen.getByTestId('no-perm-specified')).toBeInTheDocument();
  });
});

describe('PermissionGate with manager role', () => {
  it('shows products but not users', () => {
    render(<PermissionTester role="manager" />);

    expect(screen.getByTestId('edit-product')).toBeInTheDocument();
    expect(screen.getByTestId('dashboard-visible')).toBeInTheDocument();
    expect(screen.getByTestId('settings-visible')).toBeInTheDocument();
    expect(screen.queryByTestId('manage-users')).not.toBeInTheDocument();
  });

  it('shows anyOf content (has manage_products)', () => {
    render(<PermissionTester role="manager" />);
    expect(screen.getByTestId('any-of-visible')).toBeInTheDocument();
  });
});

describe('PermissionGate with customer role', () => {
  it('hides all gated content except ungated', () => {
    render(<PermissionTester role="customer" />);

    expect(screen.queryByTestId('edit-product')).not.toBeInTheDocument();
    expect(screen.queryByTestId('manage-users')).not.toBeInTheDocument();
    expect(screen.queryByTestId('dashboard-visible')).not.toBeInTheDocument();
    expect(screen.queryByTestId('settings-visible')).not.toBeInTheDocument();
    expect(screen.queryByTestId('any-of-visible')).not.toBeInTheDocument();
    expect(screen.getByTestId('no-perm-specified')).toBeInTheDocument();
  });
});

describe('usePermission hook values', () => {
  it('reports correct role and permissions for owner', () => {
    render(<PermissionTester role="owner" />);

    expect(screen.getByTestId('hook-role').textContent).toBe('owner');
    expect(screen.getByTestId('hook-perm-count').textContent).toBe('10');
    expect(screen.getByTestId('hook-has-dashboard').textContent).toBe('true');
    expect(screen.getByTestId('hook-has-manage-users').textContent).toBe('true');
    expect(screen.getByTestId('hook-any-products-orders').textContent).toBe('true');
  });

  it('reports correct values for viewer', () => {
    render(<PermissionTester role="viewer" />);

    expect(screen.getByTestId('hook-role').textContent).toBe('viewer');
    expect(screen.getByTestId('hook-perm-count').textContent).toBe('1');
    expect(screen.getByTestId('hook-has-dashboard').textContent).toBe('true');
    expect(screen.getByTestId('hook-has-manage-users').textContent).toBe('false');
    expect(screen.getByTestId('hook-any-products-orders').textContent).toBe('false');
  });
});
