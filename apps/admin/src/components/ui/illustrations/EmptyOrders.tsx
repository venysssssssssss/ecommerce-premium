export function EmptyOrders({ className }: { className?: string }) {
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
      {/* Cart body */}
      <path d="M20 30h10l15 50h40l10-30H45" />
      {/* Cart wheels */}
      <circle cx="50" cy="90" r="6" />
      <circle cx="80" cy="90" r="6" />
      {/* Cart handle */}
      <path d="M20 30l-5-10" />
      {/* Empty indicator lines */}
      <line x1="55" y1="55" x2="75" y2="55" strokeDasharray="3 3" opacity="0.5" />
      <line x1="55" y1="62" x2="70" y2="62" strokeDasharray="3 3" opacity="0.5" />
      {/* Receipt */}
      <rect x="82" y="20" width="18" height="28" rx="2" opacity="0.4" />
      <line x1="86" y1="27" x2="96" y2="27" opacity="0.4" />
      <line x1="86" y1="32" x2="94" y2="32" opacity="0.4" />
      <line x1="86" y1="37" x2="92" y2="37" opacity="0.4" />
    </svg>
  );
}
