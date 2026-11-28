"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { defineAction, requireUser, UnauthorizedActionError } from "@/lib/auth";
import { mapDbError } from "@/lib/db-errors";
import { uuidSchema } from "@/lib/validation";
import { createExpenseSchema, type CreateExpenseInput } from "./schema";

export const createExpenseAction = defineAction<CreateExpenseInput, void>(
  createExpenseSchema,
  async (input, { supabase }) => {
    let paidAtIso: string | null = null;
    if (input.is_paid) {
      if (input.paid_at) {
        const dt = new Date(input.paid_at);
        if (Number.isNaN(dt.getTime())) {
          return fail("VALIDATION_ERROR", "Ngày thanh toán không hợp lệ.");
        }
        paidAtIso = dt.toISOString();
      } else {
        paidAtIso = new Date().toISOString();
      }
    }

    const { error } = await supabase.from("expenses").insert({
      scope: input.scope,
      booking_id: input.scope === "booking" && input.booking_id ? input.booking_id : null,
      category: input.category,
      amount: input.amount,
      is_paid: input.is_paid,
      paid_at: paidAtIso,
    });

    if (error) {
      return fail("DB_ERROR", mapDbError(error));
    }

    revalidatePath("/finance");
    revalidatePath("/dashboard");
    return ok();
  }
);

export async function toggleExpensePaidAction(
  id: string,
  nextPaid: boolean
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
  const parsedPaid = z.boolean().safeParse(nextPaid);
  if (!parsedId.success || !parsedPaid.success) {
    return fail("VALIDATION_ERROR", "Dữ liệu cập nhật chi phí không hợp lệ.");
  }

  const { error } = await ctx.supabase
    .from("expenses")
    .update({
      is_paid: parsedPaid.data,
      paid_at: parsedPaid.data ? new Date().toISOString() : null,
    })
    .eq("id", parsedId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath("/finance");
  revalidatePath("/dashboard");
  return ok();
}

export async function deleteExpenseAction(id: string): Promise<ActionResult<void>> {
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
    return fail("VALIDATION_ERROR", "Mã khoản chi không hợp lệ.");
  }

  const { error } = await ctx.supabase
    .from("expenses")
    .delete()
    .eq("id", parsedId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath("/finance");
  revalidatePath("/dashboard");
  return ok();
}