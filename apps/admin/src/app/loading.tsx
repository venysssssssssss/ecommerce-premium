import { SkeletonCards } from '@/components/ui/Skeletons';

export default function RootLoading() {
  return (
    <div className="p-6 space-y-6">
      <div className="h-8 w-48 skeleton" />
      <SkeletonCards count={4} />
    </div>
  );
}
