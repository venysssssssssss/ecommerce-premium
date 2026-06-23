'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, ShoppingCart, Phone } from 'lucide-react';
import { useCartStore } from '@/lib/store';
import { Button } from '@/components/ui/button';

export function Header() {
  const router = useRouter();
  const itemCount = useCartStore((s) => s.itemCount());
  const cartId = useCartStore((s) => s.cartId);
  const [searchValue, setSearchValue] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchValue.trim();
    if (trimmed) {
      router.push(`/produtos?q=${encodeURIComponent(trimmed)}`);
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-surface-dark/95 backdrop-blur-lg border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="text-xl font-bold tracking-tight">
              <span className="text-gold">FAST SHOPPING</span>
              <span className="text-premium-text">CELL</span>
            </span>
          </Link>

          {/* Search Bar — visible on md+ */}
          <form
            onSubmit={handleSearch}
            className="hidden md:flex flex-1 max-w-xl mx-4"
            role="search"
          >
            <div className="relative w-full">
              <label htmlFor="header-search" className="sr-only">
                Buscar produtos
              </label>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" aria-hidden="true" />
              <input
                id="header-search"
                type="search"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="Buscar celulares, capinhas, acessórios..."
                className="input-premium pl-10 w-full text-sm"
              />
            </div>
          </form>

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
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span className="hidden lg:inline">WhatsApp</span>
              </Button>
            </a>

            {/* Cart */}
            <Link
              href="/carrinho"
              className="relative p-2 text-premium-muted hover:text-gold transition-colors"
              aria-label={`Carrinho${itemCount > 0 ? `, ${itemCount} ${itemCount === 1 ? 'item' : 'itens'}` : ' vazio'}`}
            >
              <ShoppingCart className="h-6 w-6" aria-hidden="true" />
              {itemCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-gold text-surface-black text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
                  {itemCount > 9 ? '9+' : itemCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Mobile Search */}
        <form
          onSubmit={handleSearch}
          className="md:hidden pb-3"
          role="search"
        >
          <div className="relative w-full">
            <label htmlFor="header-search-mobile" className="sr-only">
              Buscar produtos
            </label>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-premium-muted" aria-hidden="true" />
            <input
              id="header-search-mobile"
              type="search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Buscar produtos..."
              className="input-premium pl-10 w-full text-sm"
            />
          </div>
        </form>
      </div>
    </header>
  );
}
