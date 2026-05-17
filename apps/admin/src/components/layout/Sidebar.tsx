'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Package, FolderTree, ShoppingBag, Tag, Warehouse,
  Users, Settings, LogOut, FileText, Ticket, Star, Plug, Shield, Bell, BarChart3,
} from 'lucide-react';
import { TenantBadge } from './TenantBadge';
import { UsageBar } from './UsageBar';
import { useAuth } from '@/lib/auth';

const ROLE_NAV_MAP: Record<string, string[]> = {
  owner: ['dashboard', 'manage_products', 'manage_orders', 'manage_promotions', 'manage_inventory', 'manage_customers', 'manage_reviews', 'manage_settings', 'manage_audit', 'manage_users'],
  manager: ['dashboard', 'manage_products', 'manage_orders', 'manage_promotions', 'manage_inventory', 'manage_customers', 'manage_reviews', 'manage_settings', 'manage_audit'],
  viewer: ['dashboard'],
};

const PERM_ROLES: Record<string, string[]> = {
  customer: [],
  viewer: ['dashboard'],
  manager: ['dashboard', 'manage_products', 'manage_orders', 'manage_promotions', 'manage_inventory', 'manage_customers', 'manage_reviews', 'manage_settings', 'manage_audit'],
  owner: ['dashboard', 'manage_products', 'manage_orders', 'manage_promotions', 'manage_inventory', 'manage_customers', 'manage_reviews', 'manage_settings', 'manage_audit', 'manage_users'],
};

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: string;
}

const allNavItems: NavItem[] = [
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

export function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuth();

  const role = user?.role || 'viewer';
  const allowedPermissions = PERM_ROLES[role] || PERM_ROLES.viewer;

  const visibleItems = allNavItems.filter((item) => allowedPermissions.includes(item.permission));

  return (
    <aside className="w-64 bg-[#121212] border-r border-[#2E2E2E] flex flex-col shrink-0">
      <div className="h-0.5 bg-gradient-to-r from-[#A8892E] via-[#C9A84C] to-[#D4B96A]" />
      <div className="h-16 flex items-center justify-between px-6 border-b border-[#2E2E2E]">
        <span className="text-lg font-bold">
          <span className="text-gold">THURAM</span>
          <span className="text-[#F5F5F5]"> Admin</span>
        </span>
        <TenantBadge />
      </div>

      <nav className="flex-1 py-4 overflow-y-auto">
        {visibleItems.map(({ label, href, icon: Icon }) => {
          const isActive = pathname === href || (href !== '/' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-6 py-3 text-sm transition-all duration-200 ${
                isActive
                  ? 'bg-[#C9A84C]/10 text-gold border-r-2 border-gold'
                  : 'text-[#A0A0A0] hover:text-[#F5F5F5] hover:bg-[#242424] border-r-2 border-transparent'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="flex-1">{label}</span>
            </Link>
          );
        })}
      </nav>

      <UsageBar />

      <div className="p-4 border-t border-[#2E2E2E] space-y-3">
        <LogoutButton />
        <div className="text-xs text-[#A0A0A0]">Thuram Cell v0.1.0</div>
      </div>
    </aside>
  );
}

function LogoutButton() {
  const { logout } = useAuth();
  return (
    <button
      onClick={logout}
      className="flex items-center gap-2 text-sm text-[#A0A0A0] hover:text-red-400 transition-colors"
    >
      <LogOut className="h-4 w-4" />
      Sair
    </button>
  );
}
