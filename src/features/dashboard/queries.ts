import { createClient } from "@/lib/supabase/server";
import { formatVND } from "@/lib/money";
import { parseTstzRange, getDateKeyHCM, formatDateVN } from "@/lib/date";
import { getMonthlyFinanceReport, type FinanceMonthReport } from "@/features/finance/queries";
import type { BookingStatusValue } from "@/features/bookings/schema";
import { vi } from "@/i18n/vi";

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

export interface DashboardAlbumDueItem {
  id: string;
  title: string;
  status: string;
  dueDate: string | null;
  isDueToday: boolean;
  isOverdue: boolean;
}

export interface DashboardCalendarDayItem {
  dateKey: string;
  sessions: {
    id: string;
    bookingId: string;
    shortCode: string;
    title: string;
    clientName: string;
    startIso: string;
    endIso: string;
  }[];
  dueAlbums: {
    id: string;
    title: string;
    status: string;
  }[];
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
  todaySessionsCount: number;
  albumsDueTodayCount: number;
  albumsWaitingCount: number;
  upcomingSessions: DashboardUpcomingSession[];
  dueAlbums: DashboardAlbumDueItem[];
  calendarDays: Record<string, DashboardCalendarDayItem>;
  financeReport: FinanceMonthReport | null;
  actionItems: DashboardActionItem[];
}> {
  const supabase = await createClient();

  const [
    { data: completedBookingRows, error: bErr },
    { data: debtFinRows, error: fErr },
    { data: sessionRows, error: sErr },
    financeReport,
    { data: albumRows, error: aErr },
  ] = await Promise.all([
    supabase
      .from("bookings")
      .select("id, code, title, total_price, clients(name)")
      .eq("status", "completed")
      .order("created_at", { ascending: false }),
    supabase
      .from("v_booking_financials")
      .select("booking_id, paid, remaining")
      .gt("remaining", 0),
    supabase
      .from("booking_sessions")
      .select("id, during, location, bookings!inner(id, code, title, status, clients(name))")
      .neq("bookings.status", "cancelled")
      .order("during", { ascending: true }),
    getMonthlyFinanceReport(monthStart),
    supabase
      .from("albums")
      .select("id, title, status, due_date")
      .neq("status", "delivered")
      .order("due_date", { ascending: true }),
  ]);

  if (bErr) throw new Error(bErr.message);
  if (fErr) throw new Error(fErr.message);
  if (sErr) throw new Error(sErr.message);
  if (aErr) throw new Error(aErr.message);

  const paidMap = new Map<string, number>();
  for (const f of debtFinRows ?? []) {
    if (f.booking_id) {
      paidMap.set(f.booking_id, Number(f.paid ?? 0));
    }
  }

  const actionItems: DashboardActionItem[] = [];

  for (const row of completedBookingRows ?? []) {
    if (!paidMap.has(row.id)) continue;
    const client = unwrapOne(row.clients as { name: string } | null);
    const total = Number(row.total_price ?? 0);
    const paid = paidMap.get(row.id) ?? 0;
    const remaining = Math.max(0, total - paid);
    if (remaining <= 0) continue;

    const shortCode = `#${row.code.slice(-6)}`;
    const clientName = client?.name ?? vi.clients.walkInClient;

    actionItems.push({
      id: `debt-${row.id}`,
      tone: "warning",
      title: vi.dashboard.actionItems.debtTitle(formatVND(remaining)),
      detail: `${shortCode} • ${row.title} (${clientName})`,
      href: `/bookings/${row.id}`,
      ctaLabel: vi.dashboard.actionItems.debtCta,
    });
  }

  const calendarDays: Record<string, DashboardCalendarDayItem> = {};
  const ensureDay = (key: string) => {
    if (!calendarDays[key]) {
      calendarDays[key] = { dateKey: key, sessions: [], dueAlbums: [] };
    }
    return calendarDays[key];
  };

  const upcomingSessions: DashboardUpcomingSession[] = [];
  let todaySessionsCount = 0;

  for (const row of sessionRows ?? []) {
    const parsed = parseTstzRange(row.during);
    if (!parsed) continue;

    const startIso = parsed.start.toISOString();
    const endIso = parsed.end.toISOString();
    const sessionDay = getDateKeyHCM(startIso);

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
    const shortCode = `#${b.code.slice(-6)}`;
    const clientName = c?.name ?? vi.clients.walkInClient;

    ensureDay(sessionDay).sessions.push({
      id: row.id,
      bookingId: b.id,
      shortCode,
      title: b.title,
      clientName,
      startIso,
      endIso,
    });

    if (sessionDay < todayKey) continue;

    if (sessionDay === todayKey) {
      todaySessionsCount += 1;
    }

    if (upcomingSessions.length < 6) {
      upcomingSessions.push({
        id: row.id,
        bookingId: b.id,
        shortCode,
        bookingTitle: b.title,
        clientName,
        startIso,
        endIso,
        location: row.location,
      });
    }
  }

  let albumsDueTodayCount = 0;
  let albumsWaitingCount = 0;
  const dueAlbums: DashboardAlbumDueItem[] = [];

  for (const al of albumRows ?? []) {
    if (["client_done", "retouching", "ready"].includes(al.status)) {
      albumsWaitingCount += 1;
    }

    if (al.due_date) {
      ensureDay(al.due_date).dueAlbums.push({
        id: al.id,
        title: al.title,
        status: al.status,
      });
    }

    const isDueToday = al.due_date === todayKey;
    const isOverdue = Boolean(al.due_date && al.due_date < todayKey);

    if (isDueToday) {
      albumsDueTodayCount += 1;
      actionItems.unshift({
        id: `album-today-${al.id}`,
        tone: "urgent",
        title: vi.dashboard.actionItems.albumTodayTitle(al.title),
        detail: vi.dashboard.actionItems.albumTodayDetail,
        href: "/albums",
        ctaLabel: vi.dashboard.actionItems.albumTodayCta,
      });
    } else if (al.status === "client_done") {
      actionItems.unshift({
        id: `album-done-${al.id}`,
        tone: "info",
        title: vi.dashboard.actionItems.albumDoneTitle(al.title),
        detail: vi.dashboard.actionItems.albumDoneDetail,
        href: "/albums",
        ctaLabel: vi.dashboard.actionItems.albumDoneCta,
      });
    } else if (isOverdue && al.due_date) {
      actionItems.push({
        id: `album-overdue-${al.id}`,
        tone: "warning",
        title: vi.dashboard.actionItems.albumOverdueTitle(formatDateVN(al.due_date)),
        detail: al.title,
        href: "/albums",
        ctaLabel: vi.dashboard.actionItems.albumOverdueCta,
      });
    }

    if (isDueToday || isOverdue || ["client_done", "retouching", "ready"].includes(al.status)) {
      dueAlbums.push({
        id: al.id,
        title: al.title,
        status: al.status,
        dueDate: al.due_date,
        isDueToday,
        isOverdue,
      });
    }
  }

  return {
    todaySessionsCount,
    albumsDueTodayCount,
    albumsWaitingCount,
    upcomingSessions,
    dueAlbums: dueAlbums.slice(0, 6),
    calendarDays,
    financeReport,
    actionItems: actionItems.slice(0, 6),
  };
}