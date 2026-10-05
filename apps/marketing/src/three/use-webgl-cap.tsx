'use client';

import { useEffect, useState } from 'react';

/** Marca <html> com webgl-ok quando o contexto existe (e não em reduced-motion). */
export function useWebGLCap(): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let gl = false;
    try {
      gl = !!document.createElement('canvas').getContext('webgl2');
    } catch {
      gl = false;
    }
    const cap = !reduced && gl;
    setOk(cap);
    document.documentElement.classList.toggle('webgl-ok', cap);
    return () => document.documentElement.classList.remove('webgl-ok');
  }, []);
  return ok;
}
