"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { defineAction, requireUser, UnauthorizedActionError } from "@/lib/auth";
import { mapDbError } from "@/lib/db-errors";
import { uuidSchema } from "@/lib/validation";
import type { AlbumStatusValue } from "./queries";
import {
  albumStatusSchema,
  createAlbumSchema,
  submitPublicSelectionSchema,
  type CreateAlbumInput,
  type SubmitPublicSelectionInput,
} from "./schema";

function generateShareToken(): string {
  return randomBytes(16).toString("hex");
}

export const createAlbumAction = defineAction<CreateAlbumInput, void>(
  createAlbumSchema,
  async (input, { supabase }) => {
    const token = generateShareToken();

    const { error } = await supabase.from("albums").insert({
      booking_id: input.booking_id || null,
      title: input.title,
      source_ref: input.source_ref,
      max_selectable: input.max_selectable ?? null,
      due_date: input.due_date || null,
      status: "awaiting_client",
      share_token: token,
      selected_files: [],
    });

    if (error) {
      return fail("DB_ERROR", mapDbError(error));
    }

    if (input.booking_id) {
      await supabase
        .from("bookings")
        .update({ status: "selecting" })
        .eq("id", input.booking_id)
        .in("status", ["pending", "confirmed", "shooting"]);
    }

    revalidatePath("/albums");
    revalidatePath("/bookings");
    return ok();
  }
);

export async function updateAlbumStatusAction(
  id: string,
  status: AlbumStatusValue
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
    return fail("VALIDATION_ERROR", "Mã album không hợp lệ.");
  }

  const parsedStatus = albumStatusSchema.safeParse(status);
  if (!parsedStatus.success) {
    return fail("VALIDATION_ERROR", "Trạng thái album không hợp lệ.");
  }

  const { error } = await ctx.supabase
    .from("albums")
    .update({ status: parsedStatus.data })
    .eq("id", parsedId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath("/albums");
  return ok();
}

export async function regenerateAlbumTokenAction(id: string): Promise<ActionResult<void>> {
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
    return fail("VALIDATION_ERROR", "Mã album không hợp lệ.");
  }

  const { error } = await ctx.supabase
    .from("albums")
    .update({ share_token: generateShareToken(), status: "awaiting_client" })
    .eq("id", parsedId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath("/albums");
  return ok();
}

export async function deleteAlbumAction(id: string): Promise<ActionResult<void>> {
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
    return fail("VALIDATION_ERROR", "Mã album không hợp lệ.");
  }

  const { error } = await ctx.supabase
    .from("albums")
    .delete()
    .eq("id", parsedId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  revalidatePath("/albums");
  return ok();
}

export async function submitPublicSelectionAction(
  input: SubmitPublicSelectionInput
): Promise<ActionResult<void>> {
  const parsed = submitPublicSelectionSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Dữ liệu gửi lên không hợp lệ."
    );
  }

  const cleanFiles = Array.from(new Set(parsed.data.selectedFiles));

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_public_album_selection", {
    p_token: parsed.data.token,
    p_selected_files: cleanFiles,
    p_client_note: parsed.data.clientNote,
    p_finalize: parsed.data.finalize,
  });

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }
  if (!data) {
    return fail(
      "CONFLICT",
      "Album này đã khóa chỉnh sửa hoặc đường dẫn không còn hiệu lực."
    );
  }

  revalidatePath(`/album/${parsed.data.token}`);
  revalidatePath("/albums");
  revalidatePath("/bookings");
  return ok();
}