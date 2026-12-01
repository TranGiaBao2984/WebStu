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
  BellRing,
  Images,
  CheckCircle2,
  Plus,
  CalendarDays,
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
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { vi } from "@/i18n/vi";

const ALBUM_STATUS_BADGE: Record<string, string> = vi.dashboard.dueAlbums.statuses;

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
    <div className="space-y-5">
      {/* Header gọn: Tiêu đề + Mốc ngày + Thao tác nhanh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
            {vi.dashboard.title}
          </h1>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:text-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0297DE]" />
            {vi.dashboard.todayBadge(formatDateVN(`${todayKey}T12:00:00+07:00`))}
          </span>
        </div>

        <Link
          href="/bookings/new"
          className={cn(
            buttonVariants({ size: "sm" }),
            "h-9 rounded-lg bg-[#0297DE] px-3.5 text-xs font-semibold text-white shadow-2xs hover:bg-[#0297DE]/90"
          )}
        >
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          {vi.dashboard.upcomingSessions.emptyCta}
        </Link>
      </div>

      {/* Bố cục 2 cột chính */}
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* CỘT TRÁI (7 cột): Điểm nhấn Doanh thu + 2 Chỉ số trong ngày + Danh sách vận hành */}
        <div className="space-y-5 lg:col-span-7">
          {/* Điểm nhấn duy nhất (#0297DE): Doanh thu tháng */}
          <Link href="/finance" className="group block">
            <div className="rounded-xl bg-[#0297DE] p-5 text-white shadow-sm transition-colors duration-150 group-hover:bg-[#0288c9] sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-white/85 sm:text-sm">
                    <span>{vi.dashboard.revenueCard.monthLabel(currentMonthLabel)}</span>
                    <span className="text-white/50">·</span>
                    <span className="underline-offset-2 group-hover:underline">
                      {vi.dashboard.revenueCard.viewDetailCta}
                    </span>
                  </div>
                  <p className="text-3xl font-extrabold leading-none tracking-tight tabular-nums text-white sm:text-[38px]">
                    {formatVND(report.delivered_sales)}
                  </p>
                </div>

                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
                  <Wallet className="h-5 w-5" />
                </div>
              </div>

              {/* 3 chỉ số tài chính ngăn bằng đường kẻ mảnh, không đóng hộp lồng nhau */}
              <div className="mt-5 grid grid-cols-3 divide-x divide-white/20 border-t border-white/20 pt-4">
                <div className="pr-3">
                  <p className="text-[11px] font-medium text-white/80">
                    {vi.dashboard.revenueCard.cashInLabel}
                  </p>
                  <p className="mt-1 text-sm font-bold tabular-nums text-white sm:text-base">
                    {formatVND(report.cash_in)}
                  </p>
                </div>

                <div className="px-3">
                  <p className="text-[11px] font-medium text-white/80">
                    {vi.dashboard.revenueCard.netProfitLabel}
                  </p>
                  <p className="mt-1 text-sm font-bold tabular-nums text-white sm:text-base">
                    {formatVND(report.net_profit ?? 0)}
                  </p>
                </div>

                <div className="pl-3">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] font-medium text-white/80">
                      {vi.dashboard.revenueCard.customerDebtLabel}
                    </p>
                    {report.customer_debt > 0 && (
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
                    )}
                  </div>
                  <p className="mt-1 text-sm font-bold tabular-nums text-white sm:text-base">
                    {formatVND(report.customer_debt)}
                  </p>
                </div>
              </div>
            </div>
          </Link>

          {/* 2 Chỉ số trong ngày: Nền phẳng tinh gọn, không ALL-CAPS, không footer thừa */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <Link
              href="/bookings/schedule"
              className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-white p-4 transition-colors hover:border-[#0297DE] sm:p-5"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  {vi.dashboard.kpi.todaySessionsTitle}
                </p>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-2xl font-extrabold leading-none tracking-tight tabular-nums text-foreground sm:text-3xl">
                    {todaySessionsCount}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {todaySessionsCount > 0
                      ? vi.dashboard.kpi.todaySessionsActiveDesc(todaySessionsCount)
                      : vi.dashboard.kpi.todaySessionsEmptyDesc}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-[#0297DE] transition-colors group-hover:bg-[#0297DE] group-hover:text-white">
                <CalendarCheck2 className="h-5 w-5" />
              </div>
            </Link>

            <Link
              href="/albums"
              className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-white p-4 transition-colors hover:border-[#0297DE] sm:p-5"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  {vi.dashboard.kpi.dueAlbumsTodayTitle}
                </p>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-2xl font-extrabold leading-none tracking-tight tabular-nums text-foreground sm:text-3xl">
                    {albumsDueTodayCount}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {vi.dashboard.kpi.retouchingWaitingDesc(albumsWaitingCount)}
                  </span>
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-[#0297DE] transition-colors group-hover:bg-[#0297DE] group-hover:text-white">
                <Images className="h-5 w-5" />
              </div>
            </Link>
          </div>

          {/* Ca chụp hôm nay & sắp tới: Danh sách phẳng phân tách bằng đường kẻ mảnh */}
          <Card className="rounded-xl border-border bg-white">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 px-5 py-3.5 sm:px-6">
              <CardTitle className="flex items-center gap-2 text-sm font-bold text-foreground sm:text-base">
                <CalendarClock className="h-4 w-4 text-[#0297DE]" />
                <span>{vi.dashboard.upcomingSessions.title}</span>
              </CardTitle>
              <Link
                href="/bookings/schedule"
                className="text-xs font-semibold text-[#0297DE] hover:underline"
              >
                {vi.dashboard.upcomingSessions.viewAllCta}
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              {upcomingSessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-5 py-9 text-center">
                  <p className="text-sm font-semibold text-foreground">
                    {vi.dashboard.upcomingSessions.emptyTitle}
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                    {vi.dashboard.upcomingSessions.emptyDesc}
                  </p>
                  <Link
                    href="/bookings/new"
                    className={cn(
                      buttonVariants({ size: "sm" }),
                      "mt-3.5 h-8 rounded-lg bg-[#0297DE] px-3.5 text-xs font-semibold text-white hover:bg-[#0297DE]/90"
                    )}
                  >
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    {vi.dashboard.upcomingSessions.emptyCta}
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-border/70">
                  {upcomingSessions.map((s) => {
                    const isToday = getDateKeyHCM(s.startIso) === todayKey;
                    return (
                      <Link
                        key={s.id}
                        href={`/bookings/${s.bookingId}`}
                        className={cn(
                          "group flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-muted/70 sm:px-6",
                          isToday && "border-l-2 border-l-[#0297DE] bg-accent/35"
                        )}
                      >
                        <div className="flex min-w-0 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                          {/* Cột giờ chụp cố định độ rộng */}
                          <div className="flex shrink-0 items-center gap-2 sm:w-32 sm:flex-col sm:items-start sm:gap-0.5">
                            <span className="text-xs font-bold tabular-nums text-[#0297DE] sm:text-sm">
                              {formatTimeVN(s.startIso)} – {formatTimeVN(s.endIso)}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {isToday && (
                                <Badge className="rounded bg-[#0297DE] px-1.5 py-0 text-[10px] font-semibold text-white">
                                  {vi.dashboard.upcomingSessions.todayBadge}
                                </Badge>
                              )}
                              <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                                {formatDateVN(s.startIso)}
                              </span>
                            </div>
                          </div>

                          {/* Thông tin buổi chụp */}
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-semibold text-foreground group-hover:text-[#0297DE]">
                                {s.bookingTitle}
                              </p>
                              <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                                {s.shortCode}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
                              <span>{vi.dashboard.upcomingSessions.clientPrefix(s.clientName)}</span>
                              {s.location && (
                                <span className="flex items-center gap-1 truncate">
                                  <MapPin className="h-3 w-3 shrink-0 text-[#0297DE]" />
                                  <span className="truncate">{s.location}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0297DE]" />
                      </Link>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Hạn giao ảnh & Hậu kỳ: Danh sách phẳng phân tách bằng đường kẻ mảnh */}
          <Card className="rounded-xl border-border bg-white">
            <CardHeader className="flex flex-row items-center justify-between border-b border-border/70 px-5 py-3.5 sm:px-6">
              <CardTitle className="flex items-center gap-2 text-sm font-bold text-foreground sm:text-base">
                <Images className="h-4 w-4 text-[#0297DE]" />
                <span>{vi.dashboard.dueAlbums.title}</span>
              </CardTitle>
              <Link
                href="/albums"
                className="text-xs font-semibold text-[#0297DE] hover:underline"
              >
                {vi.dashboard.dueAlbums.manageCta}
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              {dueAlbums.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-5 py-8 text-center">
                  <p className="text-sm font-semibold text-foreground">
                    {vi.dashboard.dueAlbums.emptyTitle}
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                    {vi.dashboard.dueAlbums.emptyDesc}
                  </p>
                  <Link
                    href="/albums"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "mt-3 h-8 rounded-lg border-border bg-white px-3.5 text-xs font-semibold text-[#0297DE] hover:border-[#0297DE] hover:bg-accent"
                    )}
                  >
                    {vi.dashboard.dueAlbums.emptyCta}
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-border/70">
                  {dueAlbums.map((al) => (
                    <Link
                      key={al.id}
                      href="/albums"
                      className={cn(
                        "flex items-center justify-between gap-3 px-5 py-3 text-xs transition-colors hover:bg-muted/70 sm:px-6",
                        al.isDueToday && "border-l-2 border-l-[#0297DE] bg-accent/35",
                        al.isOverdue && "border-l-2 border-l-amber-500 bg-amber-50/40"
                      )}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate text-sm font-semibold text-foreground">{al.title}</p>
                        <p className="text-muted-foreground">
                          {al.dueDate
                            ? vi.dashboard.dueAlbums.dueDatePrefix(formatDateVN(al.dueDate))
                            : vi.dashboard.dueAlbums.noDueDate}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          "shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold",
                          al.isDueToday && "border-[#0297DE] bg-[#0297DE] text-white",
                          al.isOverdue && "border-amber-400 bg-amber-100 text-amber-900",
                          !al.isDueToday &&
                            !al.isOverdue &&
                            "border-border bg-muted/60 text-foreground"
                        )}
                      >
                        {al.isDueToday
                          ? vi.dashboard.dueAlbums.dueTodayBadge
                          : al.isOverdue
                          ? vi.dashboard.dueAlbums.overdueBadge
                          : ALBUM_STATUS_BADGE[al.status] ?? al.status}
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* CỘT PHẢI (5 cột): Lịch tháng tương tác + Cần lưu ý / Trạng thái vận hành */}
        <div className="space-y-5 lg:col-span-5">
          {/* Lịch tháng tương tác */}
          <Card className="rounded-xl border-border bg-white">
            <CardContent className="p-5">
              <div className="mb-3.5 flex items-center justify-between">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                    {vi.dashboard.calendar.monthHeading(monthNum)}
                  </span>
                  <span className="text-sm font-medium tabular-nums text-muted-foreground">
                    {yearNum}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCalendarMonth((m) => shiftYearMonth(m, -1))}
                    aria-label={vi.dashboard.calendar.prevMonthAria}
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-white text-muted-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarMonth(todayKey.slice(0, 7));
                      setSelectedDayKey(todayKey);
                    }}
                    className="rounded-md border border-border bg-white px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
                  >
                    {vi.dashboard.calendar.todayBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarMonth((m) => shiftYearMonth(m, 1))}
                    aria-label={vi.dashboard.calendar.nextMonthAria}
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-white text-muted-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 border-b border-border pb-1.5 text-center text-[11px] font-semibold text-muted-foreground">
                {vi.dashboard.calendar.weekdays.map((wd) => (
                  <div key={wd}>{wd}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 border-l border-border">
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
                        "flex h-10 flex-col items-center justify-center border-b border-r border-border text-xs transition-colors cursor-pointer",
                        !cell.inCurrentMonth && "bg-muted/50 text-muted-foreground/40",
                        cell.inCurrentMonth && "bg-white text-foreground hover:bg-accent/60",
                        isSelected && "bg-accent ring-1 ring-inset ring-[#0297DE]"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-6 w-6 items-center justify-center rounded-full font-semibold tabular-nums",
                          cell.isToday && "bg-[#0297DE] text-white"
                        )}
                      >
                        {cell.dayNumber}
                      </span>
                      <div className="mt-0.5 flex h-1 items-center gap-1">
                        {hasSessions && (
                          <span
                            className="h-1 w-1 rounded-full bg-[#0297DE]"
                            title={vi.dashboard.calendar.sessionDotTitle}
                          />
                        )}
                        {hasDue && (
                          <span
                            className="h-1 w-1 rounded-full bg-[#38b2ec]"
                            title={vi.dashboard.calendar.dueDotTitle}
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
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0297DE]" />
                    {vi.dashboard.calendar.legendSession}
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#38b2ec]" />
                    {vi.dashboard.calendar.legendDue}
                  </span>
                </div>
                <span className="font-semibold text-foreground">
                  {vi.dashboard.calendar.selectedDayLabel(
                    formatDateVN(`${selectedDayKey}T12:00:00+07:00`)
                  )}
                </span>
              </div>

              <div className="mt-2 rounded-lg bg-muted/70 p-2.5 text-xs">
                {!selectedDayData ||
                (selectedDayData.sessions.length === 0 &&
                  selectedDayData.dueAlbums.length === 0) ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#0297DE]" />
                      <span>{vi.dashboard.calendar.emptyDayText}</span>
                    </span>
                    <Link
                      href="/bookings/new"
                      className="shrink-0 font-semibold text-[#0297DE] hover:underline"
                    >
                      + {vi.dashboard.calendar.quickBookDayCta}
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {selectedDayData.sessions.map((s) => (
                      <Link
                        key={s.id}
                        href={`/bookings/${s.bookingId}`}
                        className="flex items-center justify-between gap-2 rounded-md border border-border bg-white px-2.5 py-1.5 font-medium text-foreground transition-colors hover:border-[#0297DE] hover:text-[#0297DE]"
                      >
                        <span className="truncate">
                          <strong className="font-bold tabular-nums text-[#0297DE]">
                            {formatTimeVN(s.startIso)}
                          </strong>{" "}
                          · {s.title} ({s.clientName})
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                          {s.shortCode}
                        </span>
                      </Link>
                    ))}
                    {selectedDayData.dueAlbums.map((al) => (
                      <Link
                        key={al.id}
                        href="/albums"
                        className="flex items-center justify-between gap-2 rounded-md border border-[#0297DE]/25 bg-accent px-2.5 py-1.5 font-medium text-[#0277b3] transition-colors hover:bg-accent/80"
                      >
                        <span className="truncate">
                          {vi.dashboard.calendar.dueItemPrefix(al.title)}
                        </span>
                        <span className="shrink-0 text-[11px] font-semibold underline">
                          {vi.dashboard.calendar.openLinkLabel}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Cần lưu ý (Cảnh báo hổ phách rõ nét) hoặc Trạng thái ổn định (Nền tĩnh tiết chế) */}
          {actionItems.length > 0 ? (
            <div className="rounded-xl border border-amber-300/80 bg-amber-50/70 p-4 sm:p-5">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold text-amber-900 sm:text-sm">
                <BellRing className="h-4 w-4 text-amber-600" />
                <span>{vi.dashboard.statusCard.actionItemsHeading(actionItems.length)}</span>
              </div>
              <div className="space-y-2">
                {actionItems.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-center justify-between gap-2.5 rounded-lg border border-amber-200/80 bg-white px-3 py-2 text-xs transition-colors hover:border-amber-400"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">{item.title}</p>
                      <p className="truncate text-muted-foreground">{item.detail}</p>
                    </div>
                    <span className="shrink-0 rounded-md bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900">
                      {item.ctaLabel}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/70 p-4">
              <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#0297DE]" />
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-foreground sm:text-sm">
                  {vi.dashboard.statusCard.healthyTitle}
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {vi.dashboard.statusCard.healthyDesc}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}