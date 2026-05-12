'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Smartphone } from 'lucide-react';
import { cn } from '@thuram/ui';
import type { Product } from '@thuram/types';

interface ProductCardProps {
  product: Pick<Product, 'id' | 'name' | 'slug' | 'min_price' | 'min_promotional_price' | 'total_stock' | 'images' | 'brand' | 'category'>;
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
        'card-premium group block overflow-hidden hover:-translate-y-1 transition-all duration-300',
        className
      )}
    >
      <div className="aspect-square bg-[#121212] flex items-center justify-center p-6 relative overflow-hidden">
        {showImage ? (
          <img
            src={mainImage!.url}
            alt={mainImage!.alt_text || product.name}
            className="object-contain w-full h-full group-hover:scale-105 transition-transform duration-300"
            onError={() => setImgError(true)}
          />
        ) : (
          <Smartphone className="w-16 h-16 text-gold/20" />
        )}
        {product.total_stock <= 0 && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
            <span className="text-sm font-medium text-[#A0A0A0]">Indisponível</span>
          </div>
        )}
      </div>
      <div className="p-4 space-y-2">
        {product.brand && (
          <span className="text-xs text-gold font-medium uppercase tracking-wider">
            {product.brand.name}
          </span>
        )}
        <h3 className="text-sm font-medium text-[#F5F5F5] line-clamp-2 group-hover:text-gold transition-colors">
          {product.name}
        </h3>
        {product.category && (
          <span className="text-xs text-[#A0A0A0]">{product.category.name}</span>
        )}
        <div className="flex items-center gap-2 pt-1">
          {hasPromo ? (
            <>
              <span className="text-lg font-bold text-gold">
                R$ {product.min_promotional_price!.toFixed(2).replace('.', ',')}
              </span>
              <span className="text-sm text-[#A0A0A0] line-through">
                R$ {product.min_price.toFixed(2).replace('.', ',')}
              </span>
            </>
          ) : (
            <span className="text-lg font-bold text-[#F5F5F5]">
              R$ {product.min_price.toFixed(2).replace('.', ',')}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
