'use client';

import { useEffect } from 'react';
import { store, clamp01, SCENE_KEYS, type SceneKey } from './shared';

/**
 * Ponte DOM→WebGL: mede as seções [data-scene] no scroll (rAF-throttled,
 * passive) e escreve pesos de cena + ponteiro no `store`. Sem re-render.
 */
export function SceneObserver() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-scene]')).map((el) => ({
      el,
      key: el.dataset.scene as SceneKey,
    }));
    let ticking = false;

    const measure = () => {
      ticking = false;
      const vh = window.innerHeight;
      const cy = vh * 0.5;
      for (const { el, key } of els) {
        const r = el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) {
          store.w[key] = 0;
          continue;
        }
        const c = r.top + r.height / 2;
        store.w[key] = clamp01(1 - Math.abs(c - cy) / (vh * 0.72));
        if (key === 'sale') store.saleT = clamp01((cy - r.top) / (r.height * 0.9));
        // hero some conforme sua base sobe pela viewport
        if (key === 'hero') store.w.hero = clamp01((r.bottom - vh * 0.3) / (vh * 0.65));
      }
    };

    let lastY = window.scrollY;
    let lastT = performance.now();
    const onScroll = () => {
      const now = performance.now();
      const dy = Math.abs(window.scrollY - lastY) / Math.max(16, now - lastT);
      store.scrollV = Math.min(4, store.scrollV * 0.7 + dy * 0.6);
      lastY = window.scrollY;
      lastT = now;
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(measure);
      }
    };

    const onPointer = (e: PointerEvent) => {
      store.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      store.pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };

    measure();
    if (location.search.includes('debug3d')) (window as unknown as { __fs: typeof store }).__fs = store;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointer, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('pointermove', onPointer);
    };
  }, []);
  return null;
}
