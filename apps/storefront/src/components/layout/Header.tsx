'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, ShoppingCart, User, Menu, X } from 'lucide-react';
import { useCartStore } from '@/lib/store';
import { useStoreConfig } from '@/components/layout/Providers';

export function Header() {
  const router = useRouter();
  const config = useStoreConfig();
  const itemCount = useCartStore((s) => s.itemCount());
  const [searchValue, setSearchValue] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchValue.trim();
    if (trimmed) {
      router.push(`/produtos?q=${encodeURIComponent(trimmed)}`);
      setMobileMenuOpen(false);
    }
  };

  const whatsapp = config.merch.whatsapp;

  return (
    <header className="sticky top-0 z-50">
      {/* ── Top Strip ── */}
      <div className="bg-ink text-paper">
        <div className="wrap flex justify-between items-center py-2 text-[10px] font-mono tracking-[0.18em] uppercase">
          <span className="hidden md:block opacity-80">
            {whatsapp.enabled ? `WhatsApp ${whatsapp.number}` : config.store.name}
          </span>
          <span className="text-accent text-center flex-1 md:flex-none">
            Frete grátis acima de R$ 299
          </span>
          <span className="hidden md:block opacity-60">
            {config.store.currency} · {config.store.timezone.split('/')[1]}
          </span>
        </div>
      </div>

      {/* ── Main Header ── */}
      <div className="bg-paper/95 backdrop-blur-md border-b border-hair">
        <div className="wrap">
          <div className="grid grid-cols-[auto_1fr_auto] md:grid-cols-[1fr_2fr_1fr] items-center gap-4 md:gap-7 h-16 md:h-[72px]">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-1 shrink-0">
              <span className="display text-xl md:text-2xl text-ink tracking-tight">
                {config.theme.wordmark}
              </span>
            </Link>

            {/* Search — desktop */}
            <form
              onSubmit={handleSearch}
              className="hidden md:flex"
              role="search"
            >
              <div className="relative w-full">
                <label htmlFor="header-search" className="sr-only">
                  Buscar produtos
                </label>
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-mute" aria-hidden="true" />
                <input
                  id="header-search"
                  type="search"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  placeholder="Buscar produtos..."
                  className="input-editorial pl-10 w-full text-sm"
                />
              </div>
            </form>

            {/* Right Actions */}
            <div className="flex items-center justify-end gap-3 md:gap-5">
              <Link
                href="/minha-conta"
                className="hidden md:flex items-center gap-1 text-mute hover:text-ink transition-colors micro"
              >
                <User className="h-4 w-4" />
                <span>Conta</span>
              </Link>

              {/* Cart */}
              <Link
                href="/carrinho"
                className="relative p-1 text-ink hover:text-accent transition-colors"
                aria-label={`Carrinho${itemCount > 0 ? `, ${itemCount} ${itemCount === 1 ? 'item' : 'itens'}` : ' vazio'}`}
              >
                <ShoppingCart className="h-5 w-5" aria-hidden="true" />
                {itemCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-accent text-accent-ink text-[10px] font-mono font-bold rounded-full h-[18px] w-[18px] flex items-center justify-center">
                    {itemCount > 9 ? '9+' : itemCount}
                  </span>
                )}
              </Link>

              {/* Mobile menu toggle */}
              <button
                className="md:hidden p-1 text-ink"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Nav Bar ── */}
      <nav className="hidden md:block border-b border-hair bg-paper">
        <div className="wrap flex justify-between items-center py-2.5">
          <div className="flex gap-6 micro">
            {config.merch.featured_categories.map((cat) => (
              <Link
                key={cat}
                href={`/produtos?category=${cat}`}
                className="text-ink-2 hover:text-accent transition-colors"
              >
                {cat.replace(/-/g, ' ')}
              </Link>
            ))}
          </div>
          <div className="micro text-mute">
            {config.merch.urgency_rule === 'stock' && 'Estoque limitado'}
            {config.merch.urgency_rule === 'pickup' && 'Retire hoje'}
            {config.merch.urgency_rule === 'edition' && 'Edição limitada'}
          </div>
        </div>
      </nav>

      {/* ── Mobile Menu ── */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-paper border-b border-hair-strong animate-in slide-in-from-top-2 duration-200">
          <div className="wrap py-4 space-y-4">
            {/* Mobile search */}
            <form onSubmit={handleSearch} role="search">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-mute" />
                <input
                  type="search"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  placeholder="Buscar produtos..."
                  className="input-editorial pl-10 w-full text-sm"
                />
              </div>
            </form>
            {/* Mobile nav links */}
            <div className="flex flex-col gap-2">
              {config.merch.featured_categories.map((cat) => (
                <Link
                  key={cat}
                  href={`/produtos?category=${cat}`}
                  className="micro text-ink-2 hover:text-accent py-2 border-b border-hair"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {cat.replace(/-/g, ' ')}
                </Link>
              ))}
              <Link
                href="/minha-conta"
                className="micro text-ink-2 hover:text-accent py-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                Minha Conta
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
