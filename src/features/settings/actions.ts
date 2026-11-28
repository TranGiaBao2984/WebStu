"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { defineAction, requireUser, UnauthorizedActionError } from "@/lib/auth";
import { mapDbError } from "@/lib/db-errors";
import { uuidSchema } from "@/lib/validation";
import type { ServicePackageRow } from "./queries";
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

export const createServicePackageAction = defineAction<ServicePackageInput, ServicePackageRow>(
  servicePackageSchema,
  async (data, { supabase }) => {
    const { data: created, error } = await supabase
      .from("service_packages")
      .insert({
        name: data.name,
        price: data.price,
        is_active: data.is_active,
      })
      .select("*")
      .single();

    if (error || !created) {
      return fail("DB_ERROR", mapDbError(error));
    }

    revalidatePath("/settings");
    revalidatePath("/bookings/new");
    return ok(created);
  }
);

export async function updateServicePackageAction(
  id: string,
  input: ServicePackageInput
): Promise<ActionResult<ServicePackageRow>> {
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

  const parsed = servicePackageSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Dữ liệu gói dịch vụ không hợp lệ."
    );
  }

  const { data: updated, error } = await ctx.supabase
    .from("service_packages")
    .update({
      name: parsed.data.name,
      price: parsed.data.price,
      is_active: parsed.data.is_active,
    })
    .eq("id", parsedId.data)
    .select("*")
    .single();

  if (error || !updated) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath("/settings");
  revalidatePath("/bookings/new");
  return ok(updated);
}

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

export async function exportFullStudioBackupAction(): Promise<
  ActionResult<{ filename: string; content: string }>
> {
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

  const [
    studioSettings,
    servicePackages,
    clients,
    bookings,
    bookingItems,
    bookingSessions,
    payments,
    expenses,
    bookingDocuments,
    albums,
    portfolioPhotos,
  ] = await Promise.all([
    ctx.supabase.from("studio_settings").select("*"),
    ctx.supabase.from("service_packages").select("*"),
    ctx.supabase.from("clients").select("*"),
    ctx.supabase.from("bookings").select("*"),
    ctx.supabase.from("booking_items").select("*"),
    ctx.supabase.from("booking_sessions").select("*"),
    ctx.supabase.from("payments").select("*"),
    ctx.supabase.from("expenses").select("*"),
    ctx.supabase.from("booking_documents").select("*"),
    ctx.supabase.from("albums").select("*"),
    ctx.supabase.from("portfolio_photos").select("*"),
  ]);

  const exportedAt = new Date().toISOString();
  const payload = {
    app: "framevis",
    version: "1.0",
    exported_at: exportedAt,
    exported_by: ctx.user.email ?? ctx.user.id,
    counts: {
      clients: clients.data?.length ?? 0,
      bookings: bookings.data?.length ?? 0,
      booking_sessions: bookingSessions.data?.length ?? 0,
      payments: payments.data?.length ?? 0,
      expenses: expenses.data?.length ?? 0,
      albums: albums.data?.length ?? 0,
      portfolio_photos: portfolioPhotos.data?.length ?? 0,
    },
    data: {
      studio_settings: studioSettings.data ?? [],
      service_packages: servicePackages.data ?? [],
      clients: clients.data ?? [],
      bookings: bookings.data ?? [],
      booking_items: bookingItems.data ?? [],
      booking_sessions: bookingSessions.data ?? [],
      payments: payments.data ?? [],
      expenses: expenses.data ?? [],
      booking_documents: bookingDocuments.data ?? [],
      albums: albums.data ?? [],
      portfolio_photos: portfolioPhotos.data ?? [],
    },
  };

  return ok({
    filename: `framevis-backup-${exportedAt.slice(0, 10)}.json`,
    content: JSON.stringify(payload, null, 2),
  });
}