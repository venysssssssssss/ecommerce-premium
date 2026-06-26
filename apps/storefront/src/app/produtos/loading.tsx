import { Skeleton } from '@fastshopping/ui';

// ponytail: geometry mirrors the real listing grid (wrap / card-editorial /
// aspect-[4/5] / gap-4) so the skeleton→content swap has zero layout shift.
export default function ProductsLoading() {
  return (
    <div className="wrap py-12 md:py-16">
      <div className="mb-8 space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-9 w-48" />
      </div>
      <div className="flex flex-wrap gap-2 mb-8">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-28 rounded-theme" />
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="card-editorial overflow-hidden">
            <Skeleton className="aspect-[4/5] w-full rounded-none" />
            <div className="p-4 space-y-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-6 w-20 mt-1" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
