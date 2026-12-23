export default function AdminDashboardLoading() {
  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto animate-pulse">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-56 rounded-lg bg-muted" />
          <div className="h-4 w-80 max-w-full rounded bg-muted" />
        </div>
        <div className="h-10 w-40 rounded-xl bg-muted" />
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="h-10 w-full sm:w-72 rounded-xl bg-muted" />
          <div className="h-10 w-32 rounded-xl bg-muted" />
        </div>
        <div className="space-y-3 pt-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-14 w-full rounded-xl bg-muted/60 border border-border/40"
            />
          ))}
        </div>
      </div>
    </main>
  );
}
