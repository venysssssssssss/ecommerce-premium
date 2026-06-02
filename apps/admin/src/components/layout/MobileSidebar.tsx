'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { FastShoppingBrand } from '@fastshopping/ui';

interface MobileNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface MobileSidebarProps {
  items: MobileNavItem[];
}

export function MobileSidebar({ items }: MobileSidebarProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { logout } = useAuth();

  // Close on route change
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Prevent body scroll when open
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
      {/* Hamburger button — only visible on mobile */}
      <button
        onClick={() => setOpen(true)}
        className="mobile-hamburger fixed top-3 left-3 z-[90] p-2 rounded-lg bg-[#1A1A1A] border border-[#2E2E2E] text-[#A0A0A0] hover:text-gold transition-colors md:hidden"
        aria-label="Abrir menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[95]"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-[100] w-72 bg-[#121212] border-r border-[#2E2E2E] flex flex-col transform transition-transform duration-300 ease-out ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
        role="navigation"
        aria-label="Menu mobile"
      >
        {/* Header */}
        <div className="h-0.5 bg-gradient-to-r from-[#A8892E] via-[#C9A84C] to-[#D4B96A]" />
        <div className="h-14 flex items-center justify-between px-4 border-b border-[#2E2E2E]">
          <span className="text-lg font-bold flex items-center gap-1.5">
            <span className="text-gold">{FastShoppingBrand.logoIcon}</span>
            <span className="text-[#F5F5F5]">{FastShoppingBrand.logoText}</span>
          </span>
          <button
            onClick={() => setOpen(false)}
            className="p-1.5 text-[#A0A0A0] hover:text-[#F5F5F5] transition-colors"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav links */}
        <nav className="flex-1 py-3 overflow-y-auto">
          {items.map(({ label, href, icon: Icon }) => {
            const isActive = pathname === href || (href !== '/' && pathname.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-5 py-2.5 text-sm transition-all duration-200 ${
                  isActive
                    ? 'bg-[#C9A84C]/10 text-gold border-r-2 border-gold'
                    : 'text-[#A0A0A0] hover:text-[#F5F5F5] hover:bg-[#242424] border-r-2 border-transparent'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-[#2E2E2E]">
          <button
            onClick={logout}
            className="flex items-center gap-2 text-sm text-[#A0A0A0] hover:text-red-400 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
          <div className="text-xs text-[#707070] mt-2">{FastShoppingBrand.name} v0.1.0</div>
        </div>
      </aside>
    </>
  );
}
