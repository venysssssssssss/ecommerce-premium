export function EmptyCustomers({ className }: { className?: string }) {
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
      {/* Center person */}
      <circle cx="60" cy="40" r="12" />
      <path d="M38 85a22 22 0 0 1 44 0" />
      {/* Left person (faded) */}
      <circle cx="30" cy="48" r="8" opacity="0.35" />
      <path d="M16 78a14 14 0 0 1 28 0" opacity="0.35" />
      {/* Right person (faded) */}
      <circle cx="90" cy="48" r="8" opacity="0.35" />
      <path d="M76 78a14 14 0 0 1 28 0" opacity="0.35" />
      {/* Add indicator */}
      <circle cx="95" cy="30" r="10" strokeDasharray="3 3" />
      <path d="M92 30h6M95 27v6" />
    </svg>
  );
}
