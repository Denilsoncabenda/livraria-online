export default function AdminAnalyticsLoading() {
  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-56 rounded-lg bg-muted" />
        <div className="h-4 w-80 max-w-full rounded bg-muted" />
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-border bg-card p-5 flex items-start justify-between gap-3"
          >
            <div className="space-y-2 flex-1">
              <div className="h-3 w-24 rounded bg-muted" />
              <div className="h-7 w-28 rounded bg-muted" />
              <div className="h-3 w-32 rounded bg-muted" />
            </div>
            <div className="h-10 w-10 rounded-xl bg-muted shrink-0" />
          </div>
        ))}
      </div>

      {/* Two Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-border bg-card p-5 space-y-4"
          >
            <div className="h-5 w-44 rounded bg-muted" />
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, j) => (
                <div key={j} className="space-y-1.5">
                  <div className="h-3 w-2/3 rounded bg-muted" />
                  <div className="h-2 w-full rounded-full bg-muted" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
        <div className="h-5 w-48 rounded bg-muted" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-11 w-full rounded-lg bg-muted/60" />
        ))}
      </div>
    </main>
  );
}
