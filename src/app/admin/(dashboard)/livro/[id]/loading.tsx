export default function AdminBookDetailLoading() {
  return (
    <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-8 max-w-7xl w-full mx-auto animate-pulse">
      <div className="h-9 w-36 rounded-lg bg-muted" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4">
          <div className="aspect-[3/4] w-full max-w-sm mx-auto rounded-2xl bg-muted border border-border" />
        </div>
        <div className="lg:col-span-8 space-y-5">
          <div className="h-6 w-24 rounded-full bg-muted" />
          <div className="h-9 w-3/4 rounded-lg bg-muted" />
          <div className="h-5 w-48 rounded bg-muted" />
          <div className="space-y-2 pt-2">
            <div className="h-4 w-full rounded bg-muted" />
            <div className="h-4 w-full rounded bg-muted" />
            <div className="h-4 w-2/3 rounded bg-muted" />
          </div>
          <div className="pt-4 flex gap-3">
            <div className="h-11 w-40 rounded-xl bg-muted" />
            <div className="h-11 w-36 rounded-xl bg-muted" />
          </div>
        </div>
      </div>
    </main>
  );
}
