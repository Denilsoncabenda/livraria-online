export default function OrdersLoading() {
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-48 rounded-lg bg-muted" />
        <div className="h-4 w-80 rounded bg-muted" />
      </div>

      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-border bg-card p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1.5">
                <div className="h-4 w-36 rounded bg-muted" />
                <div className="h-3 w-28 rounded bg-muted" />
              </div>
              <div className="flex gap-2">
                <div className="h-6 w-28 rounded-full bg-muted" />
                <div className="h-6 w-24 rounded-full bg-muted" />
              </div>
            </div>
            <div className="h-14 w-full rounded-xl bg-muted/60" />
            <div className="flex justify-between items-center pt-2 border-t border-border/50">
              <div className="h-4 w-24 rounded bg-muted" />
              <div className="h-9 w-32 rounded-lg bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
