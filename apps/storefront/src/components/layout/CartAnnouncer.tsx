'use client';

import { useCartStore } from '@/lib/store';

/**
 * sr-only live region announcing cart count changes to assistive tech.
 * Mounted exactly once (Header) — duplicating it would double-announce.
 */
export function CartAnnouncer() {
  const itemCount = useCartStore((s) => s.itemCount());

  return (
    <span className="sr-only" aria-live="polite">
      {itemCount > 0
        ? `${itemCount} ${itemCount === 1 ? 'item' : 'itens'} no carrinho`
        : // Empty carts stay silent: the cart page already renders a visible
          // "Carrinho vazio" heading, and duplicating it here breaks strict-mode
          // locators + announces noise on every page load.
          null}
    </span>
  );
}
