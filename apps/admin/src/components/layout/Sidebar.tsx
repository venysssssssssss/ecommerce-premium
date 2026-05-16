'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  ShoppingBag,
  Tag,
  Warehouse,
  Users,
  Settings,
  LogOut,
  FileText,
} from 'lucide-react';
import { TenantBadge } from './TenantBadge';
import { UsageBar } from './UsageBar';
import { useAuth } from '@/lib/auth';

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

const navItems = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard, live: true },
  { label: 'Produtos', href: '/produtos', icon: Package },
  { label: 'Categorias', href: '/categorias', icon: FolderTree },
  { label: 'Marcas', href: '/marcas', icon: Tag },
  { label: 'Pedidos', href: '/pedidos', icon: ShoppingBag, live: true },
  { label: 'Promocoes', href: '/promocoes', icon: Tag },
  { label: 'Estoque', href: '/estoque', icon: Warehouse, live: true },
  { label: 'Clientes', href: '/clientes', icon: Users },
  { label: 'Configuracoes', href: '/configuracoes', icon: Settings },
  { label: 'Auditoria', href: '/auditoria', icon: FileText },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-[#121212] border-r border-[#2E2E2E] flex flex-col shrink-0">
      {/* Gold gradient accent line */}
      <div className="h-0.5 bg-gradient-to-r from-[#A8892E] via-[#C9A84C] to-[#D4B96A]" />
      {/* Logo + Plan Badge */}
      <div className="h-16 flex items-center justify-between px-6 border-b border-[#2E2E2E]">
        <span className="text-lg font-bold">
          <span className="text-gold">THURAM</span>
          <span className="text-[#F5F5F5]"> Admin</span>
        </span>
        <TenantBadge />
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 overflow-y-auto">
        {navItems.map(({ label, href, icon: Icon, live }) => {
          const isActive = pathname === href ||
            (href !== '/' && pathname.startsWith(href));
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
              {live && isActive && (
                <span className="status-dot status-active" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Usage Limits */}
      <UsageBar />

      {/* Footer */}
      <div className="p-4 border-t border-[#2E2E2E] space-y-3">
        <LogoutButton />
        <div className="text-xs text-[#A0A0A0]">
          Thuram Cell v0.1.0
        </div>
      </div>
    </aside>
  );
}
