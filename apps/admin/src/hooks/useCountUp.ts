'use client';

import { useState, useEffect, useRef } from 'react';

/**
 * Animated count-up hook. Animates from 0 to target over `duration` ms.
 * Supports numeric values and currency-formatted strings.
 */
export function useCountUp(target: number | null | undefined, duration = 800) {
  const [display, setDisplay] = useState(target ?? 0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    if (target == null) {
      setDisplay(0);
      return;
    }

    const startValue = display;
    const endValue = target;
    const startTime = performance.now();

    function step(now: number) {
      if (startRef.current == null) startRef.current = now;
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startValue + (endValue - startValue) * eased;
      setDisplay(Math.round(current));

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        setDisplay(endValue);
      }
    }

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [target, duration]);

  return display;
}
