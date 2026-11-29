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
  Plus,
  CheckCircle2,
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
    <div className="space-y-6">
      {/* Tiêu đề trang & Mốc thời gian hiện tại */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {vi.dashboard.title}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {vi.dashboard.subtitle}
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-lg border border-border bg-white px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-2xs">
          <span className="h-2 w-2 rounded-full bg-[#0297DE]" />
          {vi.dashboard.todayBadge(formatDateVN(`${todayKey}T12:00:00+07:00`))}
        </span>
      </div>

      {/* Bố cục 2 cột chính */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* CỘT TRÁI (7 cột): Hero Doanh thu + 2 Thẻ KPI + Ca chụp hôm nay & sắp tới + Hạn giao ảnh & Hậu kỳ */}
        <div className="space-y-6 lg:col-span-7">
          {/* Thẻ Hero Tổng doanh thu tháng (#0297DE & #FFFFFF) */}
          <Link href="/finance" className="block group">
            <div className="relative overflow-hidden rounded-2xl bg-[#0297DE] p-6 text-white shadow-sm transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md sm:p-7">
              <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-2xl" />

              <div className="relative flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-white/90 sm:text-sm sm:normal-case sm:tracking-normal">
                      {vi.dashboard.revenueCard.monthLabel(currentMonthLabel)}
                    </p>
                  </div>
                  <p className="text-3xl font-extrabold leading-none tracking-tight tabular-nums text-white sm:text-4xl lg:text-[40px]">
                    {formatVND(report.delivered_sales)}
                  </p>
                </div>

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-[#0297DE] shadow-2xs">
                  <Wallet className="h-6 w-6" />
                </div>
              </div>

              {/* 3 chỉ số tài chính phụ tách khối rõ ràng */}
              <div className="relative mt-6 grid grid-cols-1 gap-2.5 border-t border-white/25 pt-4 sm:grid-cols-3 sm:gap-3">
                <div className="rounded-xl bg-white/15 px-3.5 py-2.5">
                  <p className="text-[11px] font-medium text-white/85">
                    {vi.dashboard.revenueCard.cashInLabel}
                  </p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-white sm:text-base">
                    {formatVND(report.cash_in)}
                  </p>
                </div>

                <div className="rounded-xl bg-white/15 px-3.5 py-2.5">
                  <p className="text-[11px] font-medium text-white/85">
                    {vi.dashboard.revenueCard.netProfitLabel}
                  </p>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-white sm:text-base">
                    {formatVND(report.net_profit ?? 0)}
                  </p>
                </div>

                <div className="rounded-xl bg-white/15 px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-[11px] font-medium text-white/85">
                      {vi.dashboard.revenueCard.customerDebtLabel}
                    </p>
                    {report.customer_debt > 0 && (
                      <span className="h-2 w-2 rounded-full bg-amber-300" />
                    )}
                  </div>
                  <p className="mt-0.5 text-sm font-bold tabular-nums text-white sm:text-base">
                    {formatVND(report.customer_debt)}
                  </p>
                </div>
              </div>
            </div>
          </Link>

          {/* 2 Thẻ KPI: Lịch chụp hôm nay & Hạn giao ảnh hôm nay */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Link href="/bookings/schedule" className="block group">
              <Card className="h-full rounded-xl border-border bg-white transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-[#0297DE] group-hover:shadow-sm">
                <CardContent className="p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {vi.dashboard.kpi.todaySessionsTitle}
                      </p>
                      <p className="text-3xl font-extrabold leading-none tracking-tight tabular-nums text-foreground sm:text-4xl">
                        {todaySessionsCount}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-[#0297DE] transition-colors group-hover:bg-[#0297DE] group-hover:text-white">
                      <CalendarCheck2 className="h-5 w-5" />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-xs">
                    <span className="text-muted-foreground">
                      {todaySessionsCount > 0
                        ? vi.dashboard.kpi.todaySessionsActiveDesc(todaySessionsCount)
                        : vi.dashboard.kpi.todaySessionsEmptyDesc}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#0297DE] transition-transform group-hover:translate-x-0.5">
                      {vi.dashboard.kpi.viewScheduleCta}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/albums" className="block group">
              <Card className="h-full rounded-xl border-border bg-white transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-[#0297DE] group-hover:shadow-sm">
                <CardContent className="p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {vi.dashboard.kpi.dueAlbumsTodayTitle}
                      </p>
                      <p className="text-3xl font-extrabold leading-none tracking-tight tabular-nums text-foreground sm:text-4xl">
                        {albumsDueTodayCount}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-[#0297DE] transition-colors group-hover:bg-[#0297DE] group-hover:text-white">
                      <Images className="h-5 w-5" />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-xs">
                    <span className="text-muted-foreground">
                      {vi.dashboard.kpi.retouchingWaitingDesc(albumsWaitingCount)}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#0297DE] transition-transform group-hover:translate-x-0.5">
                      {vi.dashboard.kpi.openAlbumsCta}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </div>

          {/* Ca chụp hôm nay & sắp tới */}
          <Card className="rounded-xl border-border bg-white">
            <CardHeader className="flex flex-row items-center justify-between p-5 pb-3 sm:px-6 sm:pt-6">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
                <CalendarClock className="h-4.5 w-4.5 text-[#0297DE]" />
                <span>{vi.dashboard.upcomingSessions.title}</span>
              </CardTitle>
              <Link
                href="/bookings/schedule"
                className="text-xs font-semibold text-[#0297DE] hover:underline"
              >
                {vi.dashboard.upcomingSessions.viewAllCta}
              </Link>
            </CardHeader>
            <CardContent className="p-5 pt-1 sm:px-6 sm:pb-6">
              {upcomingSessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/60 px-4 py-10 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-[#0297DE]">
                    <CalendarClock className="h-6 w-6" />
                  </div>
                  <p className="mt-3 text-sm font-bold text-foreground">
                    {vi.dashboard.upcomingSessions.emptyTitle}
                  </p>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                    {vi.dashboard.upcomingSessions.emptyDesc}
                  </p>
                  <Link
                    href="/bookings/new"
                    className={cn(
                      buttonVariants({ size: "sm" }),
                      "mt-4 h-9 rounded-lg bg-[#0297DE] px-4 text-xs font-semibold text-white shadow-2xs hover:bg-[#0297DE]/90"
                    )}
                  >
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    {vi.dashboard.upcomingSessions.emptyCta}
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcomingSessions.map((s) => {
                    const isToday = getDateKeyHCM(s.startIso) === todayKey;
                    return (
                      <Link
                        key={s.id}
                        href={`/bookings/${s.bookingId}`}
                        className={cn(
                          "group flex flex-col gap-3 rounded-xl border p-4 transition-all hover:border-[#0297DE] sm:flex-row sm:items-center sm:justify-between",
                          isToday
                            ? "border-[#0297DE]/45 bg-accent/80"
                            : "border-border bg-muted/40 hover:bg-accent/40"
                        )}
                      >
                        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
                          {/* Khối thời gian nổi bật */}
                          <div
                            className={cn(
                              "flex shrink-0 items-center justify-between rounded-lg border px-3 py-2 sm:w-36 sm:flex-col sm:items-start sm:justify-center",
                              isToday
                                ? "border-[#0297DE]/30 bg-white"
                                : "border-border bg-white"
                            )}
                          >
                            <div className="flex items-center gap-1.5">
                              {isToday && (
                                <Badge className="rounded-md bg-[#0297DE] px-1.5 py-0 text-[10px] font-semibold text-white">
                                  {vi.dashboard.upcomingSessions.todayBadge}
                                </Badge>
                              )}
                              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                                {formatDateVN(s.startIso)}
                              </span>
                            </div>
                            <span className="text-xs font-extrabold tabular-nums text-[#0297DE] sm:mt-0.5 sm:text-sm">
                              {formatTimeVN(s.startIso)} – {formatTimeVN(s.endIso)}
                            </span>
                          </div>

                          {/* Thông tin buổi chụp & khách hàng */}
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-bold text-foreground sm:text-base">
                                {s.bookingTitle}
                              </p>
                              <span className="shrink-0 rounded-md border border-border bg-white px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                                {s.shortCode}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                              <span className="font-medium text-foreground/85">
                                {vi.dashboard.upcomingSessions.clientPrefix(s.clientName)}
                              </span>
                              {s.location && (
                                <span className="flex items-center gap-1 truncate">
                                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0297DE]" />
                                  <span className="truncate">{s.location}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1 self-end text-xs font-semibold text-[#0297DE] transition-transform group-hover:translate-x-0.5 sm:self-center">
                          {vi.dashboard.upcomingSessions.detailCta}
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
          <Card className="rounded-xl border-border bg-white">
            <CardHeader className="flex flex-row items-center justify-between p-5 pb-3 sm:px-6 sm:pt-6">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-foreground sm:text-lg">
                <Images className="h-4.5 w-4.5 text-[#0297DE]" />
                <span>{vi.dashboard.dueAlbums.title}</span>
              </CardTitle>
              <Link
                href="/albums"
                className="text-xs font-semibold text-[#0297DE] hover:underline"
              >
                {vi.dashboard.dueAlbums.manageCta}
              </Link>
            </CardHeader>
            <CardContent className="p-5 pt-1 sm:px-6 sm:pb-6">
              {dueAlbums.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/60 px-4 py-8 text-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-[#0297DE]">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-sm font-bold text-foreground">
                    {vi.dashboard.dueAlbums.emptyTitle}
                  </p>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                    {vi.dashboard.dueAlbums.emptyDesc}
                  </p>
                  <Link
                    href="/albums"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "mt-3.5 h-8 rounded-lg border-border bg-white px-3.5 text-xs font-semibold text-[#0297DE] hover:border-[#0297DE] hover:bg-accent"
                    )}
                  >
                    {vi.dashboard.dueAlbums.emptyCta}
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {dueAlbums.map((al) => (
                    <Link
                      key={al.id}
                      href="/albums"
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-xl border p-3.5 text-xs transition-colors hover:border-[#0297DE]",
                        al.isDueToday
                          ? "border-[#0297DE]/45 bg-accent/80"
                          : al.isOverdue
                          ? "border-amber-300 bg-amber-50/70"
                          : "border-border bg-muted/40 hover:bg-accent/40"
                      )}
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="truncate text-sm font-bold text-foreground">{al.title}</p>
                        <p className="text-muted-foreground">
                          {al.dueDate
                            ? vi.dashboard.dueAlbums.dueDatePrefix(formatDateVN(al.dueDate))
                            : vi.dashboard.dueAlbums.noDueDate}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          "shrink-0 rounded-md px-2.5 py-0.5 text-[11px] font-semibold",
                          al.isDueToday && "border-[#0297DE] bg-[#0297DE] text-white",
                          al.isOverdue && "border-amber-400 bg-amber-100 text-amber-900",
                          !al.isDueToday &&
                            !al.isOverdue &&
                            "border-border bg-white text-[#0297DE]"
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

        {/* CỘT PHẢI (5 cột): Lịch tháng tương tác + Trạng thái vận hành */}
        <div className="space-y-6 lg:col-span-5">
          {/* Lịch tháng tương tác */}
          <Card className="rounded-xl border-border bg-white">
            <CardContent className="p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <span className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                    {vi.dashboard.calendar.monthHeading(monthNum)}
                  </span>
                  <span className="ml-2 text-base font-medium text-muted-foreground sm:text-lg">
                    {yearNum}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCalendarMonth((m) => shiftYearMonth(m, -1))}
                    aria-label={vi.dashboard.calendar.prevMonthAria}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white text-muted-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarMonth(todayKey.slice(0, 7));
                      setSelectedDayKey(todayKey);
                    }}
                    className="rounded-lg border border-border bg-white px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
                  >
                    {vi.dashboard.calendar.todayBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarMonth((m) => shiftYearMonth(m, 1))}
                    aria-label={vi.dashboard.calendar.nextMonthAria}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white text-muted-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 border-b border-border pb-2 text-center text-[11px] font-bold tracking-wider text-muted-foreground">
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
                        "flex h-11 flex-col items-center justify-center border-b border-r border-border text-xs transition-colors cursor-pointer",
                        !cell.inCurrentMonth && "bg-muted/60 text-muted-foreground/40",
                        cell.inCurrentMonth && "bg-white text-foreground hover:bg-accent/70",
                        isSelected && "bg-accent ring-1 ring-inset ring-[#0297DE]"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-6 w-6 items-center justify-center rounded-full font-semibold tabular-nums",
                          cell.isToday && "bg-[#0297DE] text-white shadow-2xs"
                        )}
                      >
                        {cell.dayNumber}
                      </span>
                      <div className="mt-0.5 flex h-1.5 items-center gap-1">
                        {hasSessions && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-[#0297DE]"
                            title={vi.dashboard.calendar.sessionDotTitle}
                          />
                        )}
                        {hasDue && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-[#38b2ec]"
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
                    <span className="h-2 w-2 rounded-full bg-[#0297DE]" />
                    {vi.dashboard.calendar.legendSession}
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#38b2ec]" />
                    {vi.dashboard.calendar.legendDue}
                  </span>
                </div>
                <span className="font-semibold text-foreground">
                  {vi.dashboard.calendar.selectedDayLabel(
                    formatDateVN(`${selectedDayKey}T12:00:00+07:00`)
                  )}
                </span>
              </div>

              <div className="mt-2.5 rounded-xl border border-border/70 bg-muted/70 p-3 text-xs">
                {!selectedDayData ||
                (selectedDayData.sessions.length === 0 &&
                  selectedDayData.dueAlbums.length === 0) ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <CalendarDays className="h-4 w-4 shrink-0 text-[#0297DE]" />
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
                        className="flex items-center justify-between gap-2 rounded-lg border border-border bg-white px-2.5 py-2 font-medium text-foreground transition-colors hover:border-[#0297DE] hover:text-[#0297DE]"
                      >
                        <span className="truncate">
                          <strong className="font-bold tabular-nums text-[#0297DE]">
                            {formatTimeVN(s.startIso)}
                          </strong>{" "}
                          • {s.title} ({s.clientName})
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-[#0297DE]">
                          {s.shortCode}
                        </span>
                      </Link>
                    ))}
                    {selectedDayData.dueAlbums.map((al) => (
                      <Link
                        key={al.id}
                        href="/albums"
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#0297DE]/30 bg-accent px-2.5 py-2 font-medium text-[#0277b3] transition-colors hover:bg-accent/80"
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

          {/* Thẻ Trạng thái vận hành / Cần lưu ý (#0297DE & #FFFFFF) */}
          {actionItems.length > 0 ? (
            <div className="rounded-xl bg-[#0297DE] p-5 text-white shadow-sm sm:p-6">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white">
                <BellRing className="h-4 w-4 text-white" />
                <span>{vi.dashboard.statusCard.actionItemsHeading(actionItems.length)}</span>
              </div>
              <div className="space-y-2">
                {actionItems.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-center justify-between gap-2.5 rounded-xl bg-white/15 px-3.5 py-2.5 text-xs transition-colors hover:bg-white/25"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">{item.title}</p>
                      <p className="truncate text-white/90">{item.detail}</p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#0297DE]">
                      {item.ctaLabel}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[#0297DE] p-5 text-white shadow-sm sm:p-6">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white">
                <Sparkles className="h-4 w-4 text-white" />
                <span>{vi.dashboard.statusCard.healthyHeading}</span>
              </div>
              <p className="mt-2 text-base font-bold text-white">
                {vi.dashboard.statusCard.healthyTitle}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-white/90">
                {vi.dashboard.statusCard.healthyDesc}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}