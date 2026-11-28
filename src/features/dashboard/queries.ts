import { createClient } from "@/lib/supabase/server";
import { calcPaidPercent, formatVND } from "@/lib/money";
import { parseTstzRange, getDateKeyHCM, formatDateVN } from "@/lib/date";
import { getMonthlyFinanceReport, type FinanceMonthReport } from "@/features/finance/queries";
import type { BookingStatusValue } from "@/features/bookings/schema";

export interface DashboardBookingCard {
  id: string;
  shortCode: string;
  title: string;
  status: BookingStatusValue;
  total_price: number;
  clientName: string;
  paidPercent: number;
}

export interface DashboardUpcomingSession {
  id: string;
  bookingId: string;
  shortCode: string;
  bookingTitle: string;
  clientName: string;
  startIso: string;
  endIso: string;
  location: string | null;
}

export interface DashboardActionItem {
  id: string;
  tone: "urgent" | "warning" | "info";
  title: string;
  detail: string;
  href: string;
  ctaLabel: string;
}

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

export async function getDashboardSummary(monthStart: string, todayKey: string): Promise<{
  bookings: DashboardBookingCard[];
  upcomingSessions: DashboardUpcomingSession[];
  financeReport: FinanceMonthReport | null;
  albumsWaitingCount: number;
  actionItems: DashboardActionItem[];
}> {
  const supabase = await createClient();

  const [
    { data: bookingRows, error: bErr },
    { data: finRows, error: fErr },
    { data: sessionRows, error: sErr },
    financeReport,
    { data: albumRows, error: aErr },
  ] = await Promise.all([
    supabase
      .from("bookings")
      .select("id, code, title, status, total_price, clients(name)")
      .neq("status", "cancelled")
      .order("created_at", { ascending: false }),
    supabase.from("v_booking_financials").select("booking_id, paid"),
    supabase
      .from("booking_sessions")
      .select("id, during, location, bookings!inner(id, code, title, status, clients(name))")
      .neq("bookings.status", "cancelled")
      .order("during", { ascending: true }),
    getMonthlyFinanceReport(monthStart),
    supabase
      .from("albums")
      .select("id, title, status, due_date")
      .in("status", ["awaiting_client", "client_selecting", "client_done", "retouching"]),
  ]);

  if (bErr) throw new Error(bErr.message);
  if (fErr) throw new Error(fErr.message);
  if (sErr) throw new Error(sErr.message);
  if (aErr) throw new Error(aErr.message);

  const paidMap = new Map<string, number>();
  for (const f of finRows ?? []) {
    if (f.booking_id) {
      paidMap.set(f.booking_id, Number(f.paid ?? 0));
    }
  }

  const actionItems: DashboardActionItem[] = [];

  const bookings: DashboardBookingCard[] = (bookingRows ?? []).map((row) => {
    const client = unwrapOne(row.clients as { name: string } | null);
    const total = Number(row.total_price ?? 0);
    const paid = paidMap.get(row.id) ?? 0;
    const remaining = Math.max(0, total - paid);
    const shortCode = `#${row.code.slice(-6)}`;
    const clientName = client?.name ?? "Khách lẻ";

    if (row.status === "completed" && remaining > 0) {
      actionItems.push({
        id: `debt-${row.id}`,
        tone: "warning",
        title: `Lịch hoàn thành còn nợ ${formatVND(remaining)}`,
        detail: `${shortCode} • ${row.title} (${clientName})`,
        href: `/bookings/${row.id}`,
        ctaLabel: "Thu nốt",
      });
    }

    return {
      id: row.id,
      shortCode,
      title: row.title,
      status: row.status,
      total_price: total,
      clientName,
      paidPercent: calcPaidPercent(paid, total),
    };
  });

  const upcomingSessions: DashboardUpcomingSession[] = [];
  let todaySessionsCount = 0;

  for (const row of sessionRows ?? []) {
    const parsed = parseTstzRange(row.during);
    if (!parsed) continue;

    const startIso = parsed.start.toISOString();
    const sessionDay = getDateKeyHCM(startIso);
    if (sessionDay < todayKey) continue;

    if (sessionDay === todayKey) {
      todaySessionsCount += 1;
    }

    if (upcomingSessions.length >= 6) continue;

    const b = unwrapOne(
      row.bookings as {
        id: string;
        code: string;
        title: string;
        status: BookingStatusValue;
        clients: { name: string } | null;
      } | null
    );
    if (!b) continue;

    const c = unwrapOne(b.clients);
    upcomingSessions.push({
      id: row.id,
      bookingId: b.id,
      shortCode: `#${b.code.slice(-6)}`,
      bookingTitle: b.title,
      clientName: c?.name ?? "Khách lẻ",
      startIso,
      endIso: parsed.end.toISOString(),
      location: row.location,
    });
  }

  if (todaySessionsCount > 0) {
    actionItems.unshift({
      id: "today-sessions",
      tone: "info",
      title: `Hôm nay có ${todaySessionsCount} ca chụp`,
      detail: "Kiểm tra giờ hẹn, địa điểm và nhân sự trước khi xuất phát",
      href: "/bookings/schedule",
      ctaLabel: "Xem lịch",
    });
  }

  let albumsWaitingCount = 0;
  for (const al of albumRows ?? []) {
    if (al.status === "client_done" || al.status === "retouching") {
      albumsWaitingCount += 1;
    }
    if (al.status === "client_done") {
      actionItems.unshift({
        id: `album-done-${al.id}`,
        tone: "urgent",
        title: `Khách đã chốt ảnh retouch: ${al.title}`,
        detail: "Lấy danh sách mã ảnh và chuyển sang giai đoạn retouch",
        href: "/albums",
        ctaLabel: "Mở album",
      });
    } else if (
      al.due_date &&
      al.due_date < todayKey &&
      (al.status === "awaiting_client" || al.status === "client_selecting")
    ) {
      actionItems.push({
        id: `album-overdue-${al.id}`,
        tone: "warning",
        title: `Album quá hạn chọn ảnh (${formatDateVN(al.due_date)})`,
        detail: al.title,
        href: "/albums",
        ctaLabel: "Nhắc khách",
      });
    }
  }

  return {
    bookings,
    upcomingSessions,
    financeReport,
    albumsWaitingCount,
    actionItems: actionItems.slice(0, 6),
  };
}