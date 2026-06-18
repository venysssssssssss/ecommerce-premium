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

  const arrowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function calculatePosition() {
      if (!step.target || step.target === 'body') {
        setStyle({
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 55,
        });
        return;
      }

      const el = document.querySelector(step.target);
      if (!el) {
        // Fallback to center
        setStyle({
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 55,
        });
        return;
      }

      const rect = el.getBoundingClientRect();
      const placement = step.placement || 'bottom';
      const gap = 12;

      let top = 0;
      let left = 0;
      let transform = '';

      switch (placement) {
        case 'top':
          left = rect.left + rect.width / 2;
          top = rect.top - gap;
          transform = 'translate(-50%, -100%)';
          break;
        case 'bottom':
          left = rect.left + rect.width / 2;
          top = rect.bottom + gap;
          transform = 'translate(-50%, 0)';
          break;
        case 'left':
          left = rect.left - gap;
          top = rect.top + rect.height / 2;
          transform = 'translate(-100%, -50%)';
          break;
        case 'right':
          left = rect.right + gap;
          top = rect.top + rect.height / 2;
          transform = 'translate(0, -50%)';
          break;
      }

      // Safeguard against going off screen bounds (simple clamp)
      const padding = 16;
      const viewWidth = window.innerWidth;
      const viewHeight = window.innerHeight;

      // Estimated size adjustments if close to edges
      if (left < padding) left = padding;
      if (left > viewWidth - padding) left = viewWidth - padding;
      if (top < padding) top = padding;
      if (top > viewHeight - padding) top = viewHeight - padding;

      setStyle({
        position: 'fixed',
        left: `${left}px`,
        top: `${top}px`,
        transform,
        zIndex: 55,
      });
    }

    calculatePosition();

    // Recalculate on screen changes
    window.addEventListener('resize', calculatePosition);
    window.addEventListener('scroll', calculatePosition, true);

    return () => {
      window.removeEventListener('resize', calculatePosition);
      window.removeEventListener('scroll', calculatePosition, true);
    };
  }, [step]);

  return (
    <div
      style={style}
      className="w-[320px] rounded-xl border border-ink-200 bg-white p-5 shadow-xl transition-all duration-300 pointer-events-auto"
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
