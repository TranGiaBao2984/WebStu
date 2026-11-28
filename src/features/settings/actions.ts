"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { defineAction, requireUser, UnauthorizedActionError } from "@/lib/auth";
import { mapDbError } from "@/lib/db-errors";
import { uuidSchema } from "@/lib/validation";
import {
  studioSettingsSchema,
  servicePackageSchema,
  type StudioSettingsInput,
  type ServicePackageInput,
} from "./schema";

export const updateStudioSettingsAction = defineAction<StudioSettingsInput, void>(
  studioSettingsSchema,
  async (data, { supabase, user }) => {
    const { error } = await supabase.from("studio_settings").upsert({
      owner_id: user.id,
      studio_name: data.studio_name,
      phone: data.phone || null,
      timezone: data.timezone,
      doc_footer: data.doc_footer || null,
    });

    if (error) {
      return fail("DB_ERROR", mapDbError(error));
    }

    revalidatePath("/", "layout");
    revalidatePath("/settings");
    return ok();
  }
);

export const createServicePackageAction = defineAction<ServicePackageInput, void>(
  servicePackageSchema,
  async (data, { supabase }) => {
    const { error } = await supabase.from("service_packages").insert({
      name: data.name,
      price: data.price,
      is_active: data.is_active,
    });

    if (error) {
      return fail("DB_ERROR", mapDbError(error));
    }

    revalidatePath("/settings");
    revalidatePath("/bookings/new");
    return ok();
  }
);

export async function toggleServicePackageActiveAction(
  id: string,
  isActive: boolean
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
  const parsedActive = z.boolean().safeParse(isActive);
  if (!parsedId.success || !parsedActive.success) {
    return fail("VALIDATION_ERROR", "Dữ liệu gói dịch vụ không hợp lệ.");
  }

  const { error } = await ctx.supabase
    .from("service_packages")
    .update({ is_active: parsedActive.data })
    .eq("id", parsedId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath("/settings");
  revalidatePath("/bookings/new");
  return ok();
}

export async function deleteServicePackageAction(id: string): Promise<ActionResult<void>> {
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
    return fail("VALIDATION_ERROR", "Mã gói dịch vụ không hợp lệ.");
  }

  const { error } = await ctx.supabase
    .from("service_packages")
    .delete()
    .eq("id", parsedId.data);

  if (error) {
    return fail(
      error.code === "23503" ? "CONFLICT" : "DB_ERROR",
      mapDbError(error, {
        foreignKeyViolation: "Gói dịch vụ này đang được sử dụng trong lịch hẹn nên không thể xóa.",
      })
    );
  }

  revalidatePath("/settings");
  revalidatePath("/bookings/new");
  return ok();
}