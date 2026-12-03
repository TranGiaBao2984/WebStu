"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, Clock, ChevronLeft, ChevronRight } from "lucide-react";
import { getDateKeyHCM, getMonthGridHCM, shiftYearMonth } from "@/lib/date";
import { vi } from "@/i18n/vi";
import { cn } from "@/lib/utils";

const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES_STEP_5 = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));
const QUICK_SLOTS_24H = [
  "07:30",
  "08:00",
  "09:00",
  "10:00",
  "13:30",
  "14:00",
  "15:00",
  "16:00",
  "17:30",
  "19:00",
];

function isoToVnDate(iso?: string): string {
  if (!iso) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function vnDateToIso(vnText: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(vnText.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function formatDigitsAsVnDate(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function normalizeTime24(raw: string): string | null {
  const trimmed = raw.trim();
  const colonMatch = /^(\d{1,2}):(\d{1,2})$/.exec(trimmed);
  if (colonMatch) {
    const h = Number(colonMatch[1]);
    const m = Number(colonMatch[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }
    return null;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 4) {
    const h = Number(digits.slice(0, 2));
    const m = Number(digits.slice(2, 4));
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }
  }
  return null;
}

function formatDigitsAsTime24(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

export interface VnDateInputProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
  allowClear?: boolean;
}

export function VnDateInput({
  value = "",
  onChange,
  placeholder = vi.dateTimePicker.datePlaceholder,
  disabled = false,
  className,
  id,
  name,
  allowClear = true,
}: VnDateInputProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [viewMonth, setViewMonth] = useState(() =>
    value && value.length >= 7 ? value.slice(0, 7) : getDateKeyHCM().slice(0, 7)
  );

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  const monthCells = useMemo(() => getMonthGridHCM(viewMonth), [viewMonth]);
  const displayedValue = isEditing ? draftText : isoToVnDate(value);

  const openCalendar = () => {
    if (disabled) return;
    setViewMonth(value && value.length >= 7 ? value.slice(0, 7) : getDateKeyHCM().slice(0, 7));
    setOpen(true);
  };

  const handleTextChange = (raw: string) => {
    const formatted = formatDigitsAsVnDate(raw);
    setDraftText(formatted);
    if (formatted === "") {
      onChange?.("");
      return;
    }
    const iso = vnDateToIso(formatted);
    if (iso) {
      onChange?.(iso);
      setViewMonth(iso.slice(0, 7));
    }
  };

  const handleBlur = () => {
    if (isEditing) {
      const iso = vnDateToIso(draftText);
      if (iso) {
        onChange?.(iso);
      } else if (!draftText.trim()) {
        onChange?.("");
      }
      setIsEditing(false);
    }
  };

  const monthNum = Number(viewMonth.slice(5, 7));
  const yearNum = Number(viewMonth.slice(0, 4));

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <input
          id={id}
          name={name}
          type="text"
          inputMode="numeric"
          disabled={disabled}
          placeholder={placeholder}
          value={displayedValue}
          onFocus={() => {
            setDraftText(isoToVnDate(value));
            setIsEditing(true);
          }}
          onChange={(e) => handleTextChange(e.target.value)}
          onBlur={handleBlur}
          className={cn(
            "flex h-10 w-full rounded-md border border-input bg-background px-3 py-1 pr-9 text-sm shadow-xs tabular-nums transition-colors placeholder:text-muted-foreground focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20 disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => (open ? setOpen(false) : openCalendar())}
          aria-label={vi.dateTimePicker.openCalendarAria}
          className="absolute right-2 flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-[#0297DE] disabled:pointer-events-none cursor-pointer"
        >
          <Calendar className="h-4 w-4" />
        </button>
      </div>

      {open && (
        <div className="absolute left-0 z-50 mt-1.5 w-72 rounded-2xl border border-border bg-white p-3.5 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setViewMonth((m) => shiftYearMonth(m, -1))}
              aria-label={vi.dateTimePicker.prevMonthAria}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-white text-muted-foreground hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-bold text-foreground">
              {vi.dateTimePicker.monthYearLabel(monthNum, yearNum)}
            </span>
            <button
              type="button"
              onClick={() => setViewMonth((m) => shiftYearMonth(m, 1))}
              aria-label={vi.dateTimePicker.nextMonthAria}
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-white text-muted-foreground hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-bold text-muted-foreground">
            {vi.dateTimePicker.weekdays.map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {monthCells.map((cell) => {
              const isSelected = value === cell.dateKey;
              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => {
                    onChange?.(cell.dateKey);
                    setIsEditing(false);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex h-8 w-full items-center justify-center rounded-lg text-xs font-medium tabular-nums transition-colors cursor-pointer",
                    !cell.inCurrentMonth && "text-muted-foreground/40",
                    cell.inCurrentMonth && !isSelected && "text-foreground hover:bg-accent hover:text-[#0297DE]",
                    cell.isToday && !isSelected && "ring-1 ring-[#0297DE] font-bold text-[#0297DE]",
                    isSelected && "bg-[#0297DE] font-bold text-white shadow-2xs"
                  )}
                >
                  {cell.dayNumber}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-xs">
            <button
              type="button"
              onClick={() => {
                const today = getDateKeyHCM();
                onChange?.(today);
                setViewMonth(today.slice(0, 7));
                setIsEditing(false);
                setOpen(false);
              }}
              className="font-semibold text-[#0297DE] hover:underline cursor-pointer"
            >
              {vi.dateTimePicker.todayBtn}
            </button>

            {allowClear && value && (
              <button
                type="button"
                onClick={() => {
                  onChange?.("");
                  setIsEditing(false);
                  setOpen(false);
                }}
                className="font-medium text-muted-foreground hover:text-destructive cursor-pointer"
              >
                {vi.dateTimePicker.clearBtn}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export interface VnTimeInputProps {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
}

export function VnTimeInput({
  value = "",
  onChange,
  placeholder = vi.dateTimePicker.timePlaceholder,
  disabled = false,
  className,
  id,
  name,
}: VnTimeInputProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState("");

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  const parsedParts = useMemo(() => {
    const norm = normalizeTime24(value);
    if (!norm) return { hour: "", minute: "" };
    const [h, m] = norm.split(":");
    return { hour: h, minute: m };
  }, [value]);

  const displayedValue = isEditing ? draftText : (normalizeTime24(value) ?? value);

  const handleTextChange = (raw: string) => {
    const formatted = formatDigitsAsTime24(raw);
    setDraftText(formatted);
    if (formatted === "") {
      onChange?.("");
      return;
    }
    const norm = normalizeTime24(formatted);
    if (norm && formatted.length === 5) {
      onChange?.(norm);
    }
  };

  const handleBlur = () => {
    if (isEditing) {
      const norm = normalizeTime24(draftText);
      if (norm) {
        onChange?.(norm);
      } else if (!draftText.trim()) {
        onChange?.("");
      }
      setIsEditing(false);
    }
  };

  const selectHour = (hh: string) => {
    const mm = parsedParts.minute || "00";
    setIsEditing(false);
    onChange?.(`${hh}:${mm}`);
  };

  const selectMinute = (mm: string) => {
    const hh = parsedParts.hour || "09";
    setIsEditing(false);
    onChange?.(`${hh}:${mm}`);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <input
          id={id}
          name={name}
          type="text"
          inputMode="numeric"
          disabled={disabled}
          placeholder={placeholder}
          value={displayedValue}
          onFocus={() => {
            setDraftText(normalizeTime24(value) ?? value);
            setIsEditing(true);
          }}
          onChange={(e) => handleTextChange(e.target.value)}
          onBlur={handleBlur}
          className={cn(
            "flex h-10 w-full rounded-md border border-input bg-background px-3 py-1 pr-9 text-sm shadow-xs tabular-nums transition-colors placeholder:text-muted-foreground focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20 disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((v) => !v)}
          aria-label={vi.dateTimePicker.openTimeAria}
          className="absolute right-2 flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-[#0297DE] disabled:pointer-events-none cursor-pointer"
        >
          <Clock className="h-4 w-4" />
        </button>
      </div>

      {open && (
        <div className="absolute left-0 z-50 mt-1.5 w-64 rounded-2xl border border-border bg-white p-3 shadow-xl">
          <div className="grid grid-cols-2 gap-2">
            {/* Cột Giờ 00 -> 23 */}
            <div>
              <p className="mb-1.5 text-center text-[11px] font-bold text-muted-foreground">
                {vi.dateTimePicker.hourColumnTitle}
              </p>
              <div className="max-h-44 space-y-0.5 overflow-y-auto rounded-xl border border-border bg-muted/30 p-1">
                {HOURS_24.map((hh) => {
                  const active = parsedParts.hour === hh;
                  return (
                    <button
                      key={hh}
                      type="button"
                      onClick={() => selectHour(hh)}
                      className={cn(
                        "w-full rounded-lg py-1 text-center font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer",
                        active
                          ? "bg-[#0297DE] text-white shadow-2xs"
                          : "text-foreground hover:bg-accent hover:text-[#0297DE]"
                      )}
                    >
                      {hh} giờ
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cột Phút 00 -> 55 */}
            <div>
              <p className="mb-1.5 text-center text-[11px] font-bold text-muted-foreground">
                {vi.dateTimePicker.minuteColumnTitle}
              </p>
              <div className="max-h-44 space-y-0.5 overflow-y-auto rounded-xl border border-border bg-muted/30 p-1">
                {MINUTES_STEP_5.map((mm) => {
                  const active = parsedParts.minute === mm;
                  return (
                    <button
                      key={mm}
                      type="button"
                      onClick={() => selectMinute(mm)}
                      className={cn(
                        "w-full rounded-lg py-1 text-center font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer",
                        active
                          ? "bg-[#0297DE] text-white shadow-2xs"
                          : "text-foreground hover:bg-accent hover:text-[#0297DE]"
                      )}
                    >
                      {mm} phút
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Khung giờ nhanh 24h */}
          <div className="mt-2.5 border-t border-border pt-2">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {vi.dateTimePicker.quickSlotsLabel}
            </p>
            <div className="flex flex-wrap gap-1">
              {QUICK_SLOTS_24H.map((slot) => {
                const active = (normalizeTime24(value) ?? "") === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      setIsEditing(false);
                      onChange?.(slot);
                      setOpen(false);
                    }}
                    className={cn(
                      "rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums transition-colors cursor-pointer",
                      active
                        ? "border-[#0297DE] bg-[#0297DE] text-white"
                        : "border-border bg-white text-foreground hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE]"
                    )}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-2.5 flex justify-end border-t border-border pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg bg-[#0297DE] px-3 py-1 text-xs font-semibold text-white hover:bg-[#0297DE]/90 cursor-pointer"
            >
              {vi.dateTimePicker.doneBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
