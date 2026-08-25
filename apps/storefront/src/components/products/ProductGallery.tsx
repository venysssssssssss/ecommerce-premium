'use client';

import Image from 'next/image';
import { useState, useCallback, useEffect, useRef } from 'react';
import { Smartphone, ZoomIn, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@fastshopping/ui';
import type { ProductImage } from '@fastshopping/types';

interface ProductGalleryProps {
  images: ProductImage[];
  productName: string;
}

/**
 * Interactive product gallery.
 * - Clickable thumbnails swap the main image (active state).
 * - Hover the main image to zoom (desktop) — magnifies around the cursor.
 * - Click to open a full-screen lightbox with keyboard + arrow navigation.
 */
export function ProductGallery({ images, productName }: ProductGalleryProps) {
  const [active, setActive] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState('50% 50%');
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const hasImages = images.length > 0;
  const count = images.length;

  const go = useCallback(
    (dir: number) => setActive((i) => (i + dir + count) % count),
    [count]
  );

  // Lightbox: focus trap, Escape/arrow nav, scroll lock, focus restore
  useEffect(() => {
    if (!lightbox) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(false);
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'Tab') {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const focusable = Array.from(
          dialog.querySelectorAll<HTMLElement>('button:not([disabled])')
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const current = document.activeElement;
        if (e.shiftKey && (current === first || !dialog.contains(current))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (current === last || !dialog.contains(current))) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previouslyFocused?.focus();
    };
  }, [lightbox, go]);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    setOrigin(`${x}% ${y}%`);
  };

  if (!hasImages) {
    return (
      <div className="aspect-[4/5] bg-paper-2 rounded-theme border border-hair flex items-center justify-center">
        <div className="text-center">
          <Smartphone className="h-24 w-24 text-accent/30 mx-auto" />
          <p className="text-mute text-sm mt-4">Imagem do produto</p>
        </div>
      </div>
    );
  }

  const current = images[active];

  return (
    <div className="space-y-4">
      {/* Main image — zoom on hover, click to open lightbox */}
      <div
        className="group relative aspect-[4/5] bg-paper-2 rounded-theme border border-hair overflow-hidden cursor-zoom-in"
        onMouseEnter={() => setZoom(true)}
        onMouseLeave={() => setZoom(false)}
        onMouseMove={handleMove}
        onClick={() => setLightbox(true)}
        role="button"
        tabIndex={0}
        aria-label="Ampliar imagem do produto"
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setLightbox(true);
          }
        }}
      >
        <Image
          src={current.url}
          alt={current.alt_text || productName}
          fill
          priority
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-contain transition-transform duration-200 ease-out motion-reduce:transition-none"
          style={{
            transform: zoom ? 'scale(1.8)' : 'scale(1)',
            transformOrigin: origin,
          }}
        />
        <span className="absolute bottom-3 right-3 flex items-center gap-1 bg-ink/70 text-paper text-[10px] font-mono px-2 py-1 rounded-theme opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          <ZoomIn className="h-3 w-3" aria-hidden="true" />
          Ampliar
        </span>
        {count > 1 && (
          <span className="absolute top-3 left-3 bg-ink/70 text-paper text-[10px] font-mono px-2 py-1 rounded-theme pointer-events-none">
            {active + 1}/{count}
          </span>
        )}
      </div>

      {/* Thumbnails */}
      {count > 1 && (
        <div className="flex gap-2 flex-wrap">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Ver imagem ${i + 1}`}
              aria-pressed={i === active}
              className={cn(
                'h-20 w-20 rounded-theme bg-card border overflow-hidden transition-[border-color,box-shadow]',
                i === active
                  ? 'border-accent ring-2 ring-accent/30'
                  : 'border-hair hover:border-accent/50'
              )}
            >
              <Image
                src={img.url}
                alt={img.alt_text || `${productName} — imagem ${i + 1}`}
                width={80}
                height={80}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div
          ref={dialogRef}
          className="fixed inset-0 z-[100] bg-ink/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8 overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label="Galeria de imagens"
          onClick={() => setLightbox(false)}
        >
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => setLightbox(false)}
            className="absolute top-4 right-4 text-paper hover:text-accent transition-colors p-2"
            aria-label="Fechar galeria"
          >
            <X className="h-7 w-7" />
          </button>

          <div className="relative h-[85vh] w-[90vw]" onClick={(e) => e.stopPropagation()}>
            <Image
              src={current.url}
              alt={current.alt_text || productName}
              fill
              sizes="90vw"
              className="object-contain"
            />
          </div>

          {count > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); go(-1); }}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-paper hover:text-accent transition-colors p-2"
                aria-label="Imagem anterior"
              >
                <ChevronLeft className="h-9 w-9" />
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); go(1); }}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-paper hover:text-accent transition-colors p-2"
                aria-label="Próxima imagem"
              >
                <ChevronRight className="h-9 w-9" />
              </button>
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center" onClick={(e) => e.stopPropagation()}>
                {images.map((img, i) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActive(i)}
                    aria-label={`Ir para imagem ${i + 1}`}
                    aria-current={i === active}
                    className="grid h-11 w-11 place-items-center "
                  >
                    <span
                      className={cn(
                        'h-2 w-2 rounded-full transition-colors',
                        i === active ? 'bg-accent w-6' : 'bg-paper/50 hover:bg-paper'
                      )}
                    />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
