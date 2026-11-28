"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import {
  defineAction,
  requireUser,
  UnauthorizedActionError,
  type AppSupabaseClient,
} from "@/lib/auth";
import { mapDbError } from "@/lib/db-errors";
import { buildTstzRangeHCM } from "@/lib/date";
import { uuidSchema } from "@/lib/validation";
import { vi } from "@/i18n/vi";
import {
  createBookingSchema,
  updateBookingInfoSchema,
  bookingStatusSchema,
  bookingItemSchema,
  bookingSessionSchema,
  paymentSchema,
  type CreateBookingInput,
  type UpdateBookingInfoInput,
  type BookingStatusValue,
  type BookingItemInput,
  type BookingSessionInput,
  type PaymentInput,
} from "./schema";

async function syncBookingTotalPrice(supabase: AppSupabaseClient, bookingId: string) {
  const { data: items } = await supabase
    .from("booking_items")
    .select("amount")
    .eq("booking_id", bookingId);

  const sum = (items ?? []).reduce((acc, item) => acc + Number(item.amount ?? 0), 0);
  await supabase
    .from("bookings")
    .update({ total_price: Math.max(0, sum) })
    .eq("id", bookingId);
}

export const createBookingAction = defineAction<CreateBookingInput, { bookingId: string }>(
  createBookingSchema,
  async (d, { supabase }) => {
    let clientId = d.client_id || "";
    let createdNewClientId: string | null = null;

    if (d.client_mode === "new") {
      const { data: newClient, error: clientErr } = await supabase
        .from("clients")
        .insert({
          name: d.new_client_name!,
          phone: d.new_client_phone || null,
          source: d.new_client_source || null,
        })
        .select("id")
        .single();

      if (clientErr || !newClient) {
        return fail(
          clientErr?.code === "23505" ? "CONFLICT" : "DB_ERROR",
          mapDbError(clientErr, { uniqueViolation: vi.clients.duplicatePhone })
        );
      }
      clientId = newClient.id;
      createdNewClientId = newClient.id;
    }

    let initialItem: {
      kind: "package" | "custom";
      package_id: string | null;
      name: string;
      amount: number;
    } | null = null;

    if (d.package_id) {
      const { data: pkg } = await supabase
        .from("service_packages")
        .select("id, name, price")
        .eq("id", d.package_id)
        .maybeSingle();

      if (pkg) {
        initialItem = {
          kind: "package",
          package_id: pkg.id,
          name: pkg.name,
          amount: Number(pkg.price),
        };
      }
    } else if (d.custom_item_name || d.custom_item_amount > 0) {
      initialItem = {
        kind: "custom",
        package_id: null,
        name: d.custom_item_name || d.title,
        amount: d.custom_item_amount,
      };
    }

    const initialTotal = initialItem ? initialItem.amount : 0;

    const { data: booking, error: bookErr } = await supabase
      .from("bookings")
      .insert({
        client_id: clientId,
        title: d.title,
        note: d.note || null,
        status: d.deposit_amount > 0 ? "confirmed" : "pending",
        total_price: initialTotal,
      })
      .select("id")
      .single();

    if (bookErr || !booking) {
      if (createdNewClientId) {
        await supabase.from("clients").delete().eq("id", createdNewClientId);
      }
      return fail("DB_ERROR", mapDbError(bookErr));
    }

    const rollbackBooking = async () => {
      await supabase.from("payments").delete().eq("booking_id", booking.id);
      await supabase.from("booking_items").delete().eq("booking_id", booking.id);
      await supabase.from("booking_sessions").delete().eq("booking_id", booking.id);
      await supabase.from("bookings").delete().eq("id", booking.id);
      if (createdNewClientId) {
        await supabase.from("clients").delete().eq("id", createdNewClientId);
      }
    };

    if (d.session_date && d.start_time && d.end_time) {
      const during = buildTstzRangeHCM(d.session_date, d.start_time, d.end_time);
      const { error: sessErr } = await supabase.from("booking_sessions").insert({
        booking_id: booking.id,
        during,
        location: d.location || null,
        crew_note: d.crew_note || null,
      });

      if (sessErr) {
        await rollbackBooking();
        return fail(
          sessErr.code === "23P01" ? "CONFLICT" : "DB_ERROR",
          mapDbError(sessErr, { exclusionViolation: vi.bookings.detail.overlapError })
        );
      }
    }

    if (initialItem) {
      const { error: itemErr } = await supabase.from("booking_items").insert({
        booking_id: booking.id,
        kind: initialItem.kind,
        package_id: initialItem.package_id,
        name: initialItem.name,
        amount: initialItem.amount,
      });

      if (itemErr) {
        await rollbackBooking();
        return fail("DB_ERROR", mapDbError(itemErr));
      }
    }

    if (d.deposit_amount > 0) {
      const { error: payErr } = await supabase.from("payments").insert({
        booking_id: booking.id,
        kind: "deposit",
        amount: d.deposit_amount,
        method: d.deposit_method || "Chuyển khoản",
      });

      if (payErr) {
        await rollbackBooking();
        return fail("DB_ERROR", mapDbError(payErr));
      }
    }

    revalidatePath("/bookings");
    revalidatePath("/bookings/schedule");
    revalidatePath("/dashboard");
    revalidatePath("/clients");
    return ok({ bookingId: booking.id });
  }
);

