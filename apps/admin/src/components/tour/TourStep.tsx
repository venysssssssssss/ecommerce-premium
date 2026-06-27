'use client';

import React, { useEffect, useState, useRef } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { TourStepConfig } from '@/hooks/useTour';

interface TourStepProps {
  step: TourStepConfig;
  stepIdx: number;
  totalSteps: number;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
}

export function TourStep({
  step,
  stepIdx,
  totalSteps,
  onNext,
  onPrev,
  onSkip,
}: TourStepProps) {
  const [style, setStyle] = useState<React.CSSProperties>({
    position: 'fixed',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
  });

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function calculatePosition() {
      const padding = 16;
      const gap = 12;
      const viewWidth = window.innerWidth;
      const viewHeight = window.innerHeight;
      const isCompact = viewWidth < 640;
      const popover = popoverRef.current;
      const popoverWidth = Math.min(popover?.offsetWidth || 360, viewWidth - padding * 2);
      const popoverHeight = Math.min(popover?.offsetHeight || 220, viewHeight - padding * 2);

      const centerStyle = {
        position: 'fixed' as const,
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 55,
      };

      if (!step.target || step.target === 'body') {
        setStyle(centerStyle);
        return;
      }

      const el = document.querySelector(step.target);
      if (!el) {
        setStyle(centerStyle);
        return;
      }

      const rect = el.getBoundingClientRect();
      const placement = step.placement || 'bottom';

      if (isCompact) {
        setStyle({
          position: 'fixed',
          left: `${padding}px`,
          right: `${padding}px`,
          bottom: `${padding}px`,
          top: 'auto',
          transform: 'none',
          zIndex: 55,
        });
        return;
      }

      let top = 0;
      let left = 0;

      switch (placement) {
        case 'top':
          left = rect.left + rect.width / 2;
          top = rect.top - gap - popoverHeight;
          break;
        case 'bottom':
          left = rect.left + rect.width / 2;
          top = rect.bottom + gap;
          break;
        case 'left':
          left = rect.left - gap - popoverWidth;
          top = rect.top + rect.height / 2;
          break;
        case 'right':
          left = rect.right + gap;
          top = rect.top + rect.height / 2;
          break;
      }

      if (placement === 'top' || placement === 'bottom') {
        left -= popoverWidth / 2;
      }
      if (placement === 'left' || placement === 'right') {
        top -= popoverHeight / 2;
      }

      if (top < padding && placement === 'top') {
        top = rect.bottom + gap;
      }
      if (top + popoverHeight > viewHeight - padding && placement === 'bottom') {
        top = rect.top - gap - popoverHeight;
      }
      if (left < padding && placement === 'left') {
        left = rect.right + gap;
      }
      if (left + popoverWidth > viewWidth - padding && placement === 'right') {
        left = rect.left - gap - popoverWidth;
      }

      left = Math.min(Math.max(left, padding), viewWidth - popoverWidth - padding);
      top = Math.min(Math.max(top, padding), viewHeight - popoverHeight - padding);

      setStyle({
        position: 'fixed',
        left: `${left}px`,
        top: `${top}px`,
        transform: 'none',
        zIndex: 55,
      });
    }

    calculatePosition();
    const repositionTimer = window.setTimeout(calculatePosition, 350);

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(calculatePosition) : null;
    if (popoverRef.current) observer?.observe(popoverRef.current);

    // Recalculate on screen changes
    window.addEventListener('resize', calculatePosition);
    window.addEventListener('scroll', calculatePosition, true);
    window.addEventListener('orientationchange', calculatePosition);

    return () => {
      window.clearTimeout(repositionTimer);
      observer?.disconnect();
      window.removeEventListener('resize', calculatePosition);
      window.removeEventListener('scroll', calculatePosition, true);
      window.removeEventListener('orientationchange', calculatePosition);
    };
  }, [step]);

  return (
    <div
      ref={popoverRef}
      style={style}
      className="w-[min(360px,calc(100vw-32px))] max-w-[calc(100vw-32px)] max-h-[calc(100dvh-32px)] overflow-y-auto rounded-xl border border-ink-200 bg-white p-5 shadow-xl transition-all duration-300 pointer-events-auto"
      role="dialog"
      aria-labelledby="tour-title"
      data-tour-step={stepIdx}
    >
      <button
        onClick={onSkip}
        className="absolute right-3 top-3 rounded-full p-1 text-ink-400 hover:bg-ink-50 hover:text-ink-900 transition-colors"
        aria-label="Pular tour"
      >
        <X className="h-4 w-4" />
      </button>

      <div>
        <span className="font-mono text-xs font-semibold text-green-600 bg-green-50 px-2 py-0.5 rounded">
          {stepIdx + 1} de {totalSteps}
        </span>
        <h3
          id="tour-title"
          className="mt-2 text-[15.5px] font-bold text-ink-950 tracking-tight"
        >
          {step.title}
        </h3>
        <p className="mt-1.5 text-xs text-ink-500 leading-relaxed">
          {step.content}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-ink-100 pt-3">
        <button
          onClick={onSkip}
          className="text-[11.5px] font-semibold text-ink-400 hover:text-ink-600 transition-colors"
        >
          Pular
        </button>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onPrev}
            disabled={stepIdx === 0}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-ink-200 text-ink-600 hover:bg-ink-50 disabled:opacity-40 transition-colors"
            aria-label="Passo anterior"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={onNext}
            className="inline-flex h-7 px-3 items-center justify-center rounded-lg bg-green-600 text-[11.5px] font-bold text-white hover:bg-green-700 hover:shadow-md transition-all"
            aria-label={stepIdx === totalSteps - 1 ? 'Concluir tour' : 'Próximo passo'}
          >
            {stepIdx === totalSteps - 1 ? 'Começar' : 'Próximo'}
          </button>
        </div>
      </div>
    </div>
  );
}
