import { SkeletonCards } from '@/components/ui/Skeletons';

export default function Loading() {
  return (
    <div className="p-6">
      <div className="h-8 skeleton rounded w-48 mb-6" />
      <SkeletonCards />
    </div>
  );
}
