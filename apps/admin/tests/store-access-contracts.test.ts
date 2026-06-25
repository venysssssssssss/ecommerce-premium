import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const repo = (path: string) => readFileSync(resolve(process.cwd(), '..', '..', path), 'utf8');

describe('store access contracts', () => {
  it('does not let regular admin users list every store globally', () => {
    const storesApi = repo('apps/api/src/api/v1/admin/stores.py');

    expect(storesApi).toContain('current_user.role in {"super_admin", "platform_admin"}');
    expect(storesApi).not.toContain('if current_user.is_admin:');
    expect(storesApi).toContain('TenantMember.user_id == current_user.id');
    expect(storesApi).toContain('Store.tenant_id.in_(tenant_ids)');
  });

  it('keeps store creation behind the active plan limit', () => {
    const storesApi = repo('apps/api/src/api/v1/admin/stores.py');
    const switcher = repo('apps/admin/src/components/layout/StoreSwitcher.tsx');

    expect(storesApi).toContain('await check_store_limit(db, store.tenant_id)');
    expect(storesApi).toContain('await increment_usage(db, store.tenant_id, "max_stores")');
    expect(switcher).toContain("api.post('/admin/stores'");
    expect(switcher).toContain('canCreateStore');
    expect(switcher).toContain('Limite de {maxStores ?? 1} loja(s) do plano atingido.');
  });
});
