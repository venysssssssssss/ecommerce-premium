'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { FastShoppingBrand } from '@fastshopping/ui';
import { Logo } from '@/components/brand/Logo';
import { groupNavItems, type NavItem } from '@/lib/nav';

interface MobileSidebarProps {
  items: NavItem[];
}

export function MobileSidebar({ items }: MobileSidebarProps) {
  const [open, setOpen] = useState(false);
  const [dragY, setDragY] = useState(0);
  const pathname = usePathname();
  const { logout } = useAuth();
  
  const sheetRef = useRef<HTMLElement>(null);
  const startY = useRef(0);
  const currentY = useRef(0);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
      setDragY(0);
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  const handleTouchStart = (e: React.TouchEvent) => {
    startY.current = e.touches[0].clientY;
    currentY.current = startY.current;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    currentY.current = e.touches[0].clientY;
    const delta = currentY.current - startY.current;
    if (delta > 0) {
      setDragY(delta);
    }
  };

  const handleTouchEnd = () => {
    const delta = currentY.current - startY.current;
    if (delta > 100) {
      setOpen(false);
    } else {
      setDragY(0);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="mobile-hamburger admin-surface fixed top-3 left-3 z-[90] rounded-md border border-[var(--border)] p-2 text-[var(--text-soft)] shadow-sm transition-colors hover:text-[var(--text)] lg:hidden"
        aria-label="Abrir menu"
      >
        <Menu className="h-5 w-5" strokeWidth={1.6} />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[95] bg-ink-950/28 backdrop-blur-sm transition-opacity duration-300 lg:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
          style={{ opacity: 1 - Math.min(dragY / 300, 1) }}
        />
      )}

      <aside
        ref={sheetRef}
        className={`admin-surface fixed inset-x-0 bottom-0 z-[100] flex max-h-[85vh] flex-col rounded-t-[28px] shadow-2xl transition-transform duration-300 ease-out lg:hidden ${
          open ? 'translate-y-0' : 'translate-y-full'
        }`}
        style={{ transform: open && dragY > 0 ? `translateY(${dragY}px)` : undefined }}
        role="dialog"
        aria-label="Menu mobile"
      >
        <div 
          className="flex w-full items-center justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div className="h-1.5 w-12 rounded-full bg-ink-200" />
        </div>
        
        <div className="flex h-12 items-center justify-between border-b border-ink-100 px-6 pb-2">
          <Logo size="md" />
          <button
            onClick={() => setOpen(false)}
            className="rounded-full p-1.5 text-ink-400 bg-ink-50 transition-colors hover:bg-ink-100 hover:text-ink-950"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" strokeWidth={1.6} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 py-4">
          {groupNavItems(items).map((section, idx) => (
            <div key={section.key} className={idx > 0 ? 'mt-4' : ''}>
              <p className="eyebrow px-2 pb-1">{section.label}</p>
              {section.items.map(({ label, href, icon: Icon }) => {
                const isActive = pathname === href || (href !== '/' && pathname.startsWith(href));
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`group relative my-1 flex min-h-[48px] items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-medium transition-all duration-150 ${
                      isActive
                        ? 'bg-ink-50 text-ink-950'
                        : 'text-ink-500 hover:bg-ink-50 hover:text-ink-950'
                    }`}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    {isActive && (
                      <span
                        className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-full"
                        style={{ background: 'var(--accent)' }}
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      className="h-[20px] w-[20px] shrink-0"
                      style={isActive ? { color: 'var(--accent)' } : undefined}
                    />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div
          className="border-t border-ink-100 p-6 pt-4"
          style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))' }}
        >
          <button
            onClick={logout}
            className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-danger-tint text-[15px] font-medium text-danger transition-colors hover:bg-danger/20"
          >
            <LogOut className="h-[18px] w-[18px]" strokeWidth={1.6} />
            Sair
          </button>
          <div className="mt-4 text-center text-xs font-medium text-ink-400">{FastShoppingBrand.name} v1.0.0</div>
        </div>
      </aside>
    </>
  );
}
