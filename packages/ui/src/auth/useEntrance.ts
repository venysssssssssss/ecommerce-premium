'use client';

import { useEffect, useState } from 'react';

/**
 * Drives the JS-based entrance reveal: returns `entered` which flips true
 * on the next animation frame after mount. Add the `is-entered` class to
 * the `.auth` root when true. Robust even when CSS animations are paused
 * (offscreen iframes), and respects `prefers-reduced-motion` via CSS.
 */
export function useEntrance() {
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  return entered;
}
