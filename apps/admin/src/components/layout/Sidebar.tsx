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
  ChevronLeft,
} from 'lucide-react';

const navItems = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Produtos', href: '/produtos', icon: Package },
  { label: 'Categorias', href: '/categorias', icon: FolderTree },
  { label: 'Pedidos', href: '/pedidos', icon: ShoppingBag },
  { label: 'Promoções', href: '/promocoes', icon: Tag },
  { label: 'Estoque', href: '/estoque', icon: Warehouse },
  { label: 'Clientes', href: '/clientes', icon: Users },
  { label: 'Configurações', href: '/configuracoes', icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-surface-dark border-r border-border flex flex-col shrink-0">
      {/* Logo */}
      <div className="h-16 flex items-center px-6 border-b border-border">
        <span className="text-lg font-bold">
          <span className="text-gold">THURAM</span>
          <span className="text-premium-text"> Admin</span>
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4">
        {navItems.map(({ label, href, icon: Icon }) => {
          const isActive = pathname === href ||
            (href !== '/' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-6 py-3 text-sm transition-colors ${
                isActive
                  ? 'bg-gold/10 text-gold border-r-2 border-gold'
                  : 'text-premium-muted hover:text-premium-text hover:bg-surface'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-border">
        <div className="text-xs text-premium-muted">
          Thuram Cell v0.1.0
        </div>
      </div>
    </aside>
  );
}
