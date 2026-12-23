export default function CatalogLoading() {
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8 animate-pulse">
      {/* Hero Banner Skeleton */}
      <div className="h-56 sm:h-72 lg:h-80 w-full rounded-2xl bg-muted border border-border" />

      {/* Search & Category Filter Skeleton */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="h-10 w-full sm:max-w-md rounded-xl bg-muted" />
          <div className="h-10 w-36 rounded-xl bg-muted" />
        </div>
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-8 w-24 rounded-full bg-muted" />
          ))}
        </div>
      </div>

      {/* Books Grid Skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border bg-card overflow-hidden flex flex-col"
          >
            <div className="aspect-[3/4] w-full bg-muted" />
            <div className="p-4 space-y-2.5">
              <div className="h-3 w-20 rounded bg-muted" />
              <div className="h-4 w-4/5 rounded bg-muted" />
              <div className="h-3 w-1/2 rounded bg-muted" />
              <div className="pt-2 flex items-center justify-between">
                <div className="h-5 w-16 rounded bg-muted" />
                <div className="h-8 w-8 rounded-lg bg-muted" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
