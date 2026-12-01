"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, Calendar, Phone, Trash2, FileText, X } from "lucide-react";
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
import { cn } from "@/lib/utils";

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
  const [selectedStatus, setSelectedStatus] = useState(activeStatus || "all");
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

  // Đếm số lượng từng trạng thái (theo từ khóa tìm kiếm hiện tại) để hiển thị badge trực quan
  const statusCounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const counts: Record<string, number> = { all: 0 };
    for (const st of BOOKING_STATUSES) counts[st] = 0;

    for (const b of initialBookings) {
      if (q) {
        const matchesSearch =
          b.title.toLowerCase().includes(q) ||
          b.shortCode.toLowerCase().includes(q) ||
          b.code.toLowerCase().includes(q) ||
          b.clientName.toLowerCase().includes(q) ||
          (b.clientPhone ?? "").toLowerCase().includes(q);
        if (!matchesSearch) continue;
      }
      counts.all += 1;
      counts[b.status] = (counts[b.status] ?? 0) + 1;
    }
    return counts;
  }, [initialBookings, search]);

  // Lọc danh sách tức thì ngay trên Client (0ms network round-trip)
  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialBookings.filter((b) => {
      if (selectedStatus !== "all" && b.status !== selectedStatus) {
        return false;
      }
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.shortCode.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.clientName.toLowerCase().includes(q) ||
        (b.clientPhone ?? "").toLowerCase().includes(q)
      );
    });
  }, [initialBookings, search, selectedStatus]);

  const syncUrlParams = (nextStatus: string, nextSearch: string) => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (nextStatus && nextStatus !== "all") params.set("status", nextStatus);
    if (nextSearch.trim()) params.set("q", nextSearch.trim());
    const qs = params.toString();
    const nextUrl = qs ? `/bookings?${qs}` : "/bookings";
    window.history.replaceState(null, "", nextUrl);
  };

  const handleSelectStatus = (nextStatus: string) => {
    setSelectedStatus(nextStatus);
    syncUrlParams(nextStatus, search);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    syncUrlParams(selectedStatus, value);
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
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9 pr-9 bg-white"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder={vi.bookings.searchPlaceholder}
          />
          {search && (
            <button
              type="button"
              onClick={() => handleSearchChange("")}
              aria-label={vi.common.cancel}
              className="absolute right-2.5 top-2 flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <Link
          href="/bookings/new"
          className={cn(
            buttonVariants(),
            "bg-[#0297DE] text-white hover:bg-[#0297DE]/90"
          )}
        >
          <Plus className="mr-1.5 h-4 w-4" />
          {vi.bookings.newBooking}
        </Link>
      </div>

      {/* Thanh chuyển trạng thái phản hồi tức thì + bộ đếm */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => handleSelectStatus("all")}
          className={cn(
            "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer",
            selectedStatus === "all"
              ? "border-[#0297DE] bg-[#0297DE] text-white shadow-2xs"
              : "border-border bg-white text-foreground hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE]"
          )}
        >
          <span>{vi.common.all}</span>
          <span
            className={cn(
              "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
              selectedStatus === "all"
                ? "bg-white text-[#0297DE]"
                : "bg-muted text-muted-foreground"
            )}
          >
            {statusCounts.all}
          </span>
        </button>

        {BOOKING_STATUSES.map((st) => {
          const active = selectedStatus === st;
          const count = statusCounts[st] ?? 0;
          return (
            <button
              key={st}
              type="button"
              onClick={() => handleSelectStatus(st)}
              className={cn(
                "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer",
                active
                  ? "border-[#0297DE] bg-[#0297DE] text-white shadow-2xs"
                  : "border-border bg-white text-foreground hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE]"
              )}
            >
              <span>{vi.bookings.statuses[st]}</span>
              {count > 0 && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                    active
                      ? "bg-white text-[#0297DE]"
                      : "bg-accent text-[#0297DE]"
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {filteredBookings.length === 0 ? (
        <Card className="bg-white">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {vi.bookings.empty}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredBookings.map((b) => {
            const doc = docByBookingId.get(b.id);
            return (
              <Link key={b.id} href={`/bookings/${b.id}`} prefetch={true} className="block">
                <Card className="rounded-2xl border-border bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0297DE]/60 hover:shadow-sm">
                  <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#0297DE]">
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
                          <span className="inline-flex items-center gap-1 text-[#0297DE]">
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
                        <p className="text-sm font-bold tabular-nums">{formatVND(b.total_price)}</p>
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
                          <FileText className="h-4 w-4 text-[#0297DE]" />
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