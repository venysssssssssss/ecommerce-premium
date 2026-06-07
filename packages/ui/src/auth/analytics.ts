'use client';

/** Auth funnel events — instrument signup/login to measure conversion. */
export type AuthEvent =
  | 'auth_view'
  | 'auth_submit'
  | 'auth_success'
  | 'auth_error'
  | 'auth_mode_switch'
  | 'oauth_start'
  | 'magic_link_request';

type Props = Record<string, string | number | boolean | undefined>;

/**
 * Emit an auth event to whatever analytics sink is present (GA4 `gtag`,
 * GTM `dataLayer`, or a custom `window.fsTrack`). No-op when none exist —
 * safe to call unconditionally from client components.
 */
export function trackAuthEvent(event: AuthEvent, props: Props = {}): void {
  if (typeof window === 'undefined') return;
  const w = window as unknown as {
    gtag?: (...a: unknown[]) => void;
    dataLayer?: unknown[];
    fsTrack?: (event: string, props: Props) => void;
  };
  try {
    w.fsTrack?.(event, props);
    w.gtag?.('event', event, props);
    if (Array.isArray(w.dataLayer)) w.dataLayer.push({ event, ...props });
  } catch {
    /* never let analytics break auth */
  }
}
