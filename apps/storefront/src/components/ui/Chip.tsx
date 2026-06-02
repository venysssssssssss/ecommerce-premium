import { cn } from '@fastshopping/ui';

type ChipVariant = 'default' | 'accent' | 'alert';

interface ChipProps {
  children: React.ReactNode;
  variant?: ChipVariant;
  className?: string;
}

const variantStyles: Record<ChipVariant, string> = {
  default: 'bg-paper-2 text-mute border-hair',
  accent:  'badge-accent',
  alert:   'badge-danger',
};

export function Chip({ children, variant = 'default', className }: ChipProps) {
  return (
    <span
      className={cn(
        'badge inline-flex items-center',
        variantStyles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
