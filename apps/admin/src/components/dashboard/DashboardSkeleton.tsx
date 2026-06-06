'use client';

/**
 * Dashboard-specific skeleton that mirrors the real dashboard layout.
 */
export function DashboardSkeleton() {
  return (
    <div>
      {/* Header skeleton */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="skeleton h-8 w-48 mb-2" />
          <div className="skeleton h-4 w-64" />
        </div>
        <div className="skeleton h-10 w-56 rounded-xl" />
      </div>

      {/* Growth actions skeleton */}
      <div className="card-admin p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="skeleton h-6 w-40" />
          <div className="skeleton h-4 w-24" />
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="border border-ink-200 rounded-xl p-4">
              <div className="skeleton h-3 w-16 mb-3" />
              <div className="skeleton h-4 w-3/4 mb-2" />
              <div className="skeleton h-3 w-full mb-3" />
              <div className="skeleton h-8 w-28 rounded-lg" />
            </div>
          ))}
        </div>
      </div>

      {/* AI Insights skeleton */}
      <div className="card-admin p-5 mb-6 border-l-4 border-l-accent/30">
        <div className="flex items-center gap-2 mb-3">
          <div className="skeleton h-4 w-4 rounded-full" />
          <div className="skeleton h-6 w-44" />
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="border border-ink-200 rounded-xl p-4">
              <div className="skeleton h-3 w-12 mb-2" />
              <div className="skeleton h-4 w-3/4 mb-2" />
              <div className="skeleton h-3 w-full" />
            </div>
          ))}
        </div>
      </div>

      {/* KPI Cards skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="card-admin p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="skeleton h-4 w-24" />
              <div className="skeleton h-9 w-9 rounded-xl" />
            </div>
            <div className="skeleton h-9 w-32 mb-1" />
            <div className="skeleton h-3 w-20" />
          </div>
        ))}
      </div>

      {/* Charts skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="card-admin p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="skeleton h-5 w-36" />
            <div className="skeleton h-8 w-36 rounded-lg" />
          </div>
          <div className="skeleton h-[300px] rounded-lg" />
        </div>
        <div className="card-admin p-6">
          <div className="skeleton h-5 w-40 mb-4" />
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="skeleton h-2.5 w-2.5 rounded-full" />
                <div className="skeleton h-4 w-28" />
                <div className="skeleton h-6 flex-1 rounded-full" />
                <div className="skeleton h-4 w-8" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Products skeleton */}
      <div className="card-admin p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="skeleton h-5 w-44" />
          <div className="skeleton h-8 w-8 rounded-lg" />
        </div>
        <div className="skeleton h-[280px] rounded-lg" />
      </div>

      {/* Advanced Widgets skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="card-admin p-6">
          <div className="skeleton h-5 w-56 mb-4" />
          <div className="skeleton h-[120px] rounded-lg" />
        </div>
        <div className="card-admin p-6">
          <div className="skeleton h-5 w-44 mb-4" />
          <div className="skeleton h-[140px] rounded-lg" />
        </div>
      </div>

      {/* Recent Orders skeleton */}
      <div className="card-admin p-6">
        <div className="skeleton h-5 w-40 mb-4" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 py-3 border-b border-ink-200/60">
            <div className="skeleton h-3 w-20" />
            <div className="skeleton h-3 w-32" />
            <div className="skeleton h-5 w-20 rounded-full" />
            <div className="skeleton h-3 w-24 ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}
