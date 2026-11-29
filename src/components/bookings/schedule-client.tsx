"use client";

import { useState, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, MapPin, AlertTriangle, Plus } from "lucide-react";
import type { ScheduleSessionItem } from "@/features/bookings/queries";
import {
  getDateKeyHCM,
  getWeekDaysHCM,
  getMonthGridHCM,
  shiftDateKey,
  shiftYearMonth,
  formatTimeVN,
  formatDateVN,
} from "@/lib/date";
import { vi } from "@/i18n/vi";
import { cn } from "@/lib/utils";

const START_HOUR = 6;
const END_HOUR = 22;
const TOTAL_HOURS = END_HOUR - START_HOUR;
const TOTAL_SLOTS = TOTAL_HOURS * 2; // 30 phút mỗi slot
const SLOT_HEIGHT_PX = 48; // 96px / giờ – ô bấm to, thoáng, chia hết cho 8
const HOUR_HEIGHT_PX = SLOT_HEIGHT_PX * 2;
const TOP_PAD_PX = 0; // Đường 06:00 nằm sát ngay dưới hàng tiêu đề (nhãn 06:00 được xử lý riêng ở trục giờ)
const BOTTOM_PAD_PX = 12; // Đệm dưới chỉ vừa đủ cho nửa nhãn 22:00 (nhãn cao 20px)
const EVENT_GAP_PX = 4; // Khoảng hở đều 4 phía giữa ca chụp / vùng kéo chọn và đường kẻ
const GRID_HEIGHT_PX = TOTAL_SLOTS * SLOT_HEIGHT_PX;
const CONTAINER_HEIGHT_PX = TOP_PAD_PX + GRID_HEIGHT_PX + BOTTOM_PAD_PX;

const HOURS = Array.from({ length: TOTAL_HOURS + 1 }, (_, i) => START_HOUR + i);

