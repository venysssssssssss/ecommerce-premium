'use client';

import React, { useEffect, useState } from 'react';

interface TourHighlightProps {
  targetSelector: string;
}

export function TourHighlight({ targetSelector }: TourHighlightProps) {
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  } | null>(null);

  useEffect(() => {
    function updateCoords() {
      if (!targetSelector || targetSelector === 'body') {
        setCoords(null);
        return;
      }
      const el = document.querySelector(targetSelector);
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setCoords({
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          });
        }
      } else {
        setCoords(null);
      }
    }

    updateCoords();
    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', updateCoords, true);

    return () => {
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords, true);
    };
  }, [targetSelector]);

  if (!coords) return null;

  return (
    <div
      className="fixed z-[51] rounded-lg pointer-events-none transition-all duration-300 animate-pulse border-2 border-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"
      style={{
        top: `${coords.top - 6}px`,
        left: `${coords.left - 6}px`,
        width: `${coords.width + 12}px`,
        height: `${coords.height + 12}px`,
      }}
    />
  );
}
