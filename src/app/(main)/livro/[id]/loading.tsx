export default function BookDetailLoading() {
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-10 animate-pulse">
      <div className="h-9 w-36 rounded-lg bg-muted" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Cover */}
        <div className="lg:col-span-4">
          <div className="aspect-[3/4] w-full max-w-sm mx-auto rounded-2xl bg-muted border border-border" />
        </div>

        {/* Details */}
        <div className="lg:col-span-8 space-y-6">
          <div className="space-y-3">
            <div className="h-6 w-28 rounded-full bg-muted" />
            <div className="h-9 w-3/4 rounded-lg bg-muted" />
            <div className="h-5 w-48 rounded bg-muted" />
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="h-8 w-24 rounded-lg bg-muted" />
            <div className="h-8 w-24 rounded-lg bg-muted" />
            <div className="h-8 w-28 rounded-lg bg-muted" />
          </div>

          <div className="space-y-2 pt-2">
            <div className="h-4 w-full rounded bg-muted" />
            <div className="h-4 w-full rounded bg-muted" />
            <div className="h-4 w-5/6 rounded bg-muted" />
            <div className="h-4 w-2/3 rounded bg-muted" />
          </div>

          <div className="pt-4 flex flex-wrap gap-3">
            <div className="h-11 w-44 rounded-xl bg-muted" />
            <div className="h-11 w-36 rounded-xl bg-muted" />
          </div>
        </div>
      </div>

      {/* Related Books */}
      <div className="space-y-4 pt-6 border-t border-border">
        <div className="h-6 w-48 rounded bg-muted" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="aspect-[3/4] w-full bg-muted" />
              <div className="p-3 space-y-2">
                <div className="h-4 w-3/4 rounded bg-muted" />
                <div className="h-3 w-1/2 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
