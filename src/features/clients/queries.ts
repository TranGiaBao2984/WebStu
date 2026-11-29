import { createClient } from "@/lib/supabase/server";
import { parseTstzRange } from "@/lib/date";
import { sanitizePostgrestSearch } from "@/lib/validation";
import type { Database } from "@/types/database";

export type ClientRow = Database["public"]["Tables"]["clients"]["Row"];

export interface ClientWithStats extends ClientRow {
  sessionsCount: number;
  totalSpent: number;
  isReturning: boolean;
  lastSessionDate: string | null;
}

export async function listClientsWithStats(search?: string): Promise<ClientWithStats[]> {
  const supabase = await createClient();

  let query = supabase
    .from("clients")
    .select("*")
    .order("created_at", { ascending: false });

  const cleanSearch = search ? sanitizePostgrestSearch(search) : "";
  if (cleanSearch) {
    const digitsOnly = cleanSearch.replace(/\D/g, "");
    if (digitsOnly.length >= 3) {
      query = query.or(`name.ilike.%${cleanSearch}%,phone.ilike.%${digitsOnly}%`);
    } else {
      query = query.ilike("name", `%${cleanSearch}%`);
    }
  }

  const [{ data: clients, error: clientErr }, { data: bookings, error: bookErr }] =
    await Promise.all([
      query,
      supabase
        .from("bookings")
        .select("client_id, status, total_price, created_at, booking_sessions(during)")
        .neq("status", "cancelled"),
    ]);

  if (clientErr) throw new Error(clientErr.message);
  if (bookErr) throw new Error(bookErr.message);

  const statsMap = new Map<
    string,
    { sessionsCount: number; totalSpent: number; lastTimestamp: number; lastIso: string | null }
  >();

  for (const b of bookings ?? []) {
    const prev = statsMap.get(b.client_id) ?? {
      sessionsCount: 0,
      totalSpent: 0,
      lastTimestamp: 0,
      lastIso: null,
    };
    prev.sessionsCount += 1;
    if (b.status === "completed") {
      prev.totalSpent += Number(b.total_price ?? 0);
    }

    const sessions = (b.booking_sessions as { during: string }[] | null) ?? [];
    for (const s of sessions) {
      const parsed = parseTstzRange(s.during);
      if (parsed && parsed.start.getTime() > prev.lastTimestamp) {
        prev.lastTimestamp = parsed.start.getTime();
        prev.lastIso = parsed.start.toISOString();
      }
    }

    if (sessions.length === 0 && b.created_at) {
      const createdTs = new Date(b.created_at).getTime();
      if (!Number.isNaN(createdTs) && createdTs > prev.lastTimestamp) {
        prev.lastTimestamp = createdTs;
        prev.lastIso = b.created_at;
      }
    }

    statsMap.set(b.client_id, prev);
  }

  return (clients ?? []).map((c) => {
    const st = statsMap.get(c.id) ?? {
      sessionsCount: 0,
      totalSpent: 0,
      lastTimestamp: 0,
      lastIso: null,
    };
    return {
      ...c,
      sessionsCount: st.sessionsCount,
      totalSpent: st.totalSpent,
      isReturning: st.sessionsCount >= 2,
      lastSessionDate: st.lastIso,
    };
  });
}

export async function listSimpleClients(): Promise<Pick<ClientRow, "id" | "name" | "phone">[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .select("id, name, phone")
    .order("name", { ascending: true });

  if (error) throw new Error(error.message);
  return data ?? [];
}