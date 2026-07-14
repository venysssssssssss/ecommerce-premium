'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Command, Lock, LogOut } from 'lucide-react';
import { UsageBar } from './UsageBar';
import { StoreSwitcher } from './StoreSwitcher';
import { useAuth } from '@/lib/auth';
import { getNavItemsForRole } from '@/lib/nav';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { FastShoppingBrand } from '@fastshopping/ui';
import { Logo } from '@/components/brand/Logo';
import { HelpMenu } from './HelpMenu';

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { canUse, openPlanBlock } = usePlanAccess();
  const visibleItems = getNavItemsForRole(user?.role);

  return (
    <aside
      className="admin-surface hidden lg:flex w-[248px] border-r border-[var(--border)] flex-col shrink-0"
      role="navigation"
      aria-label="Menu principal"
      data-tour="sidebar"
      data-testid="desktop-sidebar"
    >
      <div className="flex h-16 items-center justify-center border-b border-ink-200">
        <Link href="/" aria-label="Ir para Dashboard">
          <Logo size="md" />
        </Link>
      </div>

      <div data-tour="store-switcher">
        <StoreSwitcher />
      </div>

      <button
        onClick={() => window.dispatchEvent(new CustomEvent('toggle-command-palette'))}
        className="mx-4 mt-3 flex items-center gap-2 px-3 py-2 rounded-pill bg-ink-50 border border-ink-200 text-xs text-ink-400 hover:text-ink-700 hover:border-ink-300 transition-all"
        aria-label="Abrir busca rápida (Ctrl+K)"
        data-tour="command-palette"
      >
        <Command className="h-3.5 w-3.5" />
        <span className="flex-1 text-left">Busca rápida…</span>
        <kbd className="bg-white px-1.5 py-0.5 rounded text-[10px] font-mono border border-ink-200 text-ink-500">
          ⌘K
        </kbd>
      </button>

      <nav className="flex-1 px-3 py-3 overflow-y-auto" aria-label="Navegação admin">
        {visibleItems.map(({ label, href, icon: Icon, shortcut, planFeature, planReason }) => {
          const isActive = pathname === href || (href !== '/' && pathname.startsWith(href));
          const locked = !canUse(planFeature);
          const className = `flex items-center gap-3 px-3 py-2.5 my-0.5 rounded-md text-[14.5px] font-medium transition-all duration-150 group ${
            isActive
              ? 'bg-white shadow-sm text-ink-950'
              : locked
                ? 'text-ink-300 cursor-not-allowed'
                : 'text-ink-500 hover:text-ink-950 hover:bg-ink-50'
          }`;
          if (locked) {
            return (
              <button
                key={href}
                type="button"
                onClick={() => openPlanBlock({ feature: planFeature, label, reason: planReason })}
                className={`${className} w-full text-left`}
                aria-disabled="true"
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} aria-hidden="true" />
                <span className="flex-1">{label}</span>
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            );
          }
          return (
            <Link
              key={href}
              href={href}
              data-tour={
                href === '/produtos' ? 'nav-produtos' :
                href === '/pedidos' ? 'nav-pedidos' :
                href === '/configuracoes' ? 'nav-configuracoes' :
                undefined
              }
              className={className}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon
                className="h-[18px] w-[18px]"
                strokeWidth={1.6}
                aria-hidden="true"
                style={isActive ? { color: 'var(--accent)' } : undefined}
              />
              <span className="flex-1">{label}</span>
              {shortcut && (
                <kbd className="hidden group-hover:inline text-[10px] bg-ink-100 px-1 py-0.5 rounded font-mono text-ink-400 border border-ink-200">
                  {shortcut}
                </kbd>
              )}
            </Link>
          );
        })}
      </nav>

      <UsageBar />

      <div className="p-4 border-t border-ink-200 space-y-2">
        <button
          onClick={logout}
          className="flex items-center gap-2 text-sm text-ink-500 hover:text-[#C0392B] transition-colors"
          aria-label="Sair do painel"
        >
          <LogOut className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
          Sair
        </button>
        <div className="flex items-center justify-between">
          <div className="text-xs text-ink-400">{FastShoppingBrand.name} v1.0.0</div>
          <HelpMenu />
        </div>
      </div>
    </aside>
  );
}
