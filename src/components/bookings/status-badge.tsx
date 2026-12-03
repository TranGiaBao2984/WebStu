import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { vi } from "@/i18n/vi";
import type { BookingStatusValue } from "@/features/bookings/schema";

const STATUS_STYLES: Record<
  BookingStatusValue,
  { badge: string; dot: string }
> = {
  pending: {
    badge: "bg-amber-100 text-amber-800 border-amber-200",
    dot: "bg-amber-600",
  },
  confirmed: {
    badge: "bg-sky-100 text-sky-800 border-sky-200",
    dot: "bg-sky-600",
  },
  shooting: {
    badge: "bg-purple-100 text-purple-800 border-purple-200",
    dot: "bg-purple-600",
  },
  selecting: {
    badge: "bg-indigo-100 text-indigo-800 border-indigo-200",
    dot: "bg-indigo-600",
  },
  selected: {
    badge: "bg-blue-100 text-blue-800 border-blue-200",
    dot: "bg-blue-600",
  },
  retouching: {
    badge: "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200",
    dot: "bg-fuchsia-600",
  },
  retouched: {
    badge: "bg-teal-100 text-teal-800 border-teal-200",
    dot: "bg-teal-600",
  },
  completed: {
    badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-600",
  },
  cancelled: {
    badge: "bg-rose-100 text-rose-800 border-rose-200",
    dot: "bg-rose-600",
  },
};

export function BookingStatusBadge({
  status,
  className,
}: {
  status: BookingStatusValue;
  className?: string;
}) {
  const style = STATUS_STYLES[status];

  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 rounded-lg px-2.5 py-0.5 text-xs font-semibold",
        style.badge,
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn("h-1.5 w-1.5 shrink-0 rounded-full", style.dot)}
      />
      {vi.bookings.statuses[status]}
    </Badge>
  );
}