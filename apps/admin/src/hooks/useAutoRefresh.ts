'use client';

import { useState, useEffect, useCallback } from 'react';

/**
 * Tracks seconds since last refresh. Returns the count and a `tick` function
 * to call whenever data is refreshed.
 */
export function useAutoRefresh(interval = 1_000) {
  const [seconds, setSeconds] = useState(0);
  const [lastRefresh, setLastRefresh] = useState<number>(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds(Math.floor((Date.now() - lastRefresh) / 1000));
    }, interval);
    return () => clearInterval(timer);
  }, [lastRefresh, interval]);

  const tick = useCallback(() => {
    setLastRefresh(Date.now());
    setSeconds(0);
  }, []);

  return { seconds, tick };
}

export function formatAutoRefresh(seconds: number): string {
  if (seconds <= 0) return 'agora';
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}min`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h`;
}
