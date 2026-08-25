'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Heart, Trash2, ArrowRight } from 'lucide-react';
import { useWishlistStore } from '@/lib/wishlist-store';
import { Button } from '@/components/ui/button';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { formatPrice } from '@/lib/format';
import { EmptyState } from '@fastshopping/ui';

export default function WishlistPage() {
  const items = useWishlistStore((s) => s.items);
  const remove = useWishlistStore((s) => s.remove);
  const clear = useWishlistStore((s) => s.clear);

  if (items.length === 0) {
    return (
      <div className="wrap py-20">
        <EmptyState
          icon={<Heart className="h-16 w-16 text-mute" />}
          title="Sua lista de favoritos está vazia"
          description="Toque no coração dos produtos que você quer guardar para depois."
          action={
            <Link href="/produtos">
              <Button>
                Explorar produtos
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="wrap py-8">
      <div className="flex items-end justify-between mb-6">
        <SectionHeader eyebrow="Sua seleção" title="Favoritos" className="mb-0" />
        <button onClick={clear} className="btn-link !text-xs">Limpar lista</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => (
          <div key={item.id} className="card-editorial group flex gap-4 overflow-hidden p-3">
            <Link
              href={`/produtos/${item.slug}`}
              className="h-24 w-24 shrink-0 bg-paper-2 rounded-theme overflow-hidden flex items-center justify-center"
            >
              {item.image_url ? (
                <Image
                  sizes="96px"
                  src={item.image_url}
                  alt={item.name}
                  width={96}
                  height={96}
                  className="w-full h-full object-contain p-2"
                />
              ) : (
                <Heart className="h-8 w-8 text-mute/30" />
              )}
            </Link>
            <div className="flex-1 min-w-0 flex flex-col justify-center">
              <Link href={`/produtos/${item.slug}`} className="text-sm font-medium text-ink line-clamp-2 hover:text-accent transition-colors">
                {item.name}
              </Link>
              <span className="font-mono text-lg font-semibold text-accent mt-1">
                {formatPrice(item.price)}
              </span>
            </div>
            <button
              onClick={() => remove(item.id)}
              className="self-start p-2 text-mute hover:text-alert transition-colors"
              aria-label={`Remover ${item.name} dos favoritos`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
