export default function ProductsLoading() {
  return (
    <div>
      <div className="skeleton h-8 w-48 mb-2" />
      <div className="skeleton h-4 w-32 mb-6" />
      <div className="skeleton h-10 w-full max-w-xs mb-4" />
      <div className="card-admin overflow-hidden">
        <div className="p-4 space-y-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="skeleton h-5 w-5 rounded" />
              <div className="skeleton h-5 flex-1 rounded" />
              <div className="skeleton h-5 w-20 rounded" />
              <div className="skeleton h-5 w-20 rounded" />
              <div className="skeleton h-5 w-16 rounded" />
              <div className="skeleton h-5 w-16 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
