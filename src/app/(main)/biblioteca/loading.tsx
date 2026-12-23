export default function LibraryLoading() {
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6 animate-pulse">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-8 w-56 rounded-lg bg-muted" />
          <div className="h-4 w-72 rounded bg-muted" />
        </div>
        <div className="h-10 w-44 rounded-xl bg-muted" />
      </div>

      <div className="flex gap-2">
        <div className="h-9 w-28 rounded-lg bg-muted" />
        <div className="h-9 w-28 rounded-lg bg-muted" />
        <div className="h-9 w-28 rounded-lg bg-muted" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-border bg-card p-4 flex gap-4"
          >
            <div className="w-20 h-28 rounded-lg bg-muted shrink-0" />
            <div className="flex-1 space-y-2.5">
              <div className="h-4 w-4/5 rounded bg-muted" />
              <div className="h-3 w-1/2 rounded bg-muted" />
              <div className="h-5 w-20 rounded-full bg-muted" />
              <div className="pt-2 flex gap-2">
                <div className="h-8 flex-1 rounded-lg bg-muted" />
                <div className="h-8 w-8 rounded-lg bg-muted" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
