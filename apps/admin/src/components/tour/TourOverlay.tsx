'use client';

import React, { useEffect, useState } from 'react';

interface TourOverlayProps {
  targetSelector: string;
}

export function TourOverlay({ targetSelector }: TourOverlayProps) {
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
        // Check if element is visible
        if (rect.width > 0 && rect.height > 0) {
          setCoords({
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          });
          // Scroll into view if not visible
          el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      } else {
        setCoords(null);
      }
    }

    updateCoords();

    // Listen to resize and scroll
    window.addEventListener('resize', updateCoords);
    window.addEventListener('scroll', updateCoords, true);

    return () => {
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords, true);
    };
  }, [targetSelector]);

  if (!coords) {
    // Return a full screen transparent black backdrop when target is body or not found
    return (
      <div className="fixed inset-0 z-50 bg-black/40 pointer-events-auto transition-all duration-300" />
    );
  }

  // Spotlight overlay using the border/box-shadow trick
  return (
    <>
      {/* Spotlight cutout */}
      <div
        className="fixed z-50 rounded-lg pointer-events-none transition-all duration-300 shadow-[0_0_0_9999px_rgba(10,10,10,0.5)] border border-green-400/80"
        style={{
          top: `${coords.top - 4}px`,
          left: `${coords.left - 4}px`,
          width: `${coords.width + 8}px`,
          height: `${coords.height + 8}px`,
        }}
      />
      {/* Invisible blocker to prevent interactions outside the highlight */}
      <div className="fixed inset-0 z-[49] pointer-events-auto bg-transparent" />
    </>
  );
}
