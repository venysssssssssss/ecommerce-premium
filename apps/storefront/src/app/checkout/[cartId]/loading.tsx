import { Skeleton } from '@fastshopping/ui';

export default function CheckoutLoading() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-8 animate-pulse">
      <Skeleton className="h-4 w-32 mb-6" />
      <Skeleton className="h-9 w-48 mb-6" />
      {/* Order Summary Skeleton */}
      <div className="card-editorial p-4 mb-6 space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-3/4" />
        <Skeleton className="h-5 w-24 mt-2" />
      </div>
      {/* Customer Info Skeleton */}
      <div className="card-editorial p-6 mb-6 space-y-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-10 w-full rounded-lg" />
        <Skeleton className="h-10 w-full rounded-lg" />
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>
      {/* Shipping Skeleton */}
      <div className="card-editorial p-6 mb-6 space-y-3">
        <Skeleton className="h-5 w-40" />
        <div className="flex gap-3">
          <Skeleton className="h-24 flex-1 rounded-xl" />
          <Skeleton className="h-24 flex-1 rounded-xl" />
        </div>
      </div>
      <Skeleton className="h-12 w-full rounded-xl" />
    </div>
  );
}
