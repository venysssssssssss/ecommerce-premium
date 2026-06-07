import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '@fastshopping/ui';

export interface Crumb {
  name: string;
  /** Omit href on the current (last) item. */
  href?: string;
}

/**
 * Visible breadcrumb trail. The last item (no href) renders as the
 * current page. Pair with <JsonLdBreadcrumb> for the SEO counterpart.
 */
export function Breadcrumbs({ items, className }: { items: Crumb[]; className?: string }) {
  if (items.length === 0) return null;

  return (
    <nav aria-label="Trilha de navegação" className={cn('micro text-mute', className)}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((crumb, i) => {
          const isLast = i === items.length - 1;
          return (
            <li key={`${crumb.name}-${i}`} className="flex items-center gap-1.5">
              {crumb.href && !isLast ? (
                <Link href={crumb.href} className="hover:text-accent transition-colors">
                  {crumb.name}
                </Link>
              ) : (
                <span className={isLast ? 'text-ink' : undefined} aria-current={isLast ? 'page' : undefined}>
                  {crumb.name}
                </span>
              )}
              {!isLast && <ChevronRight className="h-3 w-3 text-mute/50" aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