export async function deleteBookingAction(bookingId: string): Promise<ActionResult<void>> {
  let ctx;
  try {
    ctx = await requireUser();
  } catch (err) {
    return fail(
      "UNAUTHORIZED",
      err instanceof UnauthorizedActionError
        ? err.message
        : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
    );
  }

  const parsedId = uuidSchema.safeParse(bookingId);
  if (!parsedId.success) {
    return fail("VALIDATION_ERROR", "Mã lịch hẹn không hợp lệ.");
  }

  const validBookingId = parsedId.data;
  await ctx.supabase.from("payments").delete().eq("booking_id", validBookingId);
  await ctx.supabase.from("booking_sessions").delete().eq("booking_id", validBookingId);
  await ctx.supabase.from("booking_items").delete().eq("booking_id", validBookingId);

  const { error } = await ctx.supabase
    .from("bookings")
    .delete()
    .eq("id", validBookingId);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath("/bookings");
  revalidatePath("/bookings/schedule");
  revalidatePath("/dashboard");
  revalidatePath("/clients");
  revalidatePath("/finance");
  return ok();
}

export async function updateBookingStatusAction(
  bookingId: string,
  status: BookingStatusValue
): Promise<ActionResult<void>> {
  let ctx;
  try {
    ctx = await requireUser();
  } catch (err) {
    return fail(
      "UNAUTHORIZED",
      err instanceof UnauthorizedActionError
        ? err.message
        : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
    );
  }

  const parsedId = uuidSchema.safeParse(bookingId);
  if (!parsedId.success) {
    return fail("VALIDATION_ERROR", "Mã lịch hẹn không hợp lệ.");
  }

  const parsedStatus = bookingStatusSchema.safeParse(status);
  if (!parsedStatus.success) {
    return fail("VALIDATION_ERROR", "Trạng thái không hợp lệ.");
  }

  const { error } = await ctx.supabase
    .from("bookings")
    .update({ status: parsedStatus.data })
    .eq("id", parsedId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath(`/bookings/${parsedId.data}`);
  revalidatePath("/bookings");
  revalidatePath("/dashboard");
  revalidatePath("/clients");
  return ok();
}

export async function updateBookingInfoAction(
  bookingId: string,
  input: UpdateBookingInfoInput
): Promise<ActionResult<void>> {
  let ctx;
  try {
    ctx = await requireUser();
  } catch (err) {
    return fail(
      "UNAUTHORIZED",
      err instanceof UnauthorizedActionError
        ? err.message
        : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
    );
  }

  const parsedId = uuidSchema.safeParse(bookingId);
  if (!parsedId.success) {
    return fail("VALIDATION_ERROR", "Mã lịch hẹn không hợp lệ.");
  }

  const parsed = updateBookingInfoSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? vi.common.errorGeneric
    );
  }

  const { error } = await ctx.supabase
    .from("bookings")
    .update({
      title: parsed.data.title,
      note: parsed.data.note || null,
    })
    .eq("id", parsedId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath(`/bookings/${parsedId.data}`);
  revalidatePath("/bookings");
  return ok();
}

export async function addBookingItemAction(
  bookingId: string,
  input: BookingItemInput
): Promise<ActionResult<void>> {
  let ctx;
  try {
    ctx = await requireUser();
  } catch (err) {
    return fail(
      "UNAUTHORIZED",
      err instanceof UnauthorizedActionError
        ? err.message
        : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
    );
  }

  const parsedId = uuidSchema.safeParse(bookingId);
  if (!parsedId.success) {
    return fail("VALIDATION_ERROR", "Mã lịch hẹn không hợp lệ.");
  }

  const parsed = bookingItemSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? vi.common.errorGeneric
    );
  }

  const { error } = await ctx.supabase.from("booking_items").insert({
    booking_id: parsedId.data,
    kind: parsed.data.kind,
    package_id: parsed.data.package_id || null,
    name: parsed.data.name,
    amount: parsed.data.amount,
  });

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  await syncBookingTotalPrice(ctx.supabase, parsedId.data);
  revalidatePath(`/bookings/${parsedId.data}`);
  revalidatePath("/bookings");
  revalidatePath("/dashboard");
  return ok();
}

