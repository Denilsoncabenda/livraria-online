export default function AdminAuditoriaLoading() {
  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 w-full animate-pulse">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-52 rounded-lg bg-muted" />
          <div className="h-4 w-80 max-w-full rounded bg-muted" />
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 rounded-lg bg-muted" />
          <div className="h-9 w-28 rounded-lg bg-muted" />
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap gap-3">
          <div className="h-10 flex-1 min-w-[220px] rounded-xl bg-muted" />
          <div className="h-10 w-48 rounded-xl bg-muted" />
        </div>
        <div className="space-y-2.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-12 w-full rounded-xl bg-muted/60" />
          ))}
        </div>
      </div>
    </main>
  );
}
