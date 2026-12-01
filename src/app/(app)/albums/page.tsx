import { listAlbums } from "@/features/albums/queries";
import { listBookings } from "@/features/bookings/queries";
import { AlbumsClient } from "@/components/albums/albums-client";
import { vi } from "@/i18n/vi";

export default async function AlbumsPage() {
  const [albums, bookings] = await Promise.all([listAlbums(), listBookings()]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {vi.nav.albums}
          </h1>
          <span className="inline-flex items-center rounded-full bg-accent px-3 py-0.5 text-xs font-bold tabular-nums text-[#0297DE]">
            {albums.length}
          </span>
        </div>
        <p className="text-xs text-muted-foreground sm:text-sm">
          {vi.albums.subtitle}
        </p>
      </div>

      <AlbumsClient albums={albums} bookings={bookings} />
    </div>
  );
}
