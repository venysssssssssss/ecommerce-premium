'use client';

export interface SkeletonTableProps {
  rows?: number;
  columns?: number;
}

export function SkeletonTable({ rows = 5, columns = 6 }: SkeletonTableProps) {
  return (
    <div className="card-admin overflow-hidden" data-testid="skeleton-table">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-ink-200">
              {Array.from({ length: columns }).map((_, j) => (
                <th key={j} className="px-4 py-3">
                  <div className="h-3 skeleton rounded w-16" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }).map((_, i) => (
              <tr key={i} className="border-b border-ink-200">
                {Array.from({ length: columns }).map((_, j) => (
                  <td key={j} className="px-4 py-4">
                    <div
                      className="h-4 skeleton rounded"
                      style={{ width: `${40 + Math.random() * 40}%` }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export interface SkeletonCardProps {
  count?: number;
  columns?: number;
}

export function SkeletonCards({ count = 6, columns = 3 }: SkeletonCardProps) {
  const desktopColumns = {
    1: 'lg:grid-cols-1',
    2: 'lg:grid-cols-2',
    3: 'lg:grid-cols-3',
    4: 'lg:grid-cols-4',
  }[columns] ?? 'lg:grid-cols-3';

  return (
    <div
      className={`grid grid-cols-1 md:grid-cols-2 ${desktopColumns} gap-4`}
      data-testid="skeleton-cards"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card-admin p-6">
          <div className="h-16 skeleton rounded-lg mb-3" />
          <div className="h-4 skeleton rounded w-3/4 mb-2" />
          <div className="h-3 skeleton rounded w-1/2" />
        </div>
      ))}
    </div>
  );
}

export interface SkeletonFormProps {
  fields?: number;
}

export function SkeletonForm({ fields = 6 }: SkeletonFormProps) {
  return (
    <div className="card-admin p-6 space-y-4" data-testid="skeleton-form">
      <div className="h-6 skeleton rounded w-48 mb-6" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: fields }).map((_, i) => (
          <div key={i}>
            <div className="h-3 skeleton rounded w-20 mb-2" />
            <div className="h-10 skeleton rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
