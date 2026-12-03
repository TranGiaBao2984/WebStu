"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, Calendar, Phone, Trash2, FileText, X, CalendarCheck2 } from "lucide-react";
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

const PAGE_BATCH_SIZE = 30;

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
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const [selectedStatus, setSelectedStatus] = useState(activeStatus || "all");
  const [search, setSearch] = useState(initialSearch);
  const deferredSearch = useDeferredValue(search);
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);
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

  // Đếm số lượng từng trạng thái theo từ khóa tìm kiếm hiện tại
  const statusCounts = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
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
  }, [initialBookings, deferredSearch]);

  // Lọc danh sách tức thì ngay trên Client
  const filteredBookings = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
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
  }, [initialBookings, deferredSearch, selectedStatus]);

  const visibleBookings = useMemo(
    () => filteredBookings.slice(0, visibleCount),
    [filteredBookings, visibleCount]
  );

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || visibleCount >= filteredBookings.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(filteredBookings.length, prev + PAGE_BATCH_SIZE));
        }
      },
      { rootMargin: "320px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [filteredBookings.length, visibleCount]);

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
    setVisibleCount(PAGE_BATCH_SIZE);
    syncUrlParams(nextStatus, search);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setVisibleCount(PAGE_BATCH_SIZE);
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
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-10 rounded-xl border-border bg-white pl-9 pr-9"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder={vi.bookings.searchPlaceholder}
          />
          {search && (
            <button
              type="button"
              onClick={() => handleSearchChange("")}
              aria-label={vi.common.cancel}
              className="absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <Link
          href="/bookings/new"
          className={cn(
            buttonVariants(),
            "h-10 rounded-xl bg-[#0297DE] px-4 text-white hover:bg-[#0297DE]/90"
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
        <Card className="rounded-2xl border-border bg-white">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-[#0297DE]">
              <CalendarCheck2 className="h-5 w-5" />
            </div>
            <p className="max-w-md text-sm text-muted-foreground">{vi.bookings.empty}</p>
            {initialBookings.length === 0 ? (
              <Link
                href="/bookings/new"
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "mt-1 rounded-xl bg-[#0297DE] text-xs font-semibold text-white hover:bg-[#0297DE]/90"
                )}
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                {vi.bookings.newBooking}
              </Link>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setSelectedStatus("all");
                  setSearch("");
                  syncUrlParams("all", "");
                }}
                className="mt-1 rounded-xl bg-white text-xs font-semibold"
              >
                Đặt lại bộ lọc
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-3">
            {visibleBookings.map((b) => {
              const doc = docByBookingId.get(b.id);
              return (
                <Link key={b.id} href={`/bookings/${b.id}`} prefetch={true} className="block">
                  <Card className="rounded-2xl border-border bg-white transition-colors duration-150 hover:border-[#0297DE]/60">
                    <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-[#0297DE]">
                            {b.shortCode}
                          </span>
                          <BookingStatusBadge status={b.status} />
                          <span className="font-semibold text-foreground">{b.title}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">{b.clientName}</span>
                          {b.clientPhone && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Phone className="h-3 w-3" />
                              {b.clientPhone}
                            </span>
                          )}
                          {b.nextSessionStart && (
                            <span className="inline-flex items-center gap-1 tabular-nums text-[#0297DE]">
                              <Calendar className="h-3 w-3" />
                              {formatDateTimeVN(b.nextSessionStart)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 border-t border-border pt-2.5 sm:border-t-0 sm:pt-0 sm:text-right">
                        <div>
                          <p className="text-xs tabular-nums text-muted-foreground">
                            {vi.bookings.list.paidAmount(formatVND(b.paid), b.paidPercent)}
                          </p>
                          <p className="text-sm font-bold tabular-nums text-foreground">
                            {formatVND(b.total_price)}
                          </p>
                        </div>
                        <div className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium tabular-nums">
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

          {visibleCount < filteredBookings.length && (
            <div ref={loadMoreRef} className="flex justify-center pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setVisibleCount((prev) =>
                    Math.min(filteredBookings.length, prev + PAGE_BATCH_SIZE)
                  )
                }
                className="rounded-xl bg-white text-xs font-semibold text-[#0297DE] hover:bg-accent"
              >
                Hiển thị thêm ({filteredBookings.length - visibleCount} lịch hẹn)
              </Button>
            </div>
          )}
        </>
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