export function EmptyProducts({ className }: { className?: string }) {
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
      {/* Box body */}
      <rect x="25" y="50" width="70" height="50" rx="4" />
      {/* Box flaps */}
      <path d="M25 50l10-15h50l10 15" />
      <path d="M60 35v15" />
      {/* Box tape */}
      <line x1="55" y1="50" x2="55" y2="75" />
      <line x1="65" y1="50" x2="65" y2="75" />
      {/* Small box behind */}
      <rect x="70" y="30" width="25" height="20" rx="2" opacity="0.4" />
      {/* Dashed circle indicator */}
      <circle cx="60" cy="75" r="8" strokeDasharray="3 3" />
      <path d="M57 75h6M60 72v6" />
    </svg>
  );
}
