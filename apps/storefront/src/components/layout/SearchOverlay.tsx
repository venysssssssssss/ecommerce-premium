'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Search, X, Loader2, Package, ArrowRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useDebounce } from '@fastshopping/ui';
import { api } from '@/lib/api';
import { formatPrice } from '@/lib/format';

interface SearchHit {
  id: string;
  slug?: string;
  name?: string;
  min_price?: number;
  price?: number;
  image_url?: string;
  images?: { url: string }[];
}

interface SearchResponse {
  data: SearchHit[];
  meta: { total: number; processing_time_ms: number; fallback?: boolean };
}

/**
 * Full-screen search overlay with debounced live suggestions.
 * Backed by the Meilisearch `/public/search` endpoint (graceful fallback).
 */
export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [value, setValue] = useState('');
  const debounced = useDebounce(value, 300);
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  // Keep latest onClose without re-running the open-effect when the parent
  // re-renders with a new inline callback (would tear down focus management).
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Focus, trap focus, lock scroll while open; restore trigger focus on close
  useEffect(() => {
    if (open) {
      const previouslyFocused = document.activeElement as HTMLElement | null;
      const timer = setTimeout(() => inputRef.current?.focus(), 50);
      document.body.style.overflow = 'hidden';
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onCloseRef.current();
          return;
        }
        if (e.key !== 'Tab' || !overlayRef.current) return;
        const focusables = overlayRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        const inside = overlayRef.current.contains(active);
        if (e.shiftKey && (active === first || !inside)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (active === last || !inside)) {
          e.preventDefault();
          first.focus();
        }
      };
      window.addEventListener('keydown', onKey);
      return () => {
        clearTimeout(timer);
        document.body.style.overflow = '';
        window.removeEventListener('keydown', onKey);
        previouslyFocused?.focus();
      };
    }
  }, [open]);

  // Reset query when closed
  useEffect(() => { if (!open) setValue(''); }, [open]);

  const { data, isFetching } = useQuery<SearchResponse>({
    queryKey: ['search-overlay', debounced],
    queryFn: () => api.get('/public/search', { q: debounced, per_page: 6 }),
    enabled: open && debounced.trim().length >= 2,
    staleTime: 60 * 1000,
  });

  const hits = data?.data || [];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = value.trim();
    if (q) {
      router.push(`/produtos?q=${encodeURIComponent(q)}`);
      onClose();
    }
  };

  if (!open) return null;

  const priceOf = (h: SearchHit) => h.min_price ?? h.price ?? 0;
  const imageOf = (h: SearchHit) => h.image_url || h.images?.[0]?.url || '';

  return (
    <div ref={overlayRef} className="fixed inset-0 z-[100] flex flex-col" role="dialog" aria-modal="true" aria-label="Busca">
      <div className="absolute inset-0 bg-ink/50 backdrop-blur-sm" onClick={onClose} />

      <div className="relative bg-paper border-b border-hair-strong animate-in slide-in-from-top-4 duration-200">
        <div className="wrap py-4">
          <form onSubmit={submit} className="flex items-center gap-3" role="search">
            <Search className="h-5 w-5 text-mute shrink-0" aria-hidden="true" />
            <label htmlFor="overlay-search" className="sr-only">Buscar produtos</label>
            <input
              ref={inputRef}
              id="overlay-search"
              type="search"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="O que você procura?"
              className="flex-1 bg-transparent text-lg text-ink placeholder:text-mute focus-visible:outline-2 focus-visible:outline-accent focus-visible:rounded-sm"
            />
            {isFetching && <Loader2 className="h-4 w-4 animate-spin text-mute" aria-hidden="true" />}
            <button type="button" onClick={onClose} className="p-2.5 -m-1.5 text-mute hover:text-ink transition-colors" aria-label="Fechar busca">
              <X className="h-5 w-5" />
            </button>
          </form>

          {/* Suggestions */}
          {debounced.trim().length >= 2 && (
            <div className="mt-4 max-h-[60vh] overflow-y-auto overscroll-contain" aria-live="polite">
              {hits.length > 0 ? (
                <>
                  <ul className="divide-y divide-hair">
                    {hits.map((hit) => (
                      <li key={hit.id}>
                        <Link
                          href={`/produtos/${hit.slug || hit.id}`}
                          onClick={onClose}
                          className="flex items-center gap-3 py-3 group"
                        >
                          <span className="h-12 w-12 rounded-theme bg-paper-2 overflow-hidden flex items-center justify-center shrink-0">
                            {imageOf(hit) ? (
                              <Image
                                sizes="48px"
                                src={imageOf(hit)!}
                                alt={hit.name || ''}
                                width={48}
                                height={48}
                                className="h-full w-full object-contain p-1"
                              />
                            ) : (
                              <Package className="h-5 w-5 text-mute/40" />
                            )}
                          </span>
                          <span className="flex-1 min-w-0 text-sm text-ink group-hover:text-accent transition-colors truncate">
                            {hit.name}
                          </span>
                          {priceOf(hit) > 0 && (
                            <span className="font-mono text-sm text-accent shrink-0">{formatPrice(priceOf(hit))}</span>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={submit}
                    className="flex items-center gap-1 mt-3 micro text-accent hover:text-ink transition-colors"
                  >
                    Ver todos os resultados de “{debounced}”
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </>
              ) : !isFetching ? (
                <p className="text-sm text-mute py-6 text-center">
                  Nenhum resultado para “{debounced}”.
                </p>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
