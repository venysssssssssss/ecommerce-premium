'use client';

import Link from 'next/link';
import { Search, ShoppingCart, Phone } from 'lucide-react';
import { useCartStore } from '@/lib/store';
import { Button } from '@/components/ui/button';

export function Header() {
  const itemCount = useCartStore((s) => s.itemCount());
  const cartId = useCartStore((s) => s.cartId);

  return (
    <header className="sticky top-0 z-50 bg-surface-dark/95 backdrop-blur-lg border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="text-xl font-bold tracking-tight">
              <span className="text-gold">THURAM</span>
              <span className="text-premium-text">CELL</span>
            </span>
          </Link>

          {/* Search Bar — visible on md+ */}
          <div className="hidden md:flex flex-1 max-w-xl mx-4">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
              <input
                type="search"
                placeholder="Buscar celulares, capinhas, acessórios..."
                className="input-premium pl-10 w-full text-sm"
              />
            </div>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {/* WhatsApp CTA */}
            <a
              href="https://wa.me/5511999999999"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:flex"
            >
              <Button variant="whatsapp" size="sm">
                <Phone className="h-4 w-4" />
                <span className="hidden lg:inline">WhatsApp</span>
              </Button>
            </a>

            {/* Cart */}
            <Link
              href={cartId ? `/carrinho?id=${cartId}` : '/carrinho'}
              className="relative p-2 text-premium-muted hover:text-gold transition-colors"
            >
              <ShoppingCart className="h-6 w-6" />
              {itemCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-gold text-surface-black text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
                  {itemCount > 9 ? '9+' : itemCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Mobile Search */}
        <div className="md:hidden pb-3">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" />
            <input
              type="search"
              placeholder="Buscar produtos..."
              className="input-premium pl-10 w-full text-sm"
            />
          </div>
        </div>
      </div>
    </header>
  );
}
