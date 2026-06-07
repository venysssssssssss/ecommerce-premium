'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { FastShoppingBrand } from '@fastshopping/ui';
import { Logo } from '@/components/brand/Logo';

interface MobileNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}

interface MobileSidebarProps {
  items: MobileNavItem[];
}

export function MobileSidebar({ items }: MobileSidebarProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { logout } = useAuth();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="mobile-hamburger fixed top-3 left-3 z-[90] rounded-md border border-ink-200 bg-white p-2 text-ink-600 shadow-sm transition-colors hover:text-ink-950 md:hidden"
        aria-label="Abrir menu"
      >
        <Menu className="h-5 w-5" strokeWidth={1.6} />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[95] bg-ink-950/28 backdrop-blur-sm"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-[100] flex w-72 transform flex-col border-r border-ink-200 bg-white shadow-lg transition-transform duration-300 ease-out ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
        role="navigation"
        aria-label="Menu mobile"
      >
        <div className="h-1 bg-accent" />
        <div className="flex h-16 items-center justify-between border-b border-ink-200 px-4">
          <Logo size="md" />
          <button
            onClick={() => setOpen(false)}
            className="rounded-md p-1.5 text-ink-500 transition-colors hover:bg-ink-50 hover:text-ink-950"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" strokeWidth={1.6} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3">
          {items.map(({ label, href, icon: Icon }) => {
            const isActive = pathname === href || (href !== '/' && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={`my-0.5 flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-[14.5px] font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-white text-ink-950 shadow-sm'
                    : 'text-ink-500 hover:bg-ink-50 hover:text-ink-950'
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon
                  className="h-[18px] w-[18px]"
                  style={isActive ? { color: 'var(--accent)' } : undefined}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-ink-200 p-4">
          <button
            onClick={logout}
            className="flex min-h-11 items-center gap-2 text-sm text-ink-500 transition-colors hover:text-[var(--danger)]"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.6} />
            Sair
          </button>
          <div className="mt-2 text-xs text-ink-400">{FastShoppingBrand.name} v1.0.0</div>
        </div>
      </aside>
    </>
  );
}
