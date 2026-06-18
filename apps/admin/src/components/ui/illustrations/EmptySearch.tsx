export function EmptySearch({ className }: { className?: string }) {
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
      {/* Magnifying glass */}
      <circle cx="52" cy="50" r="22" />
      <path d="M68 66l20 20" strokeWidth="3" />
      {/* Question mark inside */}
      <path d="M46 43a8 8 0 0 1 13 3c0 4-5 4-5 8" />
      <circle cx="54" cy="60" r="1.5" fill="currentColor" stroke="none" />
      {/* Sparkle hints */}
      <path d="M85 25l2-5 2 5 5 2-5 2-2 5-2-5-5-2z" opacity="0.4" />
      <path d="M25 75l1.5-3.5 1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5z" opacity="0.3" />
    </svg>
  );
}
