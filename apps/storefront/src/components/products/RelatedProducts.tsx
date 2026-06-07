'use client';

import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api';
import { ProductCard } from '@/components/products/ProductCard';
import { SectionHeader } from '@/components/ui/SectionHeader';
import type { ListResponse, Product } from '@fastshopping/types';

interface RelatedProductsProps {
  /** Category slug to pull related items from. */
  categorySlug?: string;
  /** Product id to exclude (the one being viewed). */
  excludeId: string;
}

/**
 * Horizontal carousel of products from the same category.
 * Falls back silently (renders nothing) when there are no siblings.
 */
export function RelatedProducts({ categorySlug, excludeId }: RelatedProductsProps) {
  const scroller = useRef<HTMLDivElement>(null);

  const { data } = useQuery<ListResponse<Product>>({
    queryKey: ['related', categorySlug, excludeId],
    queryFn: () =>
      api.get('/public/products', {
        per_page: 10,
        category: categorySlug || undefined,
        status: 'published',
      }),
    enabled: !!categorySlug,
    staleTime: 5 * 60 * 1000,
  });

  const related = (data?.data || []).filter((p) => p.id !== excludeId).slice(0, 8);
  if (related.length === 0) return null;

  const scroll = (dir: number) => {
    scroller.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <section className="mt-16">
      <div className="flex items-end justify-between mb-6">
        <SectionHeader eyebrow="Você também pode gostar" title="Produtos relacionados" className="mb-0" />
        <div className="hidden md:flex gap-2">
          <button
            type="button"
            onClick={() => scroll(-1)}
            className="p-2 border border-hair-strong rounded-theme text-mute hover:text-ink hover:border-ink transition-colors"
            aria-label="Anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll(1)}
            className="p-2 border border-hair-strong rounded-theme text-mute hover:text-ink hover:border-ink transition-colors"
            aria-label="Próximo"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scroller}
        className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {related.map((product) => (
          <div key={product.id} className="snap-start shrink-0 w-[240px]">
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </section>
  );
}
