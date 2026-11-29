export default function AppRouteLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-8 w-44 rounded-lg bg-muted" />
        <div className="h-7 w-36 rounded-lg bg-muted" />
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="h-40 rounded-2xl bg-muted" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="h-32 rounded-xl border border-border bg-card" />
            <div className="h-32 rounded-xl border border-border bg-card" />
          </div>
          <div className="h-64 rounded-xl border border-border bg-card" />
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="h-80 rounded-xl border border-border bg-card" />
          <div className="h-44 rounded-xl bg-muted" />
        </div>
      </div>
    </div>
  );
}