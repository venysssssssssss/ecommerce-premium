import { Skeleton } from '@fastshopping/ui';

export default function MinhaContaLoading() {
  return (
    <div className="wrap py-12 md:py-16">
      <div className="mb-8 space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-9 w-56" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <Skeleton className="h-32 w-full rounded-theme" />
          <Skeleton className="h-48 w-full rounded-theme" />
        </div>
        <Skeleton className="h-64 w-full rounded-theme" />
      </div>
    </div>
  );
}