export async function deleteBookingItemAction(
  bookingId: string,
  itemId: string
): Promise<ActionResult<void>> {
  let ctx;
  try {
    ctx = await requireUser();
  } catch (err) {
    return fail(
      "UNAUTHORIZED",
      err instanceof UnauthorizedActionError
        ? err.message
        : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
    );
  }

  const parsedBookingId = uuidSchema.safeParse(bookingId);
  const parsedItemId = uuidSchema.safeParse(itemId);
  if (!parsedBookingId.success || !parsedItemId.success) {
    return fail("VALIDATION_ERROR", "Mã định danh không hợp lệ.");
  }

  const { error } = await ctx.supabase
    .from("booking_items")
    .delete()
    .eq("id", parsedItemId.data)
    .eq("booking_id", parsedBookingId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  await syncBookingTotalPrice(ctx.supabase, parsedBookingId.data);
  revalidatePath(`/bookings/${parsedBookingId.data}`);
  revalidatePath("/bookings");
  revalidatePath("/dashboard");
  return ok();
}

export async function addBookingSessionAction(
  bookingId: string,
  input: BookingSessionInput
): Promise<ActionResult<void>> {
  let ctx;
  try {
    ctx = await requireUser();
  } catch (err) {
    return fail(
      "UNAUTHORIZED",
      err instanceof UnauthorizedActionError
        ? err.message
        : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
    );
  }

  const parsedId = uuidSchema.safeParse(bookingId);
  if (!parsedId.success) {
    return fail("VALIDATION_ERROR", "Mã lịch hẹn không hợp lệ.");
  }

  const parsed = bookingSessionSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? vi.common.errorGeneric
    );
  }

  const during = buildTstzRangeHCM(
    parsed.data.session_date,
    parsed.data.start_time,
    parsed.data.end_time
  );

  const { error } = await ctx.supabase.from("booking_sessions").insert({
    booking_id: parsedId.data,
    during,
    location: parsed.data.location || null,
    crew_note: parsed.data.crew_note || null,
  });

  if (error) {
    return fail(
      error.code === "23P01" ? "CONFLICT" : "DB_ERROR",
      mapDbError(error, { exclusionViolation: vi.bookings.detail.overlapError })
    );
  }

  revalidatePath(`/bookings/${parsedId.data}`);
  revalidatePath("/bookings/schedule");
  revalidatePath("/dashboard");
  return ok();
}

export async function deleteBookingSessionAction(
  bookingId: string,
  sessionId: string
): Promise<ActionResult<void>> {
  let ctx;
  try {
    ctx = await requireUser();
  } catch (err) {
    return fail(
      "UNAUTHORIZED",
      err instanceof UnauthorizedActionError
        ? err.message
        : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
    );
  }

  const parsedBookingId = uuidSchema.safeParse(bookingId);
  const parsedSessionId = uuidSchema.safeParse(sessionId);
  if (!parsedBookingId.success || !parsedSessionId.success) {
    return fail("VALIDATION_ERROR", "Mã định danh không hợp lệ.");
  }

  const { error } = await ctx.supabase
    .from("booking_sessions")
    .delete()
    .eq("id", parsedSessionId.data)
    .eq("booking_id", parsedBookingId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath(`/bookings/${parsedBookingId.data}`);
  revalidatePath("/bookings/schedule");
  revalidatePath("/dashboard");
  return ok();
}

export async function addPaymentAction(
  bookingId: string,
  input: PaymentInput
): Promise<ActionResult<void>> {
  let ctx;
  try {
    ctx = await requireUser();
  } catch (err) {
    return fail(
      "UNAUTHORIZED",
      err instanceof UnauthorizedActionError
        ? err.message
        : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
    );
  }

  const parsedId = uuidSchema.safeParse(bookingId);
  if (!parsedId.success) {
    return fail("VALIDATION_ERROR", "Mã lịch hẹn không hợp lệ.");
  }

  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? vi.common.errorGeneric
    );
  }

  let paidAtIso = new Date().toISOString();
  if (parsed.data.paid_at) {
    const dt = new Date(parsed.data.paid_at);
    if (Number.isNaN(dt.getTime())) {
      return fail("VALIDATION_ERROR", "Ngày giờ giao dịch không hợp lệ.");
    }
    paidAtIso = dt.toISOString();
  }

  const { error } = await ctx.supabase.from("payments").insert({
    booking_id: parsedId.data,
    kind: parsed.data.kind,
    amount: parsed.data.amount,
    paid_at: paidAtIso,
    method: parsed.data.method || null,
  });

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath(`/bookings/${parsedId.data}`);
  revalidatePath("/bookings");
  revalidatePath("/dashboard");
  return ok();
}

export async function deletePaymentAction(
  bookingId: string,
  paymentId: string
): Promise<ActionResult<void>> {
  let ctx;
  try {
    ctx = await requireUser();
  } catch (err) {
    return fail(
      "UNAUTHORIZED",
      err instanceof UnauthorizedActionError
        ? err.message
        : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
    );
  }

  const parsedBookingId = uuidSchema.safeParse(bookingId);
  const parsedPaymentId = uuidSchema.safeParse(paymentId);
  if (!parsedBookingId.success || !parsedPaymentId.success) {
    return fail("VALIDATION_ERROR", "Mã định danh không hợp lệ.");
  }

  const { error } = await ctx.supabase
    .from("payments")
    .delete()
    .eq("id", parsedPaymentId.data)
    .eq("booking_id", parsedBookingId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath(`/bookings/${parsedBookingId.data}`);
  revalidatePath("/bookings");
  revalidatePath("/dashboard");
  return ok();
}