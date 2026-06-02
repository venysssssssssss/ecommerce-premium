import { Skeleton } from '@fastshopping/ui';

export default function OrderLoading() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-8 animate-pulse">
      <Skeleton className="h-4 w-16 mb-6" />
      <div className="rounded-2xl border p-6 mb-6 bg-surface space-y-2">
        <Skeleton className="h-8 w-8 mb-2" />
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="card-premium p-6 mb-6 space-y-3">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-5 w-24 mt-3" />
      </div>
    </div>
  );
}
