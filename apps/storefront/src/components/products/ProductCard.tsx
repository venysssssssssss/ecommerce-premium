'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Package } from 'lucide-react';
import { cn } from '@thuram/ui';
import { formatPrice } from '@/lib/format';
import { Chip } from '@/components/ui/Chip';
import type { Product } from '@thuram/types';

interface ProductCardProps {
  product: Pick<Product, 'id' | 'name' | 'slug' | 'min_price' | 'min_promotional_price' | 'total_stock' | 'images' | 'brand' | 'category' | 'variants'>;
  className?: string;
}

export function ProductCard({ product, className }: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const mainImage = product.images?.[0];
  const showImage = mainImage?.url && !imgError;
  const hasPromo = product.min_promotional_price != null && product.min_promotional_price < product.min_price;

  return (
    <Link
      href={`/produtos/${product.slug}`}
      className={cn(
        'card-editorial group block overflow-hidden',
        'hover:-translate-y-0.5 transition-all duration-300',
        className
      )}
    >
      {/* ── Image — 4:5 ratio ── */}
      <div className="aspect-[4/5] bg-paper-2 flex items-center justify-center relative overflow-hidden">
        {showImage ? (
          <img
            src={mainImage!.url}
            alt={mainImage!.alt_text || product.name}
            className="object-contain w-full h-full p-4 group-hover:scale-[1.03] transition-transform duration-500"
            onError={() => setImgError(true)}
          />
        ) : (
          <Package className="w-12 h-12 text-mute/30" />
        )}

        {/* SKU lot number — top right */}
        {product.variants?.[0]?.sku && (
          <span className="absolute top-3 right-3 font-mono text-[10px] tracking-wider text-mute/60">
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
        {hasPromo && product.total_stock > 0 && (
          <div className="absolute top-3 left-3">
            <Chip variant="accent">Promo</Chip>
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
      </div>
    </Link>
  );
}
