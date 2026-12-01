export function DashboardSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <div className="h-7 w-44 rounded-lg bg-muted" />
          <div className="h-4 w-36 rounded-md bg-muted" />
        </div>
        <div className="h-9 w-32 rounded-lg bg-muted" />
      </div>

      {/* 12-Column Grid Skeleton */}
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Column (7 cols) */}
        <div className="space-y-5 lg:col-span-7">
          {/* Hero Revenue Card Skeleton */}
          <div className="rounded-xl bg-[#0297DE]/15 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2.5">
                <div className="h-4 w-48 rounded-md bg-[#0297DE]/20" />
                <div className="h-9 w-52 rounded-lg bg-[#0297DE]/25" />
              </div>
              <div className="h-10 w-10 rounded-lg bg-white/80" />
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[#0297DE]/15 pt-4">
              <div className="h-10 rounded-md bg-white/60" />
              <div className="h-10 rounded-md bg-white/60" />
              <div className="h-10 rounded-md bg-white/60" />
            </div>
          </div>

          {/* 2 Compact KPI Skeletons */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-xl border border-border bg-white p-4 sm:p-5"
              >
                <div className="space-y-2">
                  <div className="h-3.5 w-28 rounded-md bg-muted" />
                  <div className="h-7 w-36 rounded-md bg-muted" />
                </div>
                <div className="h-10 w-10 rounded-lg bg-accent" />
              </div>
            ))}
          </div>

          {/* Upcoming Sessions List Skeleton */}
          <div className="rounded-xl border border-border bg-white">
            <div className="flex items-center justify-between border-b border-border/70 px-5 py-3.5 sm:px-6">
              <div className="h-4 w-44 rounded-md bg-muted" />
              <div className="h-3.5 w-16 rounded-md bg-accent" />
            </div>
            <div className="divide-y divide-border/70">
              {[0, 1, 2].map((row) => (
                <div key={row} className="flex items-center justify-between px-5 py-3.5 sm:px-6">
                  <div className="flex items-center gap-4">
                    <div className="h-9 w-28 rounded-md bg-muted" />
                    <div className="space-y-1.5">
                      <div className="h-4 w-44 rounded-md bg-muted" />
                      <div className="h-3 w-32 rounded-md bg-muted" />
                    </div>
                  </div>
                  <div className="h-4 w-4 rounded bg-muted" />
                </div>
              ))}
            </div>
          </div>

          {/* Due Albums List Skeleton */}
          <div className="rounded-xl border border-border bg-white">
            <div className="flex items-center justify-between border-b border-border/70 px-5 py-3.5 sm:px-6">
              <div className="h-4 w-40 rounded-md bg-muted" />
              <div className="h-3.5 w-20 rounded-md bg-accent" />
            </div>
            <div className="divide-y divide-border/70">
              {[0, 1].map((row) => (
                <div key={row} className="flex items-center justify-between px-5 py-3 sm:px-6">
                  <div className="space-y-1.5">
                    <div className="h-4 w-40 rounded-md bg-muted" />
                    <div className="h-3 w-28 rounded-md bg-muted" />
                  </div>
                  <div className="h-5 w-20 rounded-md bg-muted" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column (5 cols) */}
        <div className="space-y-5 lg:col-span-5">
          {/* Calendar Skeleton */}
          <div className="rounded-xl border border-border bg-white p-5">
            <div className="mb-3.5 flex items-center justify-between">
              <div className="h-6 w-32 rounded-md bg-muted" />
              <div className="flex gap-1">
                <div className="h-7 w-7 rounded-md bg-muted" />
                <div className="h-7 w-14 rounded-md bg-muted" />
                <div className="h-7 w-7 rounded-md bg-muted" />
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: 35 }).map((_, i) => (
                <div key={i} className="h-9 rounded bg-muted/60" />
              ))}
            </div>
            <div className="mt-3 h-10 rounded-lg bg-muted/70" />
          </div>

          {/* Quiet Status Skeleton */}
          <div className="rounded-xl border border-border bg-muted/70 p-4">
            <div className="h-4 w-56 rounded-md bg-muted" />
            <div className="mt-1.5 h-3.5 w-full rounded-md bg-muted" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DashboardLoading() {
  return <DashboardSkeleton />;
}