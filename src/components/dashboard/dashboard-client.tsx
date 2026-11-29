"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Wallet,
  CalendarCheck2,
  CalendarClock,
  MapPin,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  BellRing,
  Images,
  Sparkles,
} from "lucide-react";
import type {
  DashboardUpcomingSession,
  DashboardAlbumDueItem,
  DashboardCalendarDayItem,
  DashboardActionItem,
} from "@/features/dashboard/queries";
import type { FinanceMonthReport } from "@/features/finance/queries";
import { formatVND } from "@/lib/money";
import {
  formatDateVN,
  formatTimeVN,
  getDateKeyHCM,
  getMonthGridHCM,
  shiftYearMonth,
} from "@/lib/date";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const ALBUM_STATUS_BADGE: Record<string, string> = {
  draft: "Bản nháp",
  awaiting_client: "Chờ khách chọn",
  client_selecting: "Khách đang chọn",
  client_done: "Đã chốt ảnh",
  retouching: "Đang retouch",
  ready: "Sẵn sàng giao",
  delivered: "Đã bàn giao",
};

const WEEKDAY_SHORT = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export function DashboardClient({
  currentMonthLabel,
  todayKey,
  report,
  todaySessionsCount,
  albumsDueTodayCount,
  albumsWaitingCount,
  upcomingSessions,
  dueAlbums,
  calendarDays,
  actionItems,
}: {
  currentMonthLabel: string;
  todayKey: string;
  report: Pick<FinanceMonthReport, "delivered_sales" | "cash_in" | "customer_debt" | "net_profit">;
  todaySessionsCount: number;
  albumsDueTodayCount: number;
  albumsWaitingCount: number;
  upcomingSessions: DashboardUpcomingSession[];
  dueAlbums: DashboardAlbumDueItem[];
  calendarDays: Record<string, DashboardCalendarDayItem>;
  actionItems: DashboardActionItem[];
}) {
  const [calendarMonth, setCalendarMonth] = useState(todayKey.slice(0, 7));
  const [selectedDayKey, setSelectedDayKey] = useState(todayKey);

  const monthCells = useMemo(() => getMonthGridHCM(calendarMonth), [calendarMonth]);
  const selectedDayData = calendarDays[selectedDayKey];

  const monthNum = calendarMonth.slice(5, 7);
  const yearNum = calendarMonth.slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Tổng quan
        </h1>
        <span className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground shadow-2xs">
          <span className="h-2 w-2 rounded-full bg-primary" />
          Hôm nay: {formatDateVN(`${todayKey}T12:00:00+07:00`)}
        </span>
      </div>

      {/* Bố cục 2 cột chính */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* CỘT TRÁI (7 cột): Hero Doanh thu + 2 Thẻ KPI + Ca chụp hôm nay & sắp tới + Hạn giao ảnh & Hậu kỳ */}
        <div className="space-y-5 lg:col-span-7">
          {/* Thẻ Hero Tổng doanh thu tháng */}
          <Link href="/finance" className="block group">
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-blue-600 to-blue-700 p-6 text-white shadow-sm transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md sm:p-7">
              <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-xl" />

              <div className="relative flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-sm font-medium text-white/85">
                    Tổng doanh thu tháng {currentMonthLabel}
                  </p>
                  <p className="text-3xl font-extrabold tracking-tight tabular-nums text-white sm:text-4xl">
                    {formatVND(report.delivered_sales)}
                  </p>
                </div>

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white backdrop-blur-xs">
                  <Wallet className="h-6 w-6" />
                </div>
              </div>

              <div className="relative mt-5 flex flex-wrap items-center gap-x-6 gap-y-1.5 border-t border-white/20 pt-3.5 text-xs text-white/85 tabular-nums">
                <span>
                  Thực thu tháng:{" "}
                  <strong className="font-semibold text-white">
                    {formatVND(report.cash_in)}
                  </strong>
                </span>
                <span>
                  Lợi nhuận ròng:{" "}
                  <strong className="font-semibold text-white">
                    {formatVND(report.net_profit ?? 0)}
                  </strong>
                </span>
                <span>
                  Khách còn nợ:{" "}
                  <strong className="font-semibold text-white">
                    {formatVND(report.customer_debt)}
                  </strong>
                </span>
              </div>
            </div>
          </Link>

          {/* 2 Thẻ KPI: Lịch chụp hôm nay & Hạn giao ảnh hôm nay */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Link href="/bookings/schedule" className="block group">
              <Card className="h-full rounded-xl border-border bg-card transition-all group-hover:-translate-y-0.5 group-hover:border-primary/40">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">
                        Lịch chụp hôm nay
                      </p>
                      <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-foreground sm:text-4xl">
                        {todaySessionsCount}
                      </p>
                    </div>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                      <CalendarCheck2 className="h-5 w-5" />
                    </div>
                  </div>
                  <p className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {todaySessionsCount > 0
                        ? `${todaySessionsCount} ca chụp diễn ra trong ngày`
                        : "Không có lịch chụp hôm nay"}
                    </span>
                    <span className="font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                      Xem lịch →
                    </span>
                  </p>
                </CardContent>
              </Card>
            </Link>

            <Link href="/albums" className="block group">
              <Card className="h-full rounded-xl border-border bg-card transition-all group-hover:-translate-y-0.5 group-hover:border-primary/40">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">
                        Hạn giao ảnh hôm nay
                      </p>
                      <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-foreground sm:text-4xl">
                        {albumsDueTodayCount}
                      </p>
                    </div>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                      <Images className="h-5 w-5" />
                    </div>
                  </div>
                  <p className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span>Đang xử lý hậu kỳ: {albumsWaitingCount} album</span>
                    <span className="font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                      Mở album →
                    </span>
                  </p>
                </CardContent>
              </Card>
            </Link>
          </div>

          {/* Ca chụp hôm nay & sắp tới */}
          <Card className="rounded-xl border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between p-5 pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-foreground">
                <CalendarClock className="h-4 w-4 text-primary" />
                <span>Ca chụp hôm nay & sắp tới</span>
              </CardTitle>
              <Link
                href="/bookings/schedule"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Xem tất cả
              </Link>
            </CardHeader>
            <CardContent className="p-5 pt-1">
              {upcomingSessions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-muted/50 py-10 text-center text-xs text-muted-foreground">
                  Chưa có ca chụp nào sắp tới.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {upcomingSessions.map((s) => {
                    const isToday = getDateKeyHCM(s.startIso) === todayKey;
                    return (
                      <Link
                        key={s.id}
                        href={`/bookings/${s.bookingId}`}
                        className={cn(
                          "flex flex-col gap-1.5 rounded-lg border p-3.5 transition-colors hover:border-primary/40 sm:flex-row sm:items-center sm:justify-between",
                          isToday
                            ? "border-primary/30 bg-accent/60"
                            : "border-border bg-muted/30 hover:bg-muted/60"
                        )}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {isToday && (
                              <Badge className="rounded-md bg-primary px-2 py-0 text-[10px] text-primary-foreground">
                                Hôm nay
                              </Badge>
                            )}
                            <span className="font-semibold text-accent-foreground tabular-nums">
                              {formatDateVN(s.startIso)} • {formatTimeVN(s.startIso)} –{" "}
                              {formatTimeVN(s.endIso)}
                            </span>
                            <span className="font-mono text-muted-foreground">{s.shortCode}</span>
                          </div>

                          <p className="truncate text-sm font-bold text-foreground">
                            {s.bookingTitle}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                            <span>Khách: {s.clientName}</span>
                            {s.location && (
                              <span className="flex items-center gap-1 truncate">
                                <MapPin className="h-3 w-3 shrink-0 text-primary" />
                                <span className="truncate">{s.location}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">
                          Chi tiết
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Hạn giao ảnh & Hậu kỳ (đặt ngay dưới Ca chụp hôm nay & sắp tới) */}
          <Card className="rounded-xl border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between p-5 pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-foreground">
                <Images className="h-4 w-4 text-primary" />
                <span>Hạn giao ảnh & Hậu kỳ</span>
              </CardTitle>
              <Link
                href="/albums"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Quản lý album
              </Link>
            </CardHeader>
            <CardContent className="p-5 pt-1">
              {dueAlbums.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-muted/50 py-8 text-center text-xs text-muted-foreground">
                  Tất cả album đã được bàn giao đúng hạn.
                </div>
              ) : (
                <div className="space-y-2">
                  {dueAlbums.map((al) => (
                    <Link
                      key={al.id}
                      href="/albums"
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-lg border p-3.5 text-xs transition-colors hover:border-primary/40",
                        al.isDueToday
                          ? "border-primary/30 bg-accent/60"
                          : al.isOverdue
                          ? "border-amber-300 bg-amber-50/70"
                          : "border-border bg-muted/30 hover:bg-muted/60"
                      )}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate font-bold text-foreground">{al.title}</p>
                        <p className="text-muted-foreground">
                          {al.dueDate
                            ? `Hạn giao: ${formatDateVN(al.dueDate)}`
                            : "Chưa đặt ngày hẹn giao"}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          "shrink-0 text-[11px]",
                          al.isDueToday && "border-primary bg-primary text-primary-foreground",
                          al.isOverdue && "border-amber-400 bg-amber-100 text-amber-900",
                          !al.isDueToday && !al.isOverdue && "border-border bg-card text-foreground"
                        )}
                      >
                        {al.isDueToday
                          ? "Giao hôm nay"
                          : al.isOverdue
                          ? "Quá hạn"
                          : ALBUM_STATUS_BADGE[al.status] ?? al.status}
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* CỘT PHẢI (5 cột): Lịch tháng tương tác + Trạng thái vận hành */}
        <div className="space-y-5 lg:col-span-5">
          {/* Lịch tháng tương tác */}
          <Card className="rounded-xl border-border bg-card">
            <CardContent className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <span className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                    THÁNG {monthNum}
                  </span>
                  <span className="ml-2 text-base font-medium text-muted-foreground sm:text-lg">
                    {yearNum}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCalendarMonth((m) => shiftYearMonth(m, -1))}
                    aria-label="Tháng trước"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarMonth(todayKey.slice(0, 7));
                      setSelectedDayKey(todayKey);
                    }}
                    className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
                  >
                    Hôm nay
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarMonth((m) => shiftYearMonth(m, 1))}
                    aria-label="Tháng sau"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 border-b border-border pb-2 text-center text-[11px] font-bold tracking-wider text-muted-foreground">
                {WEEKDAY_SHORT.map((wd) => (
                  <div key={wd}>{wd}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 border-l border-border/70">
                {monthCells.map((cell) => {
                  const info = calendarDays[cell.dateKey];
                  const hasSessions = (info?.sessions.length ?? 0) > 0;
                  const hasDue = (info?.dueAlbums.length ?? 0) > 0;
                  const isSelected = cell.dateKey === selectedDayKey;

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => setSelectedDayKey(cell.dateKey)}
                      className={cn(
                        "flex h-11 flex-col items-center justify-center border-b border-r border-border/70 text-xs transition-colors cursor-pointer",
                        !cell.inCurrentMonth && "bg-muted/40 text-muted-foreground/40",
                        cell.inCurrentMonth && "text-foreground hover:bg-muted/70",
                        isSelected && "bg-accent ring-1 ring-inset ring-primary"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-6 w-6 items-center justify-center rounded-full font-semibold tabular-nums",
                          cell.isToday && "bg-primary text-primary-foreground shadow-2xs"
                        )}
                      >
                        {cell.dayNumber}
                      </span>
                      <div className="mt-0.5 flex h-1.5 items-center gap-1">
                        {hasSessions && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-primary"
                            title="Có lịch chụp"
                          />
                        )}
                        {hasDue && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-amber-500"
                            title="Hạn giao ảnh"
                          />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Chú thích & Chi tiết ngày đang chọn */}
              <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-primary" />
                    Lịch chụp
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    Hạn giao ảnh
                  </span>
                </div>
                <span className="font-medium text-foreground">
                  Ngày {formatDateVN(`${selectedDayKey}T12:00:00+07:00`)}
                </span>
              </div>

              <div className="mt-2.5 rounded-lg bg-muted/60 p-3 text-xs">
                {!selectedDayData ||
                (selectedDayData.sessions.length === 0 &&
                  selectedDayData.dueAlbums.length === 0) ? (
                  <p className="text-muted-foreground">
                    Không có lịch chụp hay hạn giao ảnh vào ngày này.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedDayData.sessions.map((s) => (
                      <Link
                        key={s.id}
                        href={`/bookings/${s.bookingId}`}
                        className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-card px-2.5 py-1.5 font-medium text-foreground hover:border-primary/40 hover:text-primary"
                      >
                        <span className="truncate">
                          📷 {formatTimeVN(s.startIso)} • {s.title} ({s.clientName})
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-primary">
                          {s.shortCode}
                        </span>
                      </Link>
                    ))}
                    {selectedDayData.dueAlbums.map((al) => (
                      <Link
                        key={al.id}
                        href="/albums"
                        className="flex items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50/80 px-2.5 py-1.5 font-medium text-amber-950 hover:bg-amber-100/80"
                      >
                        <span className="truncate">🖼️ Hạn giao: {al.title}</span>
                        <span className="shrink-0 text-[11px] font-semibold underline">Mở</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Thẻ Trạng thái vận hành / Cần lưu ý */}
          {actionItems.length > 0 ? (
            <div className="rounded-xl bg-slate-900 p-5 text-white shadow-sm">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/90">
                <BellRing className="h-4 w-4 text-blue-400" />
                <span>Cần lưu ý ({actionItems.length})</span>
              </div>
              <div className="space-y-2">
                {actionItems.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs transition-colors hover:bg-white/15"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{item.title}</p>
                      <p className="truncate text-slate-300">{item.detail}</p>
                    </div>
                    <span className="shrink-0 rounded-md bg-primary px-2.5 py-1 text-[11px] font-semibold text-white">
                      {item.ctaLabel}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-900 p-5 text-white shadow-sm">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-400">
                <Sparkles className="h-4 w-4" />
                <span>Trạng thái vận hành</span>
              </div>
              <p className="mt-1.5 text-base font-bold text-white">
                Mọi lịch chụp & công nợ đều ổn định
              </p>
              <p className="mt-1 text-xs text-slate-300">
                Không có album quá hạn hay công nợ tồn đọng cần xử lý gấp.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}