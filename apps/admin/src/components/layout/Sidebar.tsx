'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, Package, FolderTree, ShoppingBag, Tag, Warehouse,
  Users, Settings, LogOut, FileText, Ticket, Star, Plug, Shield, Bell, BarChart3,
  Command,
} from 'lucide-react';
import { TenantBadge } from './TenantBadge';
import { UsageBar } from './UsageBar';
import { NotificationBell } from './NotificationBell';
import { useAuth } from '@/lib/auth';

const PERM_ROLES: Record<string, string[]> = {
  customer: [],
  viewer: ['dashboard'],
  support: ['dashboard', 'manage_orders', 'manage_customers'],
  editor: ['dashboard', 'manage_products', 'manage_orders'],
  manager: ['dashboard', 'manage_products', 'manage_orders', 'manage_promotions', 'manage_inventory', 'manage_customers', 'manage_reviews', 'manage_settings', 'manage_audit'],
  admin: ['dashboard', 'manage_products', 'manage_orders', 'manage_promotions', 'manage_inventory', 'manage_customers', 'manage_reviews', 'manage_settings', 'manage_audit', 'manage_users'],
  owner: ['dashboard', 'manage_products', 'manage_orders', 'manage_promotions', 'manage_inventory', 'manage_customers', 'manage_reviews', 'manage_settings', 'manage_audit', 'manage_users'],
};

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission: string;
  shortcut?: string;
}

const allNavItems: NavItem[] = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard, permission: 'dashboard', shortcut: 'g d' },
  { label: 'Produtos', href: '/produtos', icon: Package, permission: 'manage_products', shortcut: 'g p' },
  { label: 'Categorias', href: '/categorias', icon: FolderTree, permission: 'manage_products' },
  { label: 'Marcas', href: '/marcas', icon: Tag, permission: 'manage_products' },
  { label: 'Estoque', href: '/estoque', icon: Warehouse, permission: 'manage_inventory', shortcut: 'g e' },
  { label: 'Pedidos', href: '/pedidos', icon: ShoppingBag, permission: 'manage_orders', shortcut: 'g o' },
  { label: 'Promoções', href: '/promocoes', icon: Ticket, permission: 'manage_promotions' },
  { label: 'Cupons', href: '/cupons', icon: Tag, permission: 'manage_promotions' },
  { label: 'Clientes', href: '/clientes', icon: Users, permission: 'manage_customers', shortcut: 'g c' },
  { label: 'Reviews', href: '/reviews', icon: Star, permission: 'manage_reviews', shortcut: 'g r' },
  { label: 'Relatórios', href: '/relatorios', icon: BarChart3, permission: 'manage_settings' },
  { label: 'Integrações', href: '/integracoes', icon: Plug, permission: 'manage_settings' },
  { label: 'Notificações', href: '/notificacoes', icon: Bell, permission: 'manage_settings' },
  { label: 'Configurações', href: '/configuracoes', icon: Settings, permission: 'manage_settings', shortcut: 'g s' },
  { label: 'Auditoria', href: '/auditoria', icon: FileText, permission: 'manage_audit', shortcut: 'g a' },
  { label: 'Usuários', href: '/usuarios', icon: Users, permission: 'manage_users', shortcut: 'g u' },
  { label: 'Permissões', href: '/usuarios/permissoes', icon: Shield, permission: 'manage_users' },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuth();

  const role = user?.role || 'viewer';
  const allowedPermissions = PERM_ROLES[role] || PERM_ROLES.viewer;

  const visibleItems = allNavItems.filter((item) => allowedPermissions.includes(item.permission));

  return (
    <aside
      className="w-64 bg-[#121212] border-r border-[#2E2E2E] flex flex-col shrink-0"
      role="navigation"
      aria-label="Menu principal"
    >
      <div className="h-0.5 bg-gradient-to-r from-[#A8892E] via-[#C9A84C] to-[#D4B96A]" />
      <div className="h-16 flex items-center justify-between px-6 border-b border-[#2E2E2E]">
        <span className="text-lg font-bold">
          <span className="text-gold">THURAM</span>
          <span className="text-[#F5F5F5]"> Admin</span>
        </span>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <TenantBadge />
        </div>
      </div>

      {/* Command Palette shortcut hint */}
      <button
        onClick={() => window.dispatchEvent(new CustomEvent('toggle-command-palette'))}
        className="mx-4 mt-3 flex items-center gap-2 px-3 py-2 rounded-lg bg-[#1A1A1A] border border-[#2E2E2E] text-xs text-[#707070] hover:text-[#A0A0A0] hover:border-[#3E3E3E] transition-all"
        aria-label="Abrir busca rápida (Ctrl+K)"
      >
        <Command className="h-3.5 w-3.5" />
        <span className="flex-1 text-left">Busca rápida…</span>
        <kbd className="bg-[#242424] px-1.5 py-0.5 rounded text-[10px] font-mono border border-[#2E2E2E]">⌘K</kbd>
      </button>

      <nav className="flex-1 py-3 overflow-y-auto" aria-label="Navegação admin">
        {visibleItems.map(({ label, href, icon: Icon, shortcut }) => {
          const isActive = pathname === href || (href !== '/' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-6 py-3 text-sm transition-all duration-200 group ${
                isActive
                  ? 'bg-[#C9A84C]/10 text-gold border-r-2 border-gold'
                  : 'text-[#A0A0A0] hover:text-[#F5F5F5] hover:bg-[#242424] border-r-2 border-transparent'
              }`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="flex-1">{label}</span>
              {shortcut && (
                <kbd className="hidden group-hover:inline text-[10px] bg-[#242424] px-1 py-0.5 rounded font-mono text-[#707070] border border-[#2E2E2E]">
                  {shortcut}
                </kbd>
              )}
            </Link>
          );
        })}
      </nav>

      <UsageBar />

      <div className="p-4 border-t border-[#2E2E2E] space-y-2">
        <LogoutButton />
        <div className="flex items-center justify-between">
          <div className="text-xs text-[#A0A0A0]">Thuram Cell v0.1.0</div>
          <button
            onClick={() => {
              // Dispatch ? key event to show hotkeys help
              const event = new KeyboardEvent('keydown', { key: '?' });
              window.dispatchEvent(event);
            }}
            className="text-[10px] text-[#707070] hover:text-[#A0A0A0] transition-colors"
            aria-label="Ver atalhos de teclado"
            title="Atalhos de teclado (?)"
          >
            ⌨️ Atalhos
          </button>
        </div>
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
      aria-label="Sair do painel"
    >
      <LogOut className="h-4 w-4" aria-hidden="true" />
      Sair
    </button>
  );
}
