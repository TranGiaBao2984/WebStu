"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, Calendar, Phone, Trash2, FileText } from "lucide-react";
import { BOOKING_STATUSES } from "@/features/bookings/schema";
import { deleteBookingAction } from "@/features/bookings/actions";
import { syncBookingDocumentAction } from "@/features/documents/actions";
import type { BookingListItem } from "@/features/bookings/queries";
import type { BookingDocumentRow } from "@/features/documents/queries";
import { BookingStatusBadge } from "./status-badge";
import { BookingDocumentModal } from "./booking-document-modal";
import { formatVND } from "@/lib/money";
import { formatDateTimeVN } from "@/lib/date";
import { vi } from "@/i18n/vi";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

export function BookingsListClient({
  initialBookings,
  activeStatus,
  initialSearch,
  documents = [],
}: {
  initialBookings: BookingListItem[];
  activeStatus: string;
  initialSearch: string;
  documents?: BookingDocumentRow[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [search, setSearch] = useState(initialSearch);
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const docByBookingId = useMemo(() => {
    const map = new Map<string, BookingDocumentRow>();
    for (const d of documents) {
      if (!map.has(d.booking_id)) {
        map.set(d.booking_id, d);
      }
    }
    return map;
  }, [documents]);

  const activePreviewDoc = useMemo(
    () => (previewDocId ? (documents.find((d) => d.id === previewDocId) ?? null) : null),
    [documents, previewDocId]
  );

  const navigateFilter = (status: string, q: string) => {
    const params = new URLSearchParams();
    if (status && status !== "all") params.set("status", status);
    if (q.trim()) params.set("q", q.trim());
    router.push(`/bookings?${params.toString()}`);
  };

  const handleDeleteBooking = async (e: React.MouseEvent, b: BookingListItem) => {
    e.preventDefault();
    e.stopPropagation();

    const confirmed = await confirm({
      title: vi.bookings.list.deleteConfirmTitle,
      description: vi.bookings.list.deleteConfirmDesc(b.shortCode, b.title),
      confirmText: vi.bookings.list.deleteConfirmBtn,
      variant: "destructive",
    });
    if (!confirmed) return;

    startTransition(async () => {
      const res = await deleteBookingAction(b.id);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        toast.success(vi.bookings.deleted);
        router.refresh();
      }
    });
  };

  const handleSyncPreviewDoc = () => {
    if (!activePreviewDoc) return;
    startTransition(async () => {
      const res = await syncBookingDocumentAction(
        activePreviewDoc.id,
        activePreviewDoc.booking_id
      );
      if (!res.ok) {
        toast.error(res.message);
      } else {
        toast.success(vi.documents.syncedToast(activePreviewDoc.code));
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigateFilter(activeStatus, search);
          }}
          className="flex flex-1 gap-2 sm:max-w-md"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={vi.bookings.searchPlaceholder}
            />
          </div>
          <Button type="submit" variant="secondary">
            {vi.bookings.list.searchBtn}
          </Button>
        </form>

        <Link href="/bookings/new" className={buttonVariants()}>
          <Plus className="mr-1.5 h-4 w-4" />
          {vi.bookings.newBooking}
        </Link>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <Button
          type="button"
          size="sm"
          variant={activeStatus === "all" ? "default" : "outline"}
          onClick={() => navigateFilter("all", search)}
        >
          {vi.common.all}
        </Button>
        {BOOKING_STATUSES.map((st) => (
          <Button
            key={st}
            type="button"
            size="sm"
            variant={activeStatus === st ? "default" : "outline"}
            onClick={() => navigateFilter(st, search)}
          >
            {vi.bookings.statuses[st]}
          </Button>
        ))}
      </div>

      {initialBookings.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {vi.bookings.empty}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {initialBookings.map((b) => {
            const doc = docByBookingId.get(b.id);
            return (
              <Link key={b.id} href={`/bookings/${b.id}`} className="block">
                <Card className="transition-all hover:border-primary/50 hover:shadow-sm">
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {b.shortCode}
                        </span>
                        <BookingStatusBadge status={b.status} />
                        <span className="font-semibold">{b.title}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">{b.clientName}</span>
                        {b.clientPhone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {b.clientPhone}
                          </span>
                        )}
                        {b.nextSessionStart && (
                          <span className="inline-flex items-center gap-1 text-primary">
                            <Calendar className="h-3 w-3" />
                            {formatDateTimeVN(b.nextSessionStart)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t pt-2.5 sm:border-t-0 sm:pt-0 sm:text-right">
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {vi.bookings.list.paidAmount(formatVND(b.paid), b.paidPercent)}
                        </p>
                        <p className="text-sm font-bold">{formatVND(b.total_price)}</p>
                      </div>
                      <div className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium">
                        {vi.bookings.list.remainingAmount(formatVND(b.remaining))}
                      </div>
                      {doc && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setPreviewDocId(doc.id);
                          }}
                          aria-label={vi.bookings.list.viewDocAria}
                          title={vi.bookings.list.viewDocTitle(doc.code)}
                        >
                          <FileText className="h-4 w-4 text-primary" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={isPending}
                        onClick={(e) => handleDeleteBooking(e, b)}
                        aria-label={vi.bookings.list.deleteAria}
                        title={vi.bookings.list.deleteAria}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {activePreviewDoc && (
        <BookingDocumentModal
          document={activePreviewDoc}
          isPending={isPending}
          onSync={handleSyncPreviewDoc}
          onClose={() => setPreviewDocId(null)}
        />
      )}
    </div>
  );
}