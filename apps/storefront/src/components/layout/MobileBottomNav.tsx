'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Search, ShoppingCart, User } from 'lucide-react';
import { cn } from '@fastshopping/ui';
import { useCartStore } from '@/lib/store';

const ITEMS = [
  { href: '/', label: 'Início', icon: Home, match: (p: string) => p === '/' },
  { href: '/produtos', label: 'Buscar', icon: Search, match: (p: string) => p.startsWith('/produtos') },
  { href: '/carrinho', label: 'Carrinho', icon: ShoppingCart, match: (p: string) => p.startsWith('/carrinho') },
  { href: '/minha-conta', label: 'Conta', icon: User, match: (p: string) => p.startsWith('/minha-conta') },
];

/** Fixed bottom navigation — mobile only. Hidden on lg+. */
export function MobileBottomNav() {
  const pathname = usePathname();
  const itemCount = useCartStore((s) => s.itemCount());

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-paper/95 backdrop-blur-md border-t border-hair"
      style={{ paddingBottom: 'var(--safe-b)' }}
      aria-label="Navegação principal"
    >
      <div className="grid grid-cols-4">
        {ITEMS.map((item) => {
          const active = item.match(pathname);
          const Icon = item.icon;
          const cartLabel =
            item.href === '/carrinho' && itemCount > 0
              ? `${item.label}, ${itemCount} ${itemCount === 1 ? 'item' : 'itens'}`
              : item.label;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-mono tracking-wide transition-colors min-h-[48px] active:text-accent',
                active ? 'text-accent' : 'text-mute'
              )}
              aria-current={active ? 'page' : undefined}
              aria-label={cartLabel}
            >
              <span className="relative">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {item.href === '/carrinho' && itemCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 bg-accent text-accent-ink text-[9px] font-bold rounded-full h-4 min-w-4 px-1 flex items-center justify-center">
                    {itemCount > 9 ? '9+' : itemCount}
                  </span>
                )}
              </span>
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
