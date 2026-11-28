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
        <h1 className="text-2xl font-bold tracking-tight text-[#142a42] sm:text-3xl">
          Tổng quan
        </h1>
        <span className="inline-flex items-center gap-2 rounded-full border border-white bg-white/80 px-3.5 py-1 text-xs font-semibold text-slate-600 shadow-2xs">
          Hôm nay: {formatDateVN(`${todayKey}T12:00:00+07:00`)}
        </span>
      </div>

      {/* Bố cục 2 cột chính giống image_4add68.jpg */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* CỘT TRÁI (7 cột): Hero Doanh thu + 2 Thẻ KPI + Ca chụp hôm nay & sắp tới */}
        <div className="space-y-5 lg:col-span-7">
          {/* Thẻ Hero Tổng doanh thu tháng (Pastel Sky Blue giống image_4add68.jpg) */}
          <Link href="/finance" className="block group">
            <div className="relative overflow-hidden rounded-3xl border border-white/80 bg-gradient-to-r from-[#A6D1FA] via-[#8EC3F7] to-[#B7DCFC] p-6 text-[#142a42] shadow-[0_12px_28px_-10px_rgba(59,140,226,0.28)] transition-transform duration-200 group-hover:-translate-y-0.5 sm:p-7">
              <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/25 blur-xl" />

              <div className="relative flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-[#1e3f63]">
                    Tổng doanh thu tháng {currentMonthLabel}
                  </p>
                  <p className="text-3xl font-extrabold tracking-tight text-[#10253c] sm:text-4xl">
                    {formatVND(report.delivered_sales)}
                  </p>
                </div>

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/95 text-[#4A9DEC] shadow-sm">
                  <Wallet className="h-6 w-6" />
                </div>
              </div>

              <div className="relative mt-5 flex flex-wrap items-center gap-x-6 gap-y-1.5 border-t border-[#142a42]/10 pt-3.5 text-xs text-[#1e3f63]">
                <span>
                  Thực thu tháng:{" "}
                  <strong className="font-bold text-[#10253c]">
                    {formatVND(report.cash_in)}
                  </strong>
                </span>
                <span>
                  Lợi nhuận ròng:{" "}
                  <strong className="font-bold text-[#10253c]">
                    {formatVND(report.net_profit ?? 0)}
                  </strong>
                </span>
                <span>
                  Khách còn nợ:{" "}
                  <strong className="font-bold text-[#10253c]">
                    {formatVND(report.customer_debt)}
                  </strong>
                </span>
              </div>
            </div>
          </Link>

          {/* 2 Thẻ KPI: Lịch chụp hôm nay & Hạn giao ảnh hôm nay */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Link href="/bookings/schedule" className="block group">
              <Card className="h-full rounded-2xl border-white bg-white/85 backdrop-blur-xs shadow-[0_8px_24px_-6px_rgba(59,140,226,0.09)] transition-all group-hover:-translate-y-0.5 group-hover:border-[#8EC3F7]">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-600">Lịch chụp hôm nay</p>
                      <p className="mt-2 text-4xl font-extrabold tracking-tight text-[#142a42]">
                        {todaySessionsCount}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#CBE4FC] text-[#2E86DE]">
                      <CalendarCheck2 className="h-5 w-5" />
                    </div>
                  </div>
                  <p className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {todaySessionsCount > 0
                        ? `${todaySessionsCount} ca chụp diễn ra trong ngày`
                        : "Không có lịch chụp hôm nay"}
                    </span>
                    <span className="font-semibold text-[#2E86DE] group-hover:translate-x-0.5 transition-transform">
                      Xem lịch →
                    </span>
                  </p>
                </CardContent>
              </Card>
            </Link>

            <Link href="/albums" className="block group">
              <Card className="h-full rounded-2xl border-white bg-white/85 backdrop-blur-xs shadow-[0_8px_24px_-6px_rgba(59,140,226,0.09)] transition-all group-hover:-translate-y-0.5 group-hover:border-[#8EC3F7]">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-600">Hạn giao ảnh hôm nay</p>
                      <p className="mt-2 text-4xl font-extrabold tracking-tight text-[#142a42]">
                        {albumsDueTodayCount}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#CBE4FC] text-[#2E86DE]">
                      <Images className="h-5 w-5" />
                    </div>
                  </div>
                  <p className="mt-3 flex items-center justify-between text-xs text-slate-500">
                    <span>Đang xử lý hậu kỳ: {albumsWaitingCount} album</span>
                    <span className="font-semibold text-[#2E86DE] group-hover:translate-x-0.5 transition-transform">
                      Mở album →
                    </span>
                  </p>
                </CardContent>
              </Card>
            </Link>
          </div>

          {/* Ca chụp hôm nay & sắp tới */}
          <Card className="rounded-2xl border-white bg-white/85 backdrop-blur-xs shadow-[0_8px_24px_-6px_rgba(59,140,226,0.09)]">
            <CardHeader className="flex flex-row items-center justify-between p-5 pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#142a42]">
                <CalendarClock className="h-4 w-4 text-[#3b8ce2]" />
                <span>Ca chụp hôm nay & sắp tới</span>
              </CardTitle>
              <Link
                href="/bookings/schedule"
                className="text-xs font-semibold text-[#2E86DE] hover:underline"
              >
                Xem tất cả
              </Link>
            </CardHeader>
            <CardContent className="p-5 pt-1">
              {upcomingSessions.length === 0 ? (
                <div className="rounded-xl bg-[#eff6fd]/90 py-10 text-center text-xs text-slate-500">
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
                          "flex flex-col gap-1.5 rounded-xl border p-3.5 transition-all hover:border-[#7BBDF7] hover:shadow-2xs sm:flex-row sm:items-center sm:justify-between",
                          isToday
                            ? "border-[#8EC3F7] bg-[#e3f1fd]/80"
                            : "border-[#e1effb] bg-[#f4f9fe]"
                        )}
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {isToday && (
                              <Badge className="rounded-full bg-[#3b8ce2] px-2 py-0 text-[10px] text-white">
                                Hôm nay
                              </Badge>
                            )}
                            <span className="font-semibold text-[#2573c7]">
                              {formatDateVN(s.startIso)} • {formatTimeVN(s.startIso)} –{" "}
                              {formatTimeVN(s.endIso)}
                            </span>
                            <span className="font-mono text-slate-400">{s.shortCode}</span>
                          </div>

                          <p className="truncate text-sm font-bold text-[#142a42]">
                            {s.bookingTitle}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            <span>Khách: {s.clientName}</span>
                            {s.location && (
                              <span className="flex items-center gap-1 truncate">
                                <MapPin className="h-3 w-3 shrink-0 text-[#3b8ce2]" />
                                <span className="truncate">{s.location}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#2E86DE]">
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

        {/* CỘT PHẢI (5 cột): Lịch tháng tương tác + Hạn giao ảnh & Hậu kỳ + Trạng thái vận hành */}
        <div className="space-y-5 lg:col-span-5">
          {/* Lịch tháng tương tác */}
          <Card className="rounded-2xl border-white bg-white/85 backdrop-blur-xs shadow-[0_8px_24px_-6px_rgba(59,140,226,0.09)]">
            <CardContent className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <span className="text-2xl font-extrabold tracking-tight text-[#142a42]">
                    THÁNG {monthNum}
                  </span>
                  <span className="ml-2 text-lg font-medium text-slate-400">{yearNum}</span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCalendarMonth((m) => shiftYearMonth(m, -1))}
                    aria-label="Tháng trước"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d7e8f8] bg-white/80 text-slate-600 hover:bg-[#e3f1fd] hover:text-[#2573c7] cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCalendarMonth(todayKey.slice(0, 7));
                      setSelectedDayKey(todayKey);
                    }}
                    className="rounded-lg border border-[#d7e8f8] bg-white/80 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-[#e3f1fd] hover:text-[#2573c7] cursor-pointer"
                  >
                    Hôm nay
                  </button>
                  <button
                    type="button"
                    onClick={() => setCalendarMonth((m) => shiftYearMonth(m, 1))}
                    aria-label="Tháng sau"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#d7e8f8] bg-white/80 text-slate-600 hover:bg-[#e3f1fd] hover:text-[#2573c7] cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 border-b border-[#e1effb] pb-2 text-center text-[11px] font-bold tracking-wider text-slate-500">
                {WEEKDAY_SHORT.map((wd) => (
                  <div key={wd}>{wd}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 border-l border-[#edf5fc]">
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
                        "flex h-11 flex-col items-center justify-center border-b border-r border-[#edf5fc] text-xs transition-colors cursor-pointer",
                        !cell.inCurrentMonth && "bg-[#f6fafe] text-slate-300",
                        cell.inCurrentMonth && "text-[#142a42] hover:bg-[#e6f2fd]",
                        isSelected && "bg-[#d6ebfd] ring-1 ring-inset ring-[#6BB2F5]"
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-6 w-6 items-center justify-center rounded-full font-semibold",
                          cell.isToday && "bg-[#5EA3EC] text-white shadow-2xs"
                        )}
                      >
                        {cell.dayNumber}
                      </span>
                      <div className="mt-0.5 flex h-1.5 items-center gap-1">
                        {hasSessions && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-[#2E86DE]"
                            title="Có lịch chụp"
                          />
                        )}
                        {hasDue && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-[#7BBDF7]"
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
                    <span className="h-2 w-2 rounded-full bg-[#2E86DE]" />
                    Lịch chụp
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#7BBDF7]" />
                    Hạn giao ảnh
                  </span>
                </div>
                <span className="font-medium text-slate-600">
                  Ngày {formatDateVN(`${selectedDayKey}T12:00:00+07:00`)}
                </span>
              </div>

              <div className="mt-2.5 rounded-xl bg-[#eff6fd]/90 p-3 text-xs">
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
                        className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 font-medium text-[#142a42] hover:text-[#2E86DE]"
                      >
                        <span className="truncate">
                          📷 {formatTimeVN(s.startIso)} • {s.title} ({s.clientName})
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-[#2E86DE]">
                          {s.shortCode}
                        </span>
                      </Link>
                    ))}
                    {selectedDayData.dueAlbums.map((al) => (
                      <Link
                        key={al.id}
                        href="/albums"
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#dff0fc] px-2.5 py-1.5 font-medium text-[#194a82] hover:bg-[#cfe7fb]"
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

          {/* Hạn giao ảnh & Hậu kỳ (nằm dưới Lịch tháng giống image_4add68.jpg) */}
          <Card className="rounded-2xl border-white bg-white/85 backdrop-blur-xs shadow-[0_8px_24px_-6px_rgba(59,140,226,0.09)]">
            <CardHeader className="flex flex-row items-center justify-between p-5 pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#142a42]">
                <Images className="h-4 w-4 text-[#3b8ce2]" />
                <span>Hạn giao ảnh & Hậu kỳ</span>
              </CardTitle>
              <Link
                href="/albums"
                className="text-xs font-semibold text-[#2E86DE] hover:underline"
              >
                Quản lý album
              </Link>
            </CardHeader>
            <CardContent className="p-5 pt-1">
              {dueAlbums.length === 0 ? (
                <div className="rounded-xl bg-[#eff6fd]/90 py-4 text-center text-xs text-slate-500">
                  Tất cả album đã được bàn giao đúng hạn.
                </div>
              ) : (
                <div className="space-y-2">
                  {dueAlbums.map((al) => (
                    <Link
                      key={al.id}
                      href="/albums"
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-xl border p-3 text-xs transition-colors hover:border-[#7BBDF7]",
                        al.isDueToday
                          ? "border-[#7BBDF7] bg-[#e3f1fd]"
                          : al.isOverdue
                          ? "border-amber-300 bg-amber-50/70"
                          : "border-[#e1effb] bg-[#f4f9fe]"
                      )}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate font-bold text-[#142a42]">{al.title}</p>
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
                          al.isDueToday && "border-[#3b8ce2] bg-[#3b8ce2] text-white",
                          al.isOverdue && "border-amber-400 bg-amber-100 text-amber-900",
                          !al.isDueToday && !al.isOverdue && "border-[#cde2f6] bg-white text-[#2573c7]"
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

          {/* Thẻ Trạng thái vận hành / Cần lưu ý (Pastel Sky Blue giống image_4add68.jpg) */}
          {actionItems.length > 0 ? (
            <div className="rounded-2xl border border-white/80 bg-gradient-to-r from-[#9ECDFB] via-[#88BFF8] to-[#AED7FC] p-5 text-[#142a42] shadow-[0_10px_24px_-8px_rgba(59,140,226,0.28)]">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1c426b]">
                <BellRing className="h-4 w-4 text-[#2573c7]" />
                <span>Cần lưu ý ({actionItems.length})</span>
              </div>
              <div className="space-y-2">
                {actionItems.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white/60 px-3 py-2 text-xs backdrop-blur-xs transition-colors hover:bg-white/85"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#10253c]">{item.title}</p>
                      <p className="truncate text-[#274b73]">{item.detail}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#3b8ce2] px-2.5 py-1 text-[11px] font-bold text-white">
                      {item.ctaLabel}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/80 bg-gradient-to-r from-[#9ECDFB] via-[#88BFF8] to-[#AED7FC] p-5 text-[#142a42] shadow-[0_10px_24px_-8px_rgba(59,140,226,0.28)]">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1c426b]">
                <Sparkles className="h-4 w-4 text-[#2573c7]" />
                <span>Trạng thái vận hành</span>
              </div>
              <p className="mt-1.5 text-base font-extrabold text-[#10253c]">
                Mọi lịch chụp & công nợ đều ổn định
              </p>
              <p className="mt-1 text-xs text-[#1e3f63]">
                Không có album quá hạn hay công nợ tồn đọng cần xử lý gấp.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}