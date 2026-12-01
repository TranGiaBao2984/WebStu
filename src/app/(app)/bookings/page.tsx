import { listBookings } from "@/features/bookings/queries";
import { listBookingDocuments } from "@/features/documents/queries";
import { BookingsListClient } from "@/components/bookings/bookings-list-client";
import { vi } from "@/i18n/vi";

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  const [{ status, q }, bookings, documents] = await Promise.all([
    searchParams,
    listBookings(),
    listBookingDocuments(),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {vi.bookings.title}
          </h1>
          <span className="inline-flex items-center rounded-full bg-accent px-3 py-0.5 text-xs font-bold tabular-nums text-[#0297DE]">
            {bookings.length}
          </span>
        </div>
        <p className="text-xs text-muted-foreground sm:text-sm">{vi.bookings.subtitle}</p>
      </div>

      <BookingsListClient
        initialBookings={bookings}
        activeStatus={status ?? "all"}
        initialSearch={q ?? ""}
        documents={documents}
      />
    </div>
  );
}
