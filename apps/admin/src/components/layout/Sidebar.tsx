'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Command, LogOut } from 'lucide-react';
import { TenantBadge } from './TenantBadge';
import { UsageBar } from './UsageBar';
import { NotificationBell } from './NotificationBell';
import { StoreSwitcher } from './StoreSwitcher';
import { useAuth } from '@/lib/auth';
import { getNavItemsForRole } from '@/lib/nav';
import { FastShoppingBrand } from '@fastshopping/ui';

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const visibleItems = getNavItemsForRole(user?.role);

  return (
    <aside
      className="hidden md:flex w-64 bg-[#121212] border-r border-[#2E2E2E] flex-col shrink-0"
      role="navigation"
      aria-label="Menu principal"
    >
      <div className="h-0.5 bg-gradient-to-r from-[#A8892E] via-[#C9A84C] to-[#D4B96A]" />
      <div className="h-16 flex items-center justify-between px-6 border-b border-[#2E2E2E]">
        <span className="text-lg font-bold flex items-center gap-1.5">
          <span className="text-gold">{FastShoppingBrand.logoIcon}</span>
          <span className="text-[#F5F5F5]">{FastShoppingBrand.logoText}</span>
        </span>
        <div className="flex items-center gap-2">
          <NotificationBell />
          <TenantBadge />
        </div>
      </div>

      <StoreSwitcher />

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
        <button
          onClick={logout}
          className="flex items-center gap-2 text-sm text-[#A0A0A0] hover:text-red-400 transition-colors"
          aria-label="Sair do painel"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sair
        </button>
        <div className="flex items-center justify-between">
          <div className="text-xs text-[#A0A0A0]">{FastShoppingBrand.name} v1.0.0</div>
          <button
            onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: '?' }))}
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
