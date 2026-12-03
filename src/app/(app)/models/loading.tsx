export default function ModelsLoading() {
  return (
    <div className="space-y-6 animate-pulse motion-reduce:animate-none">
      {/* Header Skeleton */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-44 rounded-xl bg-muted" />
            <div className="h-6 w-16 rounded-full bg-accent" />
          </div>
          <div className="h-4 w-80 max-w-full rounded-lg bg-muted/70" />
        </div>
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-36 rounded-xl bg-muted" />
          <div className="h-10 w-36 rounded-xl bg-muted" />
          <div className="h-10 w-32 rounded-xl bg-[#0297DE]/20" />
        </div>
      </div>

      {/* Filter Pills & Search Skeleton */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1.5 overflow-hidden">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-8 w-20 shrink-0 rounded-full bg-muted" />
          ))}
        </div>
        <div className="flex gap-2">
          <div className="h-10 w-36 rounded-xl bg-muted" />
          <div className="h-10 w-64 rounded-xl bg-muted" />
        </div>
      </div>

      {/* 8-Card Portrait Grid Skeleton */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="overflow-hidden rounded-2xl border border-border bg-white"
          >
            <div className="aspect-[3/4] w-full bg-muted/60" />
            <div className="space-y-2.5 p-4">
              <div className="h-5 w-2/3 rounded-lg bg-muted" />
              <div className="h-4 w-1/2 rounded-lg bg-muted/70" />
              <div className="flex gap-1.5">
                <div className="h-5 w-16 rounded-full bg-accent" />
                <div className="h-5 w-14 rounded-full bg-accent" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}