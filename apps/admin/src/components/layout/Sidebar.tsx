'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Command, LogOut, ChevronLeft, ChevronRight } from 'lucide-react';
import { UsageBar } from './UsageBar';
import { StoreSwitcher } from './StoreSwitcher';
import { useAuth } from '@/lib/auth';
import { getNavItemsForRole, groupNavItems, type NavItem } from '@/lib/nav';
import { FastShoppingBrand } from '@fastshopping/ui';
import { Logo } from '@/components/brand/Logo';
import { HelpMenu } from './HelpMenu';

const COLLAPSE_KEY = 'fastshopping_admin_sidebar_collapsed';

function SidebarLink({
  item,
  active,
  collapsed,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
}) {
  const { label, href, icon: Icon, shortcut } = item;
  const tour =
    href === '/produtos' ? 'nav-produtos' :
    href === '/pedidos' ? 'nav-pedidos' :
    href === '/configuracoes' ? 'nav-configuracoes' :
    undefined;

  return (
    <Link
      href={href}
      data-tour={tour}
      className={`group relative my-0.5 flex items-center rounded-md text-[14.5px] font-medium transition-all duration-150 ${
        collapsed ? 'justify-center py-2.5' : 'gap-3 px-3 py-2.5'
      } ${
        active
          ? 'bg-white shadow-sm text-ink-950'
          : 'text-ink-500 hover:text-ink-950 hover:bg-ink-50'
      }`}
      aria-current={active ? 'page' : undefined}
    >
      {active && (
        <span
          className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full"
          style={{ background: 'var(--accent)' }}
          aria-hidden="true"
        />
      )}
      <Icon
        className="h-[18px] w-[18px] shrink-0"
        strokeWidth={1.6}
        aria-hidden="true"
        style={active ? { color: 'var(--accent)' } : undefined}
      />
      {!collapsed && <span className="flex-1 truncate">{label}</span>}
      {!collapsed && shortcut && (
        <kbd className="hidden group-hover:inline text-[10px] bg-ink-100 px-1 py-0.5 rounded font-mono text-ink-400 border border-ink-200">
          {shortcut}
        </kbd>
      )}
      {collapsed && <span className="nav-tooltip">{label}</span>}
    </Link>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const sections = groupNavItems(getNavItemsForRole(user?.role));

  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1');
  }, []);

  const toggleCollapsed = () =>
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      return next;
    });

  return (
    <aside
      className={`admin-surface relative hidden lg:flex ${
        collapsed ? 'w-[76px]' : 'w-[248px]'
      } border-r border-[var(--border)] flex-col shrink-0 transition-[width] duration-200 ease-out`}
      role="navigation"
      aria-label="Menu principal"
      data-tour="sidebar"
      data-testid="desktop-sidebar"
    >
      <button
        onClick={toggleCollapsed}
        className="absolute -right-3 top-[70px] z-30 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-soft)] shadow-sm transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
        aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
        aria-expanded={!collapsed}
      >
        {collapsed ? (
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
        ) : (
          <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2} />
        )}
      </button>

      <div className="flex h-16 items-center justify-center border-b border-ink-200">
        {collapsed ? <Logo size="md" markOnly /> : <Logo size="md" />}
      </div>

      <div data-tour="store-switcher">
        <StoreSwitcher collapsed={collapsed} />
      </div>

      <button
        onClick={() => window.dispatchEvent(new CustomEvent('toggle-command-palette'))}
        className={`group relative mt-3 flex items-center rounded-pill bg-ink-50 border border-ink-200 text-xs text-ink-400 hover:text-ink-700 hover:border-ink-300 transition-all ${
          collapsed ? 'mx-auto h-9 w-9 justify-center' : 'mx-4 gap-2 px-3 py-2'
        }`}
        aria-label="Abrir busca rápida (Ctrl+K)"
        data-tour="command-palette"
      >
        <Command className="h-3.5 w-3.5 shrink-0" />
        {!collapsed && <span className="flex-1 text-left">Busca rápida…</span>}
        {!collapsed && (
          <kbd className="bg-white px-1.5 py-0.5 rounded text-[10px] font-mono border border-ink-200 text-ink-500">
            ⌘K
          </kbd>
        )}
        {collapsed && <span className="nav-tooltip">Busca rápida</span>}
      </button>

      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-3" aria-label="Navegação admin">
        {sections.map((section, idx) => (
          <div key={section.key} className={idx > 0 ? 'mt-3' : ''}>
            {collapsed
              ? idx > 0 && <div className="mx-auto mb-2 h-px w-6 bg-ink-200" aria-hidden="true" />
              : <p className="eyebrow px-3 pb-1 pt-1">{section.label}</p>}
            {section.items.map((item) => {
              const active =
                pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
              return (
                <SidebarLink key={item.href} item={item} active={active} collapsed={collapsed} />
              );
            })}
          </div>
        ))}
      </nav>

      <UsageBar collapsed={collapsed} />

      <div
        className={`border-t border-ink-200 ${
          collapsed ? 'flex flex-col items-center gap-3 py-4' : 'p-4 space-y-2'
        }`}
      >
        {collapsed ? (
          <>
            <button
              onClick={logout}
              className="group relative flex h-9 w-9 items-center justify-center rounded-md text-ink-500 transition-colors hover:bg-ink-50 hover:text-[#C0392B]"
              aria-label="Sair do painel"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
              <span className="nav-tooltip">Sair</span>
            </button>
            <HelpMenu />
          </>
        ) : (
          <>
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
          </>
        )}
      </div>
    </aside>
  );
}
