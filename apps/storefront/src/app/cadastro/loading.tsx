import { Skeleton } from '@fastshopping/ui';

export default function CadastroLoading() {
  return (
    <div className="wrap flex justify-center py-12 md:py-16">
      <div className="card-editorial w-full max-w-md p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-3 w-full max-w-xs" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full rounded-pill" />
      </div>
    </div>
  );
}
