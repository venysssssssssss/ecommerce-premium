'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Package } from 'lucide-react';
import { cn } from '@fastshopping/ui';
import { formatPrice } from '@/lib/format';
import { Chip } from '@/components/ui/Chip';
import { WishlistButton } from '@/components/products/WishlistButton';
import type { Product } from '@fastshopping/types';

interface ProductCardProps {
  product: Pick<Product, 'id' | 'name' | 'slug' | 'min_price' | 'min_promotional_price' | 'flash_pix' | 'total_stock' | 'images' | 'brand' | 'category' | 'variants'>;
  className?: string;
  /** 'grid' (default) renders a vertical card; 'list' a horizontal row. */
  layout?: 'grid' | 'list';
  /** Eager-load + fetchPriority for above-the-fold cards (first row). LCP. */
  priority?: boolean;
}

export function ProductCard({ product, className, layout = 'grid', priority = false }: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const mainImage = product.images?.[0];
  const showImage = mainImage?.url && !imgError;
  const hasPromo = product.min_promotional_price != null && product.min_promotional_price < product.min_price;
  const flashPix = product.flash_pix;

  if (layout === 'list') {
    return (
      <div
        className={cn(
          'card-editorial group relative flex gap-4 overflow-hidden p-3',
          'hover:-translate-y-0.5 transition-[transform,box-shadow] duration-300',
          className
        )}
      >
      <Link href={`/produtos/${product.slug}`} className="flex flex-1 min-w-0 gap-4">
        <div className="relative h-28 w-28 shrink-0 bg-paper-2 rounded-theme flex items-center justify-center overflow-hidden">
          {showImage ? (
            <Image
              src={mainImage!.url}
              alt={mainImage!.alt_text || product.name}
              fill
              sizes="112px"
              priority={priority}
              className="object-contain p-2 group-hover:scale-[1.03] transition-transform duration-500"
              onError={() => setImgError(true)}
            />
          ) : (
            <Package className="w-8 h-8 text-mute/30" />
          )}
          {(flashPix || hasPromo) && product.total_stock > 0 && (
            <div className="absolute top-1.5 left-1.5">
              <Chip variant="accent">{flashPix ? `Pix -${flashPix.discount_percent}%` : 'Promo'}</Chip>
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0 py-1 flex flex-col justify-center gap-1">
          {product.brand && <span className="micro text-accent">{product.brand.name}</span>}
          <h3 className="text-sm font-body font-medium text-ink line-clamp-2 group-hover:text-accent transition-colors">
            {product.name}
          </h3>
          {product.category && <span className="text-xs text-mute">{product.category.name}</span>}
          <div className="flex items-baseline gap-2 pt-1">
            {hasPromo ? (
              <>
                <span className="font-mono text-lg font-semibold text-accent">
                  {formatPrice(product.min_promotional_price!)}
                </span>
                <span className="font-mono text-xs text-mute line-through">
                  {formatPrice(product.min_price)}
                </span>
              </>
            ) : (
              <span className="font-mono text-lg font-semibold text-ink">
                {formatPrice(product.min_price)}
              </span>
            )}
            {product.total_stock <= 0 && <Chip variant="default">Indisponível</Chip>}
          </div>
          {flashPix && product.total_stock > 0 && (
            <p className="text-xs text-accent font-mono">No Pix: {formatPrice(flashPix.discounted_price)}</p>
          )}
        </div>
      </Link>
        {/* Wishlist toggle — sibling of Link, top-right card corner */}
        <div className="absolute top-3 right-3 z-10">
          <WishlistButton
            item={{
              id: product.id,
              slug: product.slug,
              name: product.name,
              price: product.min_promotional_price ?? product.min_price,
              image_url: mainImage?.url,
            }}
            className="h-7 w-7 p-2.5 -m-2.5 box-content"
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'card-editorial group relative overflow-hidden',
        'hover:-translate-y-0.5 transition-[transform,box-shadow] duration-300',
        className
      )}
    >
      <Link href={`/produtos/${product.slug}`} className="block">
      {/* ── Image — 4:5 ratio ── */}
      <div className="aspect-[4/5] bg-paper-2 flex items-center justify-center relative overflow-hidden">
        {showImage ? (
          <Image
            src={mainImage!.url}
            alt={mainImage!.alt_text || product.name}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 100vw"
            priority={priority}
            className="object-contain p-4 group-hover:scale-[1.03] transition-transform duration-500"
            onError={() => setImgError(true)}
          />
        ) : (
          <Package className="w-12 h-12 text-mute/30" />
        )}

        {/* SKU lot number — bottom right */}
        {product.variants?.[0]?.sku && (
          <span className="absolute bottom-3 right-3 font-mono text-[10px] tracking-wider text-mute/60">
            {product.variants[0].sku}
          </span>
        )}

        {/* Out of stock overlay */}
        {product.total_stock <= 0 && (
          <div className="absolute inset-0 bg-paper/80 flex items-center justify-center">
            <Chip variant="default">Indisponível</Chip>
          </div>
        )}

        {/* Promo badge */}
        {(flashPix || hasPromo) && product.total_stock > 0 && (
          <div className="absolute top-3 left-3">
            <Chip variant="accent">{flashPix ? `Pix -${flashPix.discount_percent}%` : 'Promo'}</Chip>
          </div>
        )}
      </div>

      {/* ── Info ── */}
      <div className="p-4 space-y-2">
        {product.brand && (
          <span className="micro text-accent">
            {product.brand.name}
          </span>
        )}
        <h3 className="text-sm font-body font-medium text-ink line-clamp-2 group-hover:text-accent transition-colors duration-200">
          {product.name}
        </h3>
        {product.category && (
          <span className="text-xs text-mute">{product.category.name}</span>
        )}
        <div className="flex items-baseline gap-2 pt-1">
          {hasPromo ? (
            <>
              <span className="font-mono text-lg font-semibold text-accent">
                {formatPrice(product.min_promotional_price!)}
              </span>
              <span className="font-mono text-xs text-mute line-through">
                {formatPrice(product.min_price)}
              </span>
            </>
          ) : (
            <span className="font-mono text-lg font-semibold text-ink">
              {formatPrice(product.min_price)}
            </span>
          )}
        </div>
        {flashPix && product.total_stock > 0 && (
          <p className="text-xs text-accent font-mono">No Pix: {formatPrice(flashPix.discounted_price)}</p>
        )}
      </div>
      </Link>

      {/* Wishlist toggle — sibling of Link, top-right card corner */}
      <div className="absolute top-3 right-3 z-10 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity">
        <WishlistButton
          item={{
            id: product.id,
            slug: product.slug,
            name: product.name,
            price: product.min_promotional_price ?? product.min_price,
            image_url: mainImage?.url,
          }}
        />
      </div>
    </div>
  );
}
