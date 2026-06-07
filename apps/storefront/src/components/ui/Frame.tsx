import { cn } from '@fastshopping/ui';

type FrameVariant = 'flat' | 'raised' | 'outline';

interface FrameProps {
  children: React.ReactNode;
  variant?: FrameVariant;
  padding?: boolean;
  className?: string;
}

const variantStyles: Record<FrameVariant, string> = {
  flat:    'bg-card border border-hair',
  raised:  'bg-card border border-hair shadow-card',
  outline: 'border border-hair-strong bg-transparent',
};

export function Frame({
  children,
  variant = 'flat',
  padding = true,
  className,
}: FrameProps) {
  return (
    <div
      className={cn(
        'rounded-theme transition-all duration-200',
        variantStyles[variant],
        padding && 'p-5 md:p-6',
        className
      )}
    >
      {children}
    </div>
  );
}
