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
        <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
          Tổng quan
        </h1>
        <span className="rounded-full border border-sky-200/80 bg-white/85 px-3 py-1 text-xs font-medium text-sky-700 shadow-2xs">
          Hôm nay: {formatDateVN(`${todayKey}T12:00:00+07:00`)}
        </span>
      </div>

      {/* Bố cục 2 cột chính */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* CỘT TRÁI (7 cột): Hero Doanh thu + 2 Thẻ KPI + Ca chụp sắp tới */}
        <div className="space-y-5 lg:col-span-7">
          {/* Thẻ Hero Tổng doanh thu tháng (Ocean Blue Gradient) */}
          <Link href="/finance" className="block group">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-sky-600 via-sky-500 to-cyan-500 p-6 text-white shadow-[0_14px_30px_-10px_rgba(2,132,199,0.45)] transition-transform duration-200 group-hover:-translate-y-0.5 sm:p-7">
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/12 blur-xl" />
              <div className="pointer-events-none absolute -bottom-12 left-1/3 h-32 w-32 rounded-full bg-cyan-200/15 blur-xl" />

              <div className="relative flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-sky-100">
                    Tổng doanh thu tháng {currentMonthLabel}
                  </p>
                  <p className="text-3xl font-extrabold tracking-tight sm:text-4xl">
                    {formatVND(report.delivered_sales)}
                  </p>
                </div>

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-sky-600 shadow-md">
                  <Wallet className="h-6 w-6" />
                </div>
              </div>

              <div className="relative mt-5 flex flex-wrap items-center gap-x-6 gap-y-1.5 border-t border-white/20 pt-3.5 text-xs text-sky-50">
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
              <Card className="h-full rounded-2xl border-sky-100/90 bg-white shadow-[0_6px_24px_-6px_rgba(2,132,199,0.08)] transition-all group-hover:-translate-y-0.5 group-hover:border-sky-300">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-500">Lịch chụp hôm nay</p>
                      <p className="mt-2 text-4xl font-extrabold tracking-tight text-slate-800">
                        {todaySessionsCount}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white shadow-sm shadow-sky-600/25">
                      <CalendarCheck2 className="h-5 w-5" />
                    </div>
                  </div>
                  <p className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {todaySessionsCount > 0
                        ? `${todaySessionsCount} ca chụp diễn ra trong ngày`
                        : "Không có lịch chụp hôm nay"}
                    </span>
                    <span className="font-semibold text-sky-600 group-hover:translate-x-0.5 transition-transform">
                      Xem lịch →
                    </span>
                  </p>
                </CardContent>
              </Card>
            </Link>

            <Link href="/albums" className="block group">
              <Card className="h-full rounded-2xl border-sky-100/90 bg-white shadow-[0_6px_24px_-6px_rgba(2,132,199,0.08)] transition-all group-hover:-translate-y-0.5 group-hover:border-sky-300">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-500">Hạn giao ảnh hôm nay</p>
                      <p className="mt-2 text-4xl font-extrabold tracking-tight text-slate-800">
                        {albumsDueTodayCount}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cyan-600 text-white shadow-sm shadow-cyan-600/25">
                      <Images className="h-5 w-5" />
                    </div>
                  </div>
                  <p className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span>Đang xử lý hậu kỳ: {albumsWaitingCount} album</span>
                    <span className="font-semibold text-sky-600 group-hover:translate-x-0.5 transition-transform">
                      Mở album →
                    </span>
                  </p>
                </CardContent>
              </Card>
            </Link>
          </div>

          {/* Ca chụp hôm nay & sắp tới */}
          <Card className="rounded-2xl border-sky-100/90 bg-white shadow-[0_6px_24px_-6px_rgba(2,132,199,0.08)]">
            <CardHeader className="flex flex-row items-center justify-between p-5 pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-800">
                <CalendarClock className="h-4 w-4 text-sky-600" />
                <span>Ca chụp hôm nay & sắp tới</span>
              </CardTitle>
              <Link
                href="/bookings/schedule"
                className="text-xs font-semibold text-sky-600 hover:underline"
              >
                Xem tất cả
              </Link>
            </CardHeader>
            <CardContent className="p-5 pt-1">
              {upcomingSessions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-sky-100 bg-sky-50/40 py-8 text-center text-sm text-slate-500">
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
                          "flex flex-col gap-1.5 rounded-xl border p-3.5 transition-all hover:border-sky-300 hover:shadow-2xs sm:flex-row sm:items-center sm:justify-between",
                          isToday
                            ? "border-sky-300 bg-sky-50/60"
                            : "border-slate-100 bg-slate-50/40"
                        )}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {isToday && (
                              <Badge className="rounded-full bg-sky-600 px-2 py-0 text-[10px] text-white">
                                Hôm nay
                              </Badge>
                            )}
                            <span className="font-semibold text-sky-700">
                              {formatDateVN(s.startIso)} • {formatTimeVN(s.startIso)} –{" "}
                              {formatTimeVN(s.endIso)}
                            </span>
                            <span className="font-mono text-slate-400">{s.shortCode}</span>
                          </div>

                          <p className="truncate text-sm font-bold text-slate-800">
                            {s.bookingTitle}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            <span>Khách: {s.clientName}</span>
                            {s.location && (
                              <span className="flex items-center gap-1 truncate">
                                <MapPin className="h-3 w-3 shrink-0 text-sky-600" />
                                <span className="truncate">{s.location}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-sky-600">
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
        </div>

        {/* CỘT PHẢI (5 cột): Lịch tháng tương tác + Hạn giao ảnh & Nhắc việc */}
        <div className="space-y-5 lg:col-span-5">
          {/* Lịch tháng tương tác */}
          <Card className="rounded-2xl border-sky-100/90 bg-white shadow-[0_6px_24px_-6px_rgba(2,132,199,0.08)]">
            <CardContent className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <span className="text-2xl font-extrabold tracking-tight text-slate-800">
                    THÁNG {monthNum}
                  </span>
                  <span className="ml-2 text-lg font-medium text-slate-400">{yearNum}</span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCalendarMonth((m) => shiftYearMonth(m, -1))}
                    aria-label="Tháng trước"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-100 text-slate-600 hover:bg-sky-50 hover:text-sky-700 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarMonth(todayKey.slice(0, 7));
                      setSelectedDayKey(todayKey);
                    }}
                    className="rounded-lg border border-sky-100 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-50 cursor-pointer"
                  >
                    Hôm nay
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarMonth((m) => shiftYearMonth(m, 1))}
                    aria-label="Tháng sau"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-100 text-slate-600 hover:bg-sky-50 hover:text-sky-700 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 border-b border-slate-200 pb-2 text-center text-[11px] font-bold tracking-wider text-slate-500">
                {WEEKDAY_SHORT.map((wd) => (
                  <div key={wd}>{wd}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 border-l border-slate-100">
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
                        "flex h-12 flex-col items-center justify-center border-b border-r border-slate-100 text-xs transition-colors cursor-pointer",
                        !cell.inCurrentMonth && "bg-slate-50/60 text-slate-300",
                        cell.inCurrentMonth && "text-slate-700 hover:bg-sky-50/70",
                        isSelected && "bg-sky-50/90 ring-1 ring-inset ring-sky-400"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-6 w-6 items-center justify-center rounded-full font-semibold",
                          cell.isToday && "bg-sky-600 text-white shadow-2xs"
                        )}
                      >
                        {cell.dayNumber}
                      </span>
                      <div className="mt-0.5 flex h-1.5 items-center gap-1">
                        {hasSessions && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-sky-500"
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
              <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-sky-500" />
                    Lịch chụp
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    Hạn giao ảnh
                  </span>
                </div>
                <span className="font-medium text-slate-600">
                  Ngày {formatDateVN(`${selectedDayKey}T12:00:00+07:00`)}
                </span>
              </div>

              <div className="mt-2.5 rounded-xl bg-sky-50/60 p-3 text-xs">
                {!selectedDayData ||
                (selectedDayData.sessions.length === 0 &&
                  selectedDayData.dueAlbums.length === 0) ? (
                  <p className="text-slate-500">Không có lịch chụp hay hạn giao ảnh vào ngày này.</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedDayData.sessions.map((s) => (
                      <Link
                        key={s.id}
                        href={`/bookings/${s.bookingId}`}
                        className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:text-sky-700"
                      >
                        <span className="truncate">
                          📷 {formatTimeVN(s.startIso)} • {s.title} ({s.clientName})
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-sky-600">
                          {s.shortCode}
                        </span>
                      </Link>
                    ))}
                    {selectedDayData.dueAlbums.map((al) => (
                      <Link
                        key={al.id}
                        href="/albums"
                        className="flex items-center justify-between gap-2 rounded-lg bg-amber-50/90 px-2.5 py-1.5 font-medium text-amber-900 hover:bg-amber-100"
                      >
                        <span className="truncate">🖼️ Hạn giao: {al.title}</span>
                        <span className="shrink-0 text-[11px] underline">Mở</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Danh sách Hạn giao ảnh & Hậu kỳ */}
          <Card className="rounded-2xl border-sky-100/90 bg-white shadow-[0_6px_24px_-6px_rgba(2,132,199,0.08)]">
            <CardHeader className="flex flex-row items-center justify-between p-5 pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-800">
                <Images className="h-4 w-4 text-cyan-600" />
                <span>Hạn giao ảnh & Hậu kỳ</span>
              </CardTitle>
              <Link
                href="/albums"
                className="text-xs font-semibold text-sky-600 hover:underline"
              >
                Quản lý album
              </Link>
            </CardHeader>
            <CardContent className="p-5 pt-1">
              {dueAlbums.length === 0 ? (
                <p className="rounded-xl bg-sky-50/50 p-4 text-center text-xs text-slate-500">
                  Tất cả album đã được bàn giao đúng hạn.
                </p>
              ) : (
                <div className="space-y-2">
                  {dueAlbums.map((al) => (
                    <Link
                      key={al.id}
                      href="/albums"
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-xl border p-3 text-xs transition-colors hover:border-sky-300",
                        al.isDueToday
                          ? "border-cyan-300 bg-cyan-50/60"
                          : al.isOverdue
                          ? "border-amber-300 bg-amber-50/60"
                          : "border-slate-100 bg-slate-50/50"
                      )}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate font-semibold text-slate-800">{al.title}</p>
                        <p className="text-slate-500">
                          {al.dueDate
                            ? `Hạn giao: ${formatDateVN(al.dueDate)}`
                            : "Chưa đặt ngày hẹn giao"}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          "shrink-0 text-[11px]",
                          al.isDueToday && "border-cyan-500 bg-cyan-600 text-white",
                          al.isOverdue && "border-amber-400 bg-amber-100 text-amber-900"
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

          {/* Thẻ Nhắc việc vận hành */}
          {actionItems.length > 0 && (
            <div className="rounded-2xl bg-gradient-to-br from-sky-700 via-sky-600 to-cyan-600 p-5 text-white shadow-md">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-100">
                <BellRing className="h-4 w-4" />
                <span>Cần lưu ý ({actionItems.length})</span>
              </div>
              <div className="space-y-2">
                {actionItems.slice(0, 3).map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/12 px-3 py-2 text-xs backdrop-blur-xs transition-colors hover:bg-white/20"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{item.title}</p>
                      <p className="truncate text-sky-100/90">{item.detail}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-sky-700">
                      {item.ctaLabel}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {actionItems.length === 0 && (
            <div className="rounded-2xl bg-gradient-to-br from-sky-600 to-cyan-500 p-5 text-white shadow-md">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-100">
                <Sparkles className="h-4 w-4" />
                <span>Trạng thái vận hành</span>
              </div>
              <p className="mt-1.5 text-base font-bold">
                Mọi lịch chụp & công nợ đều ổn định
              </p>
              <p className="mt-1 text-xs text-sky-100">
                Không có album quá hạn hay công nợ tồn đọng cần xử lý gấp.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}