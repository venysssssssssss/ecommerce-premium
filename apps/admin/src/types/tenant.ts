export interface Tenant {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  settings: Record<string, unknown>;
  created_at: string;
}

export interface TenantMember {
  id: string;
  user_id: string;
  tenant_id: string;
  role: 'owner' | 'admin' | 'manager' | 'viewer';
  name: string;
  email: string;
}

export interface Store {
  id: string;
  tenant_id: string;
  name: string;
  slug: string;
  domain?: string;
  currency: string;
  timezone: string;
  is_active: boolean;
  settings: Record<string, unknown>;
}
