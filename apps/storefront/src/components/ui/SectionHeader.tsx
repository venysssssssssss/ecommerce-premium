import { cn } from '@thuram/ui';

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  className?: string;
  align?: 'left' | 'center';
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  className,
  align = 'left',
}: SectionHeaderProps) {
  return (
    <div className={cn(
      'mb-8',
      align === 'center' && 'text-center',
      className
    )}>
      {eyebrow && (
        <span className="eyebrow block mb-3">{eyebrow}</span>
      )}
      <h2 className="display text-3xl md:text-4xl lg:text-5xl text-ink">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-3 text-ink-2 max-w-[52ch] text-base leading-relaxed">
          {subtitle}
        </p>
      )}
      <hr className="rule mt-6" />
    </div>
  );
}
