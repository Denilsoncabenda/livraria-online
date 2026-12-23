export default function AdminUtilizadoresLoading() {
  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-60 rounded-lg bg-muted" />
        <div className="h-4 w-96 max-w-full rounded bg-muted" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-border bg-card p-4 space-y-2"
          >
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="h-7 w-16 rounded bg-muted" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap gap-3">
          <div className="h-10 flex-1 min-w-[200px] rounded-xl bg-muted" />
          <div className="h-10 w-32 rounded-xl bg-muted" />
          <div className="h-10 w-32 rounded-xl bg-muted" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-14 w-full rounded-xl bg-muted/60" />
          ))}
        </div>
      </div>
    </main>
  );
}
