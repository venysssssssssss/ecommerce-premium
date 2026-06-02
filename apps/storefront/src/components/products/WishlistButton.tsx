'use client';

import { useState, useEffect } from 'react';
import { Heart } from 'lucide-react';
import { cn } from '@fastshopping/ui';
import { useWishlistStore, type WishlistItem } from '@/lib/wishlist-store';

interface WishlistButtonProps {
  item: WishlistItem;
  /** 'icon' = floating circle (cards); 'full' = labelled button (PDP). */
  variant?: 'icon' | 'full';
  className?: string;
}

/**
 * Toggle a product in the wishlist. Safe inside a parent <Link> — it
 * stops propagation so the click doesn't navigate.
 */
export function WishlistButton({ item, variant = 'icon', className }: WishlistButtonProps) {
  const toggle = useWishlistStore((s) => s.toggle);
  // Avoid SSR/CSR hydration mismatch: resolve persisted state after mount.
  const [active, setActive] = useState(false);
  const has = useWishlistStore((s) => s.has);
  useEffect(() => setActive(has(item.id)), [has, item.id]);

  const handle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggle(item);
    setActive((v) => !v);
  };

  if (variant === 'full') {
    return (
      <button
        type="button"
        onClick={handle}
        aria-pressed={active}
        className={cn(
          'btn-ghost flex items-center justify-center gap-2 w-full',
          active && 'text-accent border-accent',
          className
        )}
      >
        <Heart className={cn('h-4 w-4', active && 'fill-accent')} aria-hidden="true" />
        {active ? 'Salvo nos favoritos' : 'Adicionar aos favoritos'}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handle}
      aria-label={active ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
      aria-pressed={active}
      className={cn(
        'grid place-items-center h-8 w-8 rounded-full bg-paper/90 backdrop-blur border border-hair',
        'text-mute hover:text-accent transition-colors',
        active && 'text-accent',
        className
      )}
    >
      <Heart className={cn('h-4 w-4', active && 'fill-accent')} aria-hidden="true" />
    </button>
  );
}
