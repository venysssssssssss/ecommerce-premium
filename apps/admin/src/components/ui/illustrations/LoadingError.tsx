export function LoadingError({ className }: { className?: string }) {
  return (
    <svg
      width="120"
      height="120"
      viewBox="0 0 120 120"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Warning triangle */}
      <path d="M60 20L15 95h90L60 20z" />
      {/* Exclamation mark */}
      <line x1="60" y1="45" x2="60" y2="70" strokeWidth="2.5" />
      <circle cx="60" cy="80" r="2" fill="currentColor" stroke="none" />
      {/* Crack lines */}
      <path d="M30 95l-5 10" opacity="0.3" />
      <path d="M90 95l5 10" opacity="0.3" />
      {/* Small sparks */}
      <path d="M80 30l3-3M82 35l4-1M78 26l1-4" opacity="0.35" />
    </svg>
  );
}
