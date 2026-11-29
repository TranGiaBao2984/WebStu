export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <div className="h-8 w-40 rounded-lg bg-muted" />
          <div className="h-4 w-64 rounded-md bg-muted" />
        </div>
        <div className="h-8 w-40 rounded-lg border border-border bg-white" />
      </div>

      {/* 12-Column Grid Skeleton */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column (7 cols) */}
        <div className="space-y-6 lg:col-span-7">
          {/* Hero Revenue Card Skeleton */}
          <div className="rounded-2xl bg-[#0297DE]/15 p-6 sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-3">
                <div className="h-4 w-44 rounded-md bg-[#0297DE]/20" />
                <div className="h-10 w-56 rounded-lg bg-[#0297DE]/25" />
              </div>
              <div className="h-12 w-12 rounded-xl bg-white/80" />
            </div>

            <div className="mt-6 grid grid-cols-1 gap-2.5 border-t border-[#0297DE]/15 pt-4 sm:grid-cols-3 sm:gap-3">
              <div className="h-14 rounded-xl bg-white/70" />
              <div className="h-14 rounded-xl bg-white/70" />
              <div className="h-14 rounded-xl bg-white/70" />
            </div>
          </div>

          {/* 2 KPI Cards Skeleton */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="rounded-xl border border-border bg-white p-5 sm:p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2.5">
                    <div className="h-3.5 w-28 rounded-md bg-muted" />
                    <div className="h-9 w-16 rounded-lg bg-muted" />
                  </div>
                  <div className="h-11 w-11 rounded-xl bg-accent" />
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3">
                  <div className="h-3.5 w-36 rounded-md bg-muted" />
                  <div className="h-3.5 w-16 rounded-md bg-accent" />
                </div>
              </div>
            ))}
          </div>

          {/* Upcoming Sessions Card Skeleton */}
          <div className="rounded-xl border border-border bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="h-5 w-48 rounded-md bg-muted" />
              <div className="h-3.5 w-16 rounded-md bg-accent" />
            </div>
            <div className="space-y-3">
              {[0, 1, 2].map((row) => (
                <div
                  key={row}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-32 rounded-lg border border-border bg-white" />
                    <div className="space-y-2">
                      <div className="h-4 w-44 rounded-md bg-muted" />
                      <div className="h-3 w-32 rounded-md bg-muted" />
                    </div>
                  </div>
                  <div className="h-4 w-14 rounded-md bg-accent" />
                </div>
              ))}
            </div>
          </div>

          {/* Due Albums Card Skeleton */}
          <div className="rounded-xl border border-border bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="h-5 w-44 rounded-md bg-muted" />
              <div className="h-3.5 w-20 rounded-md bg-accent" />
            </div>
            <div className="space-y-2.5">
              {[0, 1].map((row) => (
                <div
                  key={row}
                  className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3.5"
                >
                  <div className="space-y-1.5">
                    <div className="h-4 w-40 rounded-md bg-muted" />
                    <div className="h-3 w-28 rounded-md bg-muted" />
                  </div>
                  <div className="h-6 w-20 rounded-md bg-white" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column (5 cols) */}
        <div className="space-y-6 lg:col-span-5">
          {/* Calendar Skeleton */}
          <div className="rounded-xl border border-border bg-white p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="h-7 w-36 rounded-lg bg-muted" />
              <div className="flex gap-1">
                <div className="h-8 w-8 rounded-lg bg-muted" />
                <div className="h-8 w-16 rounded-lg bg-muted" />
                <div className="h-8 w-8 rounded-lg bg-muted" />
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: 35 }).map((_, i) => (
                <div key={i} className="h-10 rounded-md bg-muted/60" />
              ))}
            </div>
            <div className="mt-4 h-12 rounded-xl bg-muted/70" />
          </div>

          {/* Status Card Skeleton */}
          <div className="rounded-xl bg-[#0297DE]/15 p-5 sm:p-6">
            <div className="h-3.5 w-32 rounded-md bg-[#0297DE]/20" />
            <div className="mt-2.5 h-5 w-60 rounded-md bg-[#0297DE]/25" />
            <div className="mt-2 h-3.5 w-full rounded-md bg-[#0297DE]/15" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DashboardLoading() {
  return <DashboardSkeleton />;
}