function formatMinutesToTime(totalMins: number): string {
  const clamped = Math.max(START_HOUR * 60, Math.min(END_HOUR * 60, totalMins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function getMinutesFromMidnightHCM(iso: string): number {
  const dt = new Date(iso);
  const hcmDate = new Date(dt.getTime() + 7 * 60 * 60 * 1000);
  return hcmDate.getUTCHours() * 60 + hcmDate.getUTCMinutes();
}

function getDateMeta(dateKey: string) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dayIdx = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return {
    dayIdx,
    shortWeekday: vi.schedule.shortWeekdaysSunFirst[dayIdx],
    fullWeekday: vi.schedule.fullWeekdays[dayIdx],
    day: d,
    month: m,
    year: y,
    ddmm: `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`,
  };
}

interface DragSelection {
  dateKey: string;
  startSlot: number;
  currentSlot: number;
}

export function ScheduleClient({ sessions }: { sessions: ScheduleSessionItem[] }) {
  const router = useRouter();
  const todayKey = useMemo(() => getDateKeyHCM(), []);
  const [mode, setMode] = useState<"day" | "week" | "month">("week");
  const [anchorDate, setAnchorDate] = useState(todayKey);
  const [anchorMonth, setAnchorMonth] = useState(todayKey.slice(0, 7));
  const [dragSelection, setDragSelection] = useState<DragSelection | null>(null);
  const dragRef = useRef<DragSelection | null>(null);

  const sessionsByDay = useMemo(() => {
    const map = new Map<string, ScheduleSessionItem[]>();
    for (const s of sessions) {
      const key = getDateKeyHCM(s.startIso);
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => new Date(a.startIso).getTime() - new Date(b.startIso).getTime());
    }
    return map;
  }, [sessions]);

  const { conflictSessionIds, conflictPairs } = useMemo(() => {
    const ids = new Set<string>();
    const pairs: {
      id: string;
      dateLabel: string;
      first: ScheduleSessionItem;
      second: ScheduleSessionItem;
    }[] = [];

    for (const [, dayList] of sessionsByDay.entries()) {
      if (dayList.length < 2) continue;
      for (let i = 0; i < dayList.length; i++) {
        const a = dayList[i];
        const aStart = new Date(a.startIso).getTime();
        const aEnd = new Date(a.endIso).getTime();

        for (let j = i + 1; j < dayList.length; j++) {
          const b = dayList[j];
          const bStart = new Date(b.startIso).getTime();
          const bEnd = new Date(b.endIso).getTime();

          if (bStart >= aEnd) break;
          if (aStart < bEnd && bStart < aEnd) {
            ids.add(a.id);
            ids.add(b.id);
            pairs.push({
              id: `${a.id}-${b.id}`,
              dateLabel: formatDateVN(a.startIso),
              first: a,
              second: b,
            });
          }
        }
      }
    }

    return { conflictSessionIds: ids, conflictPairs: pairs };
  }, [sessionsByDay]);

  const weekDays = useMemo(() => getWeekDaysHCM(anchorDate), [anchorDate]);
  const monthCells = useMemo(() => getMonthGridHCM(anchorMonth), [anchorMonth]);

  const handlePrev = () => {
    if (mode === "day") {
      const next = shiftDateKey(anchorDate, -1);
      setAnchorDate(next);
      setAnchorMonth(next.slice(0, 7));
    } else if (mode === "week") {
      const next = shiftDateKey(anchorDate, -7);
      setAnchorDate(next);
      setAnchorMonth(next.slice(0, 7));
    } else {
      const nextM = shiftYearMonth(anchorMonth, -1);
      setAnchorMonth(nextM);
      setAnchorDate(`${nextM}-01`);
    }
  };

  const handleNext = () => {
    if (mode === "day") {
      const next = shiftDateKey(anchorDate, 1);
      setAnchorDate(next);
      setAnchorMonth(next.slice(0, 7));
    } else if (mode === "week") {
      const next = shiftDateKey(anchorDate, 7);
      setAnchorDate(next);
      setAnchorMonth(next.slice(0, 7));
    } else {
      const nextM = shiftYearMonth(anchorMonth, 1);
      setAnchorMonth(nextM);
      setAnchorDate(`${nextM}-01`);
    }
  };

  const handleToday = () => {
    setAnchorDate(todayKey);
    setAnchorMonth(todayKey.slice(0, 7));
  };

  const headingLabel = useMemo(() => {
    if (mode === "day") {
      const meta = getDateMeta(anchorDate);
      return vi.schedule.topDayHeading(
        meta.fullWeekday,
        formatDateVN(`${anchorDate}T12:00:00+07:00`)
      );
    }
    if (mode === "week") {
      const firstMeta = getDateMeta(weekDays[0].dateKey);
      return vi.schedule.weekRangeLabel(
        firstMeta.ddmm,
        formatDateVN(`${weekDays[6].dateKey}T12:00:00+07:00`)
      );
    }
    return vi.schedule.monthLabel(
      String(Number(anchorMonth.slice(5, 7))),
      anchorMonth.slice(0, 4)
    );
  }, [anchorDate, anchorMonth, mode, weekDays]);

  const getSlotFromPointerEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relY = Math.max(0, Math.min(GRID_HEIGHT_PX - 1, e.clientY - rect.top - TOP_PAD_PX));
    return Math.min(TOTAL_SLOTS - 1, Math.floor(relY / SLOT_HEIGHT_PX));
  };

  const handleColumnPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    dateKey: string
  ) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const slot = getSlotFromPointerEvent(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    const next: DragSelection = { dateKey, startSlot: slot, currentSlot: slot };
    dragRef.current = next;
    setDragSelection(next);
  };

  const handleColumnPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const slot = getSlotFromPointerEvent(e);
    if (slot !== dragRef.current.currentSlot) {
      const updated = { ...dragRef.current, currentSlot: slot };
      dragRef.current = updated;
      setDragSelection(updated);
    }
  };

  const handleColumnPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const current = dragRef.current;
    if (!current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setDragSelection(null);

    const minSlot = Math.min(current.startSlot, current.currentSlot);
    const maxSlot = Math.max(current.startSlot, current.currentSlot);
    const startMins = START_HOUR * 60 + minSlot * 30;
    const endMins =
      maxSlot === current.startSlot
        ? Math.min(END_HOUR * 60, startMins + 60)
        : START_HOUR * 60 + (maxSlot + 1) * 30;

    const params = new URLSearchParams({
      date: current.dateKey,
      startTime: formatMinutesToTime(startMins),
      endTime: formatMinutesToTime(endMins),
    });
    router.push(`/bookings/new?${params.toString()}`);
  };

  const renderHourAxis = () => (
    <div
      style={{ height: `${CONTAINER_HEIGHT_PX}px` }}
      className="sticky left-0 z-[25] select-none border-r border-border bg-white"
    >
      {HOURS.map((hour, idx) => {
        const y = TOP_PAD_PX + idx * HOUR_HEIGHT_PX;
        const isFirst = idx === 0;
        return (
          <div key={hour}>
            {/* Vạch xanh đè lên viền phải của trục để nối liền với đường kẻ trong lưới.
                Riêng 06:00 vạch nằm hẳn bên dưới hàng tiêu đề (không lùi lên 1px). */}
            <span
              style={{ top: `${isFirst ? y : y - 1}px` }}
              className="absolute -right-px h-[2px] w-3 bg-[#0297DE]"
            />
            {/* Nhãn căn giữa đúng vạch; riêng 06:00 đặt ngay dưới vạch để không bị tiêu đề che */}
            <span
              style={{ top: `${isFirst ? y + 12 : y}px` }}
              className="absolute right-5 flex h-5 -translate-y-1/2 items-center font-mono text-xs font-semibold leading-none text-slate-600 tabular-nums"
            >
              {String(hour).padStart(2, "0")}:00
            </span>
          </div>
        );
      })}
    </div>
  );

  const renderGridSlots = () => (
    <>
      {/* Ô bấm 30 phút – không có viền, chỉ để hover & nhận click */}
      {Array.from({ length: TOTAL_SLOTS }).map((_, slotIdx) => (
        <div
          key={`slot-${slotIdx}`}
          style={{
            top: `${TOP_PAD_PX + slotIdx * SLOT_HEIGHT_PX}px`,
            height: `${SLOT_HEIGHT_PX}px`,
          }}
          className="absolute inset-x-0 transition-colors hover:bg-accent/50"
        />
      ))}

      {/* Đường kẻ ngang: vẽ riêng, đúng tâm mốc giờ. Giờ chẵn = đậm #0297DE, nửa giờ = mảnh nhạt.
          -right-px để đường kẻ đè qua viền dọc, không bị đứt ở ranh giới cột. */}
      {Array.from({ length: TOTAL_SLOTS + 1 }).map((_, lineIdx) => {
        const isFullHour = lineIdx % 2 === 0;
        const y = TOP_PAD_PX + lineIdx * SLOT_HEIGHT_PX;
        return (
          <div
            key={`line-${lineIdx}`}
            style={{ top: `${isFullHour && lineIdx !== 0 ? y - 1 : y}px` }}
            className={cn(
              "pointer-events-none absolute -right-px left-0 z-[1]",
              isFullHour ? "h-[2px] bg-[#0297DE]" : "h-px bg-slate-200"
            )}
          />
        );
      })}
    </>
  );

  const renderDragOverlay = (dateKey: string) => {
    if (!dragSelection || dragSelection.dateKey !== dateKey) return null;
    const minSlot = Math.min(dragSelection.startSlot, dragSelection.currentSlot);
    const maxSlot = Math.max(dragSelection.startSlot, dragSelection.currentSlot);
    const startMins = START_HOUR * 60 + minSlot * 30;
    const endMins =
      maxSlot === dragSelection.startSlot
        ? Math.min(END_HOUR * 60, startMins + 60)
        : START_HOUR * 60 + (maxSlot + 1) * 30;

    const topPx = TOP_PAD_PX + minSlot * SLOT_HEIGHT_PX + EVENT_GAP_PX;
    const heightPx =
      Math.max(SLOT_HEIGHT_PX, ((endMins - startMins) / 30) * SLOT_HEIGHT_PX) -
      EVENT_GAP_PX * 2;

    return (
      <div
        style={{ top: `${topPx}px`, height: `${heightPx}px` }}
        className="pointer-events-none absolute inset-x-1 z-20 flex flex-col justify-between overflow-hidden rounded-xl border-2 border-dashed border-[#0297DE] bg-[#0297DE]/15 px-2.5 py-1 text-xs font-bold text-[#0297DE] shadow-2xs"
      >
        <span className="tabular-nums">
          {formatMinutesToTime(startMins)} – {formatMinutesToTime(endMins)}
        </span>
        <span className="text-[10px] font-semibold text-[#026aa1]">
          + {vi.bookings.newBooking}
        </span>
      </div>
    );
  };

  const renderDayColumnSessions = (daySessions: ScheduleSessionItem[], compact = false) => {
    return daySessions.map((s) => {
      const startMins = getMinutesFromMidnightHCM(s.startIso);
      const endMins = getMinutesFromMidnightHCM(s.endIso);
      const clampedStart = Math.max(START_HOUR * 60, Math.min(END_HOUR * 60 - 30, startMins));
      const clampedEnd = Math.max(clampedStart + 30, Math.min(END_HOUR * 60, endMins));

      const topPx =
        TOP_PAD_PX + ((clampedStart - START_HOUR * 60) / 30) * SLOT_HEIGHT_PX + EVENT_GAP_PX;
      const heightPx =
        ((clampedEnd - clampedStart) / 30) * SLOT_HEIGHT_PX - EVENT_GAP_PX * 2;
      const hasConflict = conflictSessionIds.has(s.id);

      return (
        <Link
          key={s.id}
          href={`/bookings/${s.bookingId}`}
          onPointerDown={(e) => e.stopPropagation()}
          style={{ top: `${topPx}px`, height: `${heightPx}px` }}
          className={cn(
            "absolute inset-x-1 z-10 overflow-hidden rounded-xl border px-2.5 py-1 text-xs shadow-2xs transition-all hover:z-20 hover:shadow-md",
            hasConflict
              ? "border-amber-400 bg-amber-50 text-amber-950 hover:border-amber-500"
              : "border-[#0297DE]/35 bg-[#e6f5fd] text-foreground hover:border-[#0297DE] hover:bg-[#d8effc]"
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span
              className={cn(
                "truncate font-bold tabular-nums",
                hasConflict ? "text-amber-800" : "text-[#0297DE]"
              )}
            >
              {formatTimeVN(s.startIso)} – {formatTimeVN(s.endIso)}
            </span>
            {hasConflict && (
              <AlertTriangle
                className="h-3.5 w-3.5 shrink-0 text-amber-600"
                aria-label={vi.schedule.conflictAria}
              />
            )}
          </div>
          <p className="truncate font-bold text-foreground">{s.bookingTitle}</p>
          {!compact && heightPx >= 56 && (
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
              <span className="truncate font-medium text-foreground/80">{s.clientName}</span>
              {s.location && (
                <span className="inline-flex items-center gap-0.5 truncate">
                  <MapPin className="h-3 w-3 shrink-0 text-[#0297DE]" />
                  <span className="truncate">{s.location}</span>
                </span>
              )}
            </div>
          )}
        </Link>
      );
    });
  };

  const activeDayMeta = useMemo(() => getDateMeta(anchorDate), [anchorDate]);
  const activeDaySessions = sessionsByDay.get(anchorDate) ?? [];

  return (
    <div className="space-y-4">
      {conflictPairs.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
          <div className="flex items-center gap-2 font-semibold text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>{vi.schedule.conflictNotice(conflictPairs.length)}</span>
          </div>
          <ul className="mt-1.5 list-disc space-y-1 pl-6">
            {conflictPairs.slice(0, 5).map((pair) => (
              <li key={pair.id}>
                <span className="font-semibold">{pair.dateLabel}:</span>{" "}
                <Link
                  href={`/bookings/${pair.first.bookingId}`}
                  className="font-medium underline hover:text-[#0297DE]"
                >
                  {pair.first.shortCode} ({formatTimeVN(pair.first.startIso)}–
                  {formatTimeVN(pair.first.endIso)})
                </Link>{" "}
                {vi.schedule.conflictWith}{" "}
                <Link
                  href={`/bookings/${pair.second.bookingId}`}
                  className="font-medium underline hover:text-[#0297DE]"
                >
                  {pair.second.shortCode} ({formatTimeVN(pair.second.startIso)}–
                  {formatTimeVN(pair.second.endIso)})
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Thanh điều hướng lịch & Bộ chuyển Ngày / Tuần / Tháng */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            aria-label={vi.dashboard.calendar.prevMonthAria}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-white text-foreground shadow-2xs hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleToday}
            className="h-9 rounded-xl border border-border bg-white px-4 text-xs font-semibold text-foreground shadow-2xs hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE] cursor-pointer sm:text-sm"
          >
            {vi.schedule.today}
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label={vi.dashboard.calendar.nextMonthAria}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-white text-foreground shadow-2xs hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <h1 className="ml-1.5 text-lg font-bold tracking-tight text-foreground sm:text-xl">
            {headingLabel}
          </h1>
        </div>

        {/* Segmented Pill Toggle: Ngày / Tuần / Tháng */}
        <div className="inline-flex items-center rounded-full border border-border bg-white p-1 shadow-2xs">
          {(
            [
              { key: "day", label: vi.schedule.dayView },
              { key: "week", label: vi.schedule.weekView },
              { key: "month", label: vi.schedule.monthView },
            ] as const
          ).map((tab) => {
            const active = mode === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setMode(tab.key)}
                className={cn(
                  "rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer sm:text-sm",
                  active
                    ? "bg-[#0297DE] text-white shadow-2xs"
                    : "text-muted-foreground hover:text-[#0297DE]"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Ghi chú hướng dẫn kéo dọc chọn giờ */}
      {mode !== "month" && (
        <p className="text-xs text-muted-foreground sm:text-sm">
          {vi.schedule.dragHelperPrefix}
          <span className="font-semibold text-[#0297DE]">
            {vi.schedule.dragHelperHighlight}
          </span>
          {vi.schedule.dragHelperSuffix}
        </p>
      )}

      {/* CHẾ ĐỘ NGÀY */}
      {mode === "day" && (
        <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-2xs">
          {/* Header Ngày */}
          <div className="flex items-center justify-between gap-3 border-b border-border bg-white px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-accent text-[#0297DE]">
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  {activeDayMeta.shortWeekday}
                </span>
                <span className="text-lg font-extrabold leading-none tabular-nums">
                  {activeDayMeta.day}
                </span>
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground sm:text-lg">
                  {vi.schedule.fullDateHeading(
                    activeDayMeta.fullWeekday,
                    activeDayMeta.day,
                    activeDayMeta.month,
                    activeDayMeta.year
                  )}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {vi.schedule.daySessionCount(activeDaySessions.length)}
                </p>
              </div>
            </div>

            <Link
              href={`/bookings/new?date=${anchorDate}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0297DE] px-3.5 text-xs font-semibold text-white shadow-2xs hover:bg-[#0297DE]/90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{vi.bookings.newBooking}</span>
            </Link>
          </div>

          {/* Trục giờ 06:00 - 22:00 */}
          <div className="max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-[72px_1fr]">
              {renderHourAxis()}

              {/* Vùng kéo dọc chọn giờ */}
              <div
                onPointerDown={(e) => handleColumnPointerDown(e, anchorDate)}
                onPointerMove={handleColumnPointerMove}
                onPointerUp={handleColumnPointerUp}
                style={{ height: `${CONTAINER_HEIGHT_PX}px` }}
                className="relative select-none bg-white cursor-crosshair"
              >
                {renderGridSlots()}

                {activeDaySessions.length === 0 && !dragSelection && (
                  <div
                    // Đặt giữa ô 08:30–09:00 (nằm sẵn trong vùng nhìn thấy, không bị đường kẻ cắt ngang)
                    style={{ top: `${TOP_PAD_PX + SLOT_HEIGHT_PX * 5.5}px` }}
                    className="pointer-events-none absolute inset-x-0 z-[2] -translate-y-1/2 text-center text-xs text-muted-foreground sm:text-sm"
                  >
                    {vi.schedule.emptyDaySessions}
                  </div>
                )}

                {renderDragOverlay(anchorDate)}
                {renderDayColumnSessions(activeDaySessions)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CHẾ ĐỘ TUẦN */}
      {mode === "week" && (
        <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-2xs">
          {/* MỘT khung cuộn duy nhất cho cả tiêu đề lẫn lưới giờ:
              thanh cuộn dọc chiếm chỗ như nhau ở cả hai nên các cột luôn thẳng hàng tuyệt đối. */}
          <div className="max-h-[70vh] overflow-auto [scrollbar-gutter:stable]">
            <div className="min-w-[860px]">
              {/* Hàng tiêu đề 7 ngày – dính ở đầu khung khi cuộn dọc */}
              <div className="sticky top-0 z-30 grid grid-cols-[72px_repeat(7,minmax(0,1fr))] border-b border-border bg-white">
                <div className="sticky left-0 z-10 border-r border-border bg-white" />
                {weekDays.map((day, idx) => (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => {
                      setAnchorDate(day.dateKey);
                      setMode("day");
                    }}
                    className={cn(
                      "flex h-14 items-center justify-center gap-2 whitespace-nowrap border-r border-border text-xs font-semibold transition-colors last:border-r-0 hover:bg-accent/50 cursor-pointer",
                      day.isToday ? "bg-accent/60 text-[#0297DE]" : "bg-white text-muted-foreground"
                    )}
                  >
                    <span className="tabular-nums">{vi.schedule.weekdays[idx]}</span>
                    <span
                      className={cn(
                        "inline-flex h-7 w-7 items-center justify-center rounded-full font-bold tabular-nums",
                        day.isToday
                          ? "bg-[#0297DE] text-white shadow-2xs"
                          : "text-foreground"
                      )}
                    >
                      {day.dayNumber}
                    </span>
                  </button>
                ))}
              </div>

              {/* Lưới giờ 7 cột – dùng đúng cùng grid template với hàng tiêu đề */}
              <div className="grid grid-cols-[72px_repeat(7,minmax(0,1fr))]">
                {renderHourAxis()}

                {/* 7 cột ngày */}
                {weekDays.map((day) => {
                  const daySessions = sessionsByDay.get(day.dateKey) ?? [];
                  return (
                    <div
                      key={day.dateKey}
                      onPointerDown={(e) => handleColumnPointerDown(e, day.dateKey)}
                      onPointerMove={handleColumnPointerMove}
                      onPointerUp={handleColumnPointerUp}
                      style={{ height: `${CONTAINER_HEIGHT_PX}px` }}
                      className={cn(
                        "relative select-none border-r border-border last:border-r-0 cursor-crosshair",
                        day.isToday ? "bg-accent/35" : "bg-white"
                      )}
                    >
                      {renderGridSlots()}
                      {renderDragOverlay(day.dateKey)}
                      {renderDayColumnSessions(daySessions, true)}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CHẾ ĐỘ THÁNG */}
      {mode === "month" && (
        <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-2xs">
          <div className="grid grid-cols-7 border-b border-border bg-white text-xs font-bold text-muted-foreground">
            {vi.schedule.weekdays.map((wd) => (
              <div
                key={wd}
                className="flex justify-end border-r border-border px-2 py-2.5 last:border-r-0 sm:px-2.5"
              >
                <span className="inline-flex min-w-6 justify-center whitespace-nowrap">{wd}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {monthCells.map((cell, cellIdx) => {
              const daySessions = sessionsByDay.get(cell.dateKey) ?? [];
              const isLastCol = cellIdx % 7 === 6;
              const isLastRow = cellIdx >= monthCells.length - 7;
              return (
                <div
                  key={cell.dateKey}
                  onClick={() => {
                    setAnchorDate(cell.dateKey);
                    setMode("day");
                  }}
                  className={cn(
                    "min-h-24 border-b border-r border-border p-2 text-xs transition-colors hover:bg-accent/40 cursor-pointer sm:min-h-32 sm:p-2.5",
                    isLastCol && "border-r-0",
                    isLastRow && "border-b-0",
                    !cell.inCurrentMonth && "bg-muted/40 text-muted-foreground/50",
                    cell.isToday && "bg-accent/50"
                  )}
                >
                  <div className="mb-1.5 flex justify-end">
                    <span
                      className={cn(
                        "inline-flex h-6 w-6 items-center justify-center rounded-full font-semibold tabular-nums",
                        cell.isToday
                          ? "bg-[#0297DE] text-white font-bold shadow-2xs"
                          : cell.inCurrentMonth
                          ? "text-foreground"
                          : "text-muted-foreground/50"
                      )}
                    >
                      {cell.dayNumber}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {daySessions.map((s) => {
                      const hasConflict = conflictSessionIds.has(s.id);
                      return (
                        <Link
                          key={s.id}
                          href={`/bookings/${s.bookingId}`}
                          onClick={(e) => e.stopPropagation()}
                          className={cn(
                            "block truncate rounded-md px-2 py-1 text-[11px] font-semibold transition-opacity hover:opacity-90",
                            hasConflict
                              ? "bg-amber-600 text-white"
                              : "bg-[#0297DE] text-white"
                          )}
                          title={`${hasConflict ? vi.schedule.conflictTitlePrefix : ""}${formatTimeVN(s.startIso)} ${s.bookingTitle} - ${s.clientName}`}
                        >
                          {formatTimeVN(s.startIso)} {s.clientName}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}