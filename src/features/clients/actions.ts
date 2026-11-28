"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { defineAction, requireUser, UnauthorizedActionError } from "@/lib/auth";
import { mapDbError } from "@/lib/db-errors";
import { uuidSchema } from "@/lib/validation";
import { clientSchema, type ClientInput } from "./schema";
import { vi } from "@/i18n/vi";

export const createClientAction = defineAction<ClientInput, { clientId: string }>(
  clientSchema,
  async (data, { supabase }) => {
    const { data: created, error } = await supabase
      .from("clients")
      .insert({
        name: data.name,
        phone: data.phone || null,
        link: data.link || null,
        source: data.source || null,
      })
      .select("id")
      .single();

    if (error || !created) {
      return fail(
        error?.code === "23505" ? "CONFLICT" : "DB_ERROR",
        mapDbError(error, { uniqueViolation: vi.clients.duplicatePhone })
      );
    }

    revalidatePath("/clients");
    revalidatePath("/bookings/new");
    return ok({ clientId: created.id });
  }
);

export async function updateClientAction(
  id: string,
  input: ClientInput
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

  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return fail("VALIDATION_ERROR", "Mã khách hàng không hợp lệ.");
  }

  const parsed = clientSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? vi.common.errorGeneric
    );
  }

  const { error } = await ctx.supabase
    .from("clients")
    .update({
      name: parsed.data.name,
      phone: parsed.data.phone || null,
      link: parsed.data.link || null,
      source: parsed.data.source || null,
    })
    .eq("id", parsedId.data);

  if (error) {
    return fail(
      error.code === "23505" ? "CONFLICT" : "DB_ERROR",
      mapDbError(error, { uniqueViolation: vi.clients.duplicatePhone })
    );
  }

  revalidatePath("/clients");
  return ok();
}

export async function anonymizeClientAction(id: string): Promise<ActionResult<void>> {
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

  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return fail("VALIDATION_ERROR", "Mã khách hàng không hợp lệ.");
  }

  const shortSuffix = parsedId.data.slice(0, 6).toUpperCase();
  const { error } = await ctx.supabase
    .from("clients")
    .update({
      name: `Khách ẩn danh #${shortSuffix}`,
      phone: null,
      link: null,
      source: null,
    })
    .eq("id", parsedId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath("/clients");
  revalidatePath("/bookings");
  revalidatePath("/dashboard");
  return ok();
}

export async function deleteClientAction(id: string): Promise<ActionResult<void>> {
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

  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return fail("VALIDATION_ERROR", "Mã khách hàng không hợp lệ.");
  }

  const { error } = await ctx.supabase
    .from("clients")
    .delete()
    .eq("id", parsedId.data);

  if (error) {
    return fail(
      error.code === "23503" ? "CONFLICT" : "DB_ERROR",
      mapDbError(error, { foreignKeyViolation: vi.clients.deleteHasBookings })
    );
  }

  revalidatePath("/clients");
  return ok();
}