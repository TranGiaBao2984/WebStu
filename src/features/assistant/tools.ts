import { createClient } from "@/lib/supabase/server";
import { formatTimeVN, getDateKeyHCM, parseTstzRange } from "@/lib/date";

export interface FunctionDeclaration {
  name: string;
  description: string;
  parameters: {
    type: "OBJECT";
    properties: Record<
      string,
      {
        type: "STRING" | "NUMBER" | "BOOLEAN";
        description: string;
      }
    >;
    required?: string[];
  };
}

export const TOOL_DISPLAY_LABELS: Record<string, string> = {
  check_available_schedule: "Kiểm tra lịch chụp",
  lookup_booking_status: "Tra cứu trạng thái booking",
  check_album_selection_status: "Kiểm tra tiến độ chọn ảnh",
  get_monthly_revenue_and_debt: "Thống kê doanh thu & công nợ",
};

export const STUDIO_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "check_available_schedule",
    description:
      "Kiểm tra các ca chụp đã đặt và khung giờ trống của studio trong một ngày cụ thể (định dạng YYYY-MM-DD).",
    parameters: {
      type: "OBJECT",
      properties: {
        date: {
          type: "STRING",
          description: "Ngày cần kiểm tra lịch theo định dạng YYYY-MM-DD, ví dụ 2026-12-15.",
        },
      },
      required: ["date"],
    },
  },
  {
    name: "lookup_booking_status",
    description:
      "Tra cứu thông tin, trạng thái và thanh toán của đơn hàng/booking theo mã booking (ví dụ #A1B2C3), tên khách hàng hoặc số điện thoại. Truyền chuỗi rỗng nếu muốn xem các booking gần đây.",
    parameters: {
      type: "OBJECT",
      properties: {
        query: {
          type: "STRING",
          description:
            "Mã booking, tên khách hàng hoặc số điện thoại cần tìm. Để chuỗi rỗng để lấy các booking gần nhất.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "check_album_selection_status",
    description:
      "Kiểm tra tiến độ chọn ảnh retouch của khách hàng trên các album (số ảnh đã chọn, định mức tối đa, hạn chót, trạng thái).",
    parameters: {
      type: "OBJECT",
      properties: {
        query: {
          type: "STRING",
          description:
            "Tên album hoặc từ khóa tìm kiếm. Để chuỗi rỗng nếu muốn lấy danh sách album gần nhất.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_monthly_revenue_and_debt",
    description:
      "Thống kê doanh thu thực thu, giá trị hợp đồng phát sinh, chi phí đã chi và danh sách công nợ khách hàng chưa thanh toán hết theo tháng (định dạng YYYY-MM).",
    parameters: {
      type: "OBJECT",
      properties: {
        month: {
          type: "STRING",
          description:
            "Tháng cần thống kê theo định dạng YYYY-MM, ví dụ 2026-12. Để chuỗi rỗng nếu muốn lấy tháng hiện tại.",
        },
      },
      required: ["month"],
    },
  },
];

const BOOKING_STATUS_VI: Record<string, string> = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shooting: "Đang chụp",
  selecting: "Chờ khách chọn ảnh",
  selected: "Khách đã chọn ảnh",
  retouching: "Đang hậu kỳ",
  retouched: "Đã xong hậu kỳ",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
};

const ALBUM_STATUS_VI: Record<string, string> = {
  draft: "Bản nháp",
  awaiting_client: "Chờ khách mở link",
  client_selecting: "Khách đang chọn ảnh",
  client_done: "Khách đã chốt ảnh",
  retouching: "Đang retouch",
  ready: "Sẵn sàng giao",
  delivered: "Đã giao khách",
};

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

export async function executeStudioTool(
  name: string,
  args: Record<string, unknown>
): Promise<Record<string, unknown>> {
  try {
    const supabase = await createClient();

    if (name === "check_available_schedule") {
      const dateStr = String(args.date ?? "").trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return {
          ok: false,
          error: "Ngày không hợp lệ. Cần định dạng YYYY-MM-DD.",
        };
      }

      const rangeFilter = `[${dateStr}T00:00:00+07:00,${dateStr}T23:59:59+07:00]`;
      const { data: sessions, error } = await supabase
        .from("booking_sessions")
        .select("id, during, location, crew_note, bookings(code, title, status, clients(name))")
        .overlaps("during", rangeFilter);

      if (error) {
        return { ok: false, error: `Lỗi truy vấn lịch: ${error.message}` };
      }

      const mappedSessions = (sessions ?? [])
        .map((s) => {
          const parsed = parseTstzRange(s.during);
          const booking = unwrapOne(
            s.bookings as {
              code: string;
              title: string;
              status: string;
              clients: { name: string } | { name: string }[] | null;
            } | null
          );
          const client = unwrapOne(booking?.clients ?? null);

          return {
            startTimestamp: parsed?.start ? parsed.start.getTime() : 0,
            startTime: parsed?.start ? formatTimeVN(parsed.start) : "—",
            endTime: parsed?.end ? formatTimeVN(parsed.end) : "—",
            location: s.location,
            crewNote: s.crew_note,
            bookingCode: booking?.code ? `#${booking.code.slice(-6)}` : null,
            bookingTitle: booking?.title ?? null,
            bookingStatus: booking?.status
              ? (BOOKING_STATUS_VI[booking.status] ?? booking.status)
              : null,
            clientName: client?.name ?? null,
          };
        })
        .sort((a, b) => a.startTimestamp - b.startTimestamp)
        .map(({ startTimestamp, ...rest }) => {
          void startTimestamp;
          return rest;
        });

      return {
        ok: true,
        date: dateStr,
        timezone: "Asia/Ho_Chi_Minh (GMT+7)",
        bookedCount: mappedSessions.length,
        bookedSessions: mappedSessions,
        note:
          mappedSessions.length === 0
            ? "Ngày này hiện chưa có ca chụp nào được đặt (trống cả ngày)."
            : "Các khung giờ ngoài danh sách bookedSessions hiện đang trống.",
      };
    }

    if (name === "lookup_booking_status") {
      const q = String(args.query ?? "").trim();
      const cleanCode = q.replace(/^#/, "");

      let bookingQuery = supabase
        .from("bookings")
        .select("id, code, title, status, total_price, note, created_at, clients(name, phone)")
        .order("created_at", { ascending: false })
        .limit(6);

      if (q) {
        bookingQuery = bookingQuery.or(
          `code.ilike.%${cleanCode}%,title.ilike.%${q}%`
        );
      }

      const { data: bookings, error } = await bookingQuery;
      if (error) {
        return { ok: false, error: `Lỗi tra cứu booking: ${error.message}` };
      }

      let results = bookings ?? [];

      if (q && results.length === 0) {
        const { data: matchedClients } = await supabase
          .from("clients")
          .select("id")
          .or(`name.ilike.%${q}%,phone.ilike.%${q}%`)
          .limit(5);

        const clientIds = (matchedClients ?? []).map((c) => c.id);
        if (clientIds.length > 0) {
          const { data: byClientBookings } = await supabase
            .from("bookings")
            .select("id, code, title, status, total_price, note, created_at, clients(name, phone)")
            .in("client_id", clientIds)
            .order("created_at", { ascending: false })
            .limit(6);
          results = byClientBookings ?? [];
        }
      }

      const bookingIds = results.map((b) => b.id);
      const finMap = new Map<string, { paid: number; remaining: number }>();

      if (bookingIds.length > 0) {
        const { data: financials } = await supabase
          .from("v_booking_financials")
          .select("booking_id, paid, remaining")
          .in("booking_id", bookingIds);

        for (const f of financials ?? []) {
          if (f.booking_id) {
            finMap.set(f.booking_id, {
              paid: Number(f.paid ?? 0),
              remaining: Number(f.remaining ?? 0),
            });
          }
        }
      }

      return {
        ok: true,
        count: results.length,
        bookings: results.map((b) => {
          const client = unwrapOne(
            b.clients as { name: string; phone: string | null } | null
          );
          const total = Number(b.total_price ?? 0);
          const fin = finMap.get(b.id) ?? { paid: 0, remaining: total };

          return {
            shortCode: `#${b.code.slice(-6)}`,
            fullCode: b.code,
            title: b.title,
            status: b.status,
            statusLabel: BOOKING_STATUS_VI[String(b.status)] ?? b.status,
            totalPrice: total,
            paid: fin.paid,
            remaining: fin.remaining,
            clientName: client?.name ?? "Khách lẻ",
            clientPhone: client?.phone ?? null,
            note: b.note,
          };
        }),
      };
    }

    if (name === "check_album_selection_status") {
      const q = String(args.query ?? "").trim();
      let queryBuilder = supabase
        .from("albums")
        .select(
          "id, title, status, max_selectable, due_date, selected_files, client_note, bookings(code, clients(name))"
        )
        .order("created_at", { ascending: false })
        .limit(6);

      if (q) {
        queryBuilder = queryBuilder.ilike("title", `%${q}%`);
      }

      const { data: albums, error } = await queryBuilder;
      if (error) {
        return { ok: false, error: `Lỗi truy vấn album: ${error.message}` };
      }

      return {
        ok: true,
        count: albums?.length ?? 0,
        albums: (albums ?? []).map((a) => {
          const selectedCount = Array.isArray(a.selected_files)
            ? a.selected_files.length
            : 0;
          const booking = unwrapOne(
            a.bookings as {
              code: string;
              clients: { name: string } | { name: string }[] | null;
            } | null
          );
          const client = unwrapOne(booking?.clients ?? null);

          return {
            title: a.title,
            status: a.status,
            statusLabel: ALBUM_STATUS_VI[String(a.status)] ?? a.status,
            selectedCount,
            maxSelectable: a.max_selectable,
            dueDate: a.due_date,
            bookingCode: booking?.code ? `#${booking.code.slice(-6)}` : null,
            clientName: client?.name ?? null,
            clientNote: a.client_note,
          };
        }),
      };
    }

    if (name === "get_monthly_revenue_and_debt") {
      const rawMonth = String(args.month ?? "").trim();
      const targetMonth = rawMonth || getDateKeyHCM().slice(0, 7);

      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(targetMonth)) {
        return {
          ok: false,
          error:
            "Định dạng tháng không hợp lệ. Cần định dạng YYYY-MM, ví dụ 2026-12.",
        };
      }

      const [yearStr, monthStr] = targetMonth.split("-");
      const year = Number(yearStr);
      const monthNum = Number(monthStr);
      const nextYear = monthNum === 12 ? year + 1 : year;
      const nextMonth = monthNum === 12 ? 1 : monthNum + 1;

      const monthStart = `${targetMonth}-01T00:00:00+07:00`;
      const nextMonthStart = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01T00:00:00+07:00`;

      const [
        { data: monthPayments, error: payErr },
        { data: monthExpenses, error: expErr },
        { data: activeBookings, error: bkErr },
        { data: allFinancials, error: finErr },
      ] = await Promise.all([
        supabase
          .from("payments")
          .select("amount, paid_at")
          .gte("paid_at", monthStart)
          .lt("paid_at", nextMonthStart),
        supabase
          .from("expenses")
          .select("amount, is_paid, paid_at")
          .eq("is_paid", true)
          .gte("paid_at", monthStart)
          .lt("paid_at", nextMonthStart),
        supabase
          .from("bookings")
          .select("id, code, title, status, total_price, created_at, clients(name, phone)")
          .neq("status", "cancelled")
          .order("created_at", { ascending: false }),
        supabase
          .from("v_booking_financials")
          .select("booking_id, paid, remaining"),
      ]);

      const firstErr = payErr || expErr || bkErr || finErr;
      if (firstErr) {
        return {
          ok: false,
          error: `Lỗi thống kê tài chính: ${firstErr.message}`,
        };
      }

      const collectedRevenue = (monthPayments ?? []).reduce(
        (sum, p) => sum + Number(p.amount ?? 0),
        0
      );
      const paidExpenses = (monthExpenses ?? []).reduce(
        (sum, e) => sum + Number(e.amount ?? 0),
        0
      );
      const netCashflow = collectedRevenue - paidExpenses;

      const finMap = new Map<string, { paid: number; remaining: number }>();
      for (const f of allFinancials ?? []) {
        if (f.booking_id) {
          finMap.set(f.booking_id, {
            paid: Number(f.paid ?? 0),
            remaining: Number(f.remaining ?? 0),
          });
        }
      }

      const startMs = new Date(monthStart).getTime();
      const endMs = new Date(nextMonthStart).getTime();

      let contractedValueInMonth = 0;
      let bookingCountInMonth = 0;
      let monthlyDebt = 0;
      let totalOutstandingDebt = 0;

      const debtors: Array<{
        shortCode: string;
        title: string;
        clientName: string;
        clientPhone: string | null;
        statusLabel: string;
        totalPrice: number;
        paid: number;
        remaining: number;
        isCreatedInTargetMonth: boolean;
      }> = [];

      for (const b of activeBookings ?? []) {
        const total = Number(b.total_price ?? 0);
        const fin = finMap.get(b.id) ?? { paid: 0, remaining: total };
        const remaining = Math.max(0, fin.remaining);
        const createdMs = new Date(b.created_at).getTime();
        const isInMonth = createdMs >= startMs && createdMs < endMs;

        if (isInMonth) {
          contractedValueInMonth += total;
          bookingCountInMonth += 1;
          monthlyDebt += remaining;
        }

        if (remaining > 0) {
          totalOutstandingDebt += remaining;
          const client = unwrapOne(
            b.clients as { name: string; phone: string | null } | null
          );
          debtors.push({
            shortCode: `#${b.code.slice(-6)}`,
            title: b.title,
            clientName: client?.name ?? "Khách lẻ",
            clientPhone: client?.phone ?? null,
            statusLabel: BOOKING_STATUS_VI[String(b.status)] ?? String(b.status),
            totalPrice: total,
            paid: fin.paid,
            remaining,
            isCreatedInTargetMonth: isInMonth,
          });
        }
      }

      debtors.sort((a, b) => b.remaining - a.remaining);

      return {
        ok: true,
        month: targetMonth,
        timezone: "Asia/Ho_Chi_Minh (GMT+7)",
        collectedRevenue,
        paymentCountInMonth: monthPayments?.length ?? 0,
        paidExpenses,
        netCashflow,
        contractedValueInMonth,
        bookingCountInMonth,
        monthlyDebt,
        totalOutstandingDebt,
        debtorCount: debtors.length,
        topDebtors: debtors.slice(0, 8),
      };
    }

    return { ok: false, error: `Hàm "${name}" không được hỗ trợ.` };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Lỗi thực thi công cụ backend.",
    };
  }
}