export type UserRole = 'owner' | 'admin' | 'manager' | 'viewer';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  is_admin: boolean;
  email_verified_at?: string;
  onboarding_completed_at?: string;
  created_at: string;
}
