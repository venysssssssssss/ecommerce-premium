'use client';

import { useAuth } from '@/lib/auth';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Sidebar } from './Sidebar';
import { MobileSidebar } from './MobileSidebar';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import {
  LayoutDashboard, Package, FolderTree, Tag, Warehouse,
  ShoppingBag, Users, Settings, Star, FileText, Ticket, Shield,
  Bell, BarChart3, Plug, LogOut,
} from 'lucide-react';

const PERM_ROLES: Record<string, string[]> = {
  customer: [],
  viewer: ['dashboard'],
  support: ['dashboard', 'manage_orders', 'manage_customers'],
  editor: ['dashboard', 'manage_products', 'manage_orders'],
  manager: ['dashboard', 'manage_products', 'manage_orders', 'manage_promotions', 'manage_inventory', 'manage_customers', 'manage_reviews', 'manage_settings', 'manage_audit'],
  admin: ['dashboard', 'manage_products', 'manage_orders', 'manage_promotions', 'manage_inventory', 'manage_customers', 'manage_reviews', 'manage_settings', 'manage_audit', 'manage_users'],
  owner: ['dashboard', 'manage_products', 'manage_orders', 'manage_promotions', 'manage_inventory', 'manage_customers', 'manage_reviews', 'manage_settings', 'manage_audit', 'manage_users'],
};

const allNavItems = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard, permission: 'dashboard' },
  { label: 'Produtos', href: '/produtos', icon: Package, permission: 'manage_products' },
  { label: 'Categorias', href: '/categorias', icon: FolderTree, permission: 'manage_products' },
  { label: 'Marcas', href: '/marcas', icon: Tag, permission: 'manage_products' },
  { label: 'Estoque', href: '/estoque', icon: Warehouse, permission: 'manage_inventory' },
  { label: 'Pedidos', href: '/pedidos', icon: ShoppingBag, permission: 'manage_orders' },
  { label: 'Promoções', href: '/promocoes', icon: Ticket, permission: 'manage_promotions' },
  { label: 'Cupons', href: '/cupons', icon: Tag, permission: 'manage_promotions' },
  { label: 'Clientes', href: '/clientes', icon: Users, permission: 'manage_customers' },
  { label: 'Reviews', href: '/reviews', icon: Star, permission: 'manage_reviews' },
  { label: 'Relatórios', href: '/relatorios', icon: BarChart3, permission: 'manage_settings' },
  { label: 'Integrações', href: '/integracoes', icon: Plug, permission: 'manage_settings' },
  { label: 'Notificações', href: '/notificacoes', icon: Bell, permission: 'manage_settings' },
  { label: 'Configurações', href: '/configuracoes', icon: Settings, permission: 'manage_settings' },
  { label: 'Auditoria', href: '/auditoria', icon: FileText, permission: 'manage_audit' },
  { label: 'Usuários', href: '/usuarios', icon: Users, permission: 'manage_users' },
  { label: 'Permissões', href: '/usuarios/permissoes', icon: Shield, permission: 'manage_users' },
];

export function AuthWrapper({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isLoginPage = pathname === '/login' || pathname.startsWith('/login/');

  useEffect(() => {
    if (!loading && !isAuthenticated && !isLoginPage) {
      router.push('/login');
    }
  }, [loading, isAuthenticated, isLoginPage, router]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  // Login page renders without sidebar
  if (isLoginPage) {
    return <>{children}</>;
  }

  // Not authenticated and not login page (shouldn't reach due to redirect)
  if (!isAuthenticated) {
    return null;
  }

  const role = user?.role || 'viewer';
  const allowedPermissions = PERM_ROLES[role] || PERM_ROLES.viewer;
  const visibleItems = allNavItems.filter((item) => allowedPermissions.includes(item.permission));

  // Authenticated layout with sidebar
  return (
    <div className="flex h-screen">
      {/* Skip to content link for a11y */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[200] focus:bg-gold focus:text-[#0A0A0A] focus:px-4 focus:py-2 focus:rounded-lg focus:text-sm focus:font-semibold"
      >
        Pular para conteúdo principal
      </a>

      {/* Desktop sidebar */}
      <Sidebar />

      {/* Mobile sidebar */}
      <MobileSidebar items={visibleItems} />

      <main id="main-content" className="flex-1 overflow-auto p-4 md:p-6" role="main">
        {children}
      </main>

      {/* Onboarding wizard for first-time users */}
      <OnboardingWizard />
    </div>
  );
}
