"use server";

import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { defineAction, requireUser, UnauthorizedActionError } from "@/lib/auth";
import { mapDbError } from "@/lib/db-errors";
import { uuidSchema } from "@/lib/validation";
import type { MainGroup } from "./types";
import {
  deletePortfolioAlbumSchema,
  renamePortfolioAlbumSchema,
  reorderPortfolioPhotosSchema,
  savePortfolioAlbumLinkSchema,
  savePortfolioPhotoSchema,
  type SavePortfolioAlbumLinkInput,
  type SavePortfolioPhotoInput,
} from "./schema";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

function hasValidImageSignature(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 12) return false;
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }
  if (mimeType === "image/webp") {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  if (mimeType === "image/avif") {
    return (
      bytes[4] === 0x66 &&
      bytes[5] === 0x74 &&
      bytes[6] === 0x79 &&
      bytes[7] === 0x70
    );
  }
  return false;
}

function extractStoragePath(publicUrl: string): string | null {
  const marker = "/storage/v1/object/public/portfolio/";
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.slice(idx + marker.length));
}

function revalidatePortfolioRoutes() {
  revalidatePath("/customer", "layout");
  revalidatePath("/customer/[slug]", "page");
  revalidatePath("/portfolio");
}

export async function uploadPortfolioImageAction(
  formData: FormData
): Promise<ActionResult<{ url: string }>> {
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

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return fail("VALIDATION_ERROR", "Không tìm thấy tệp ảnh hợp lệ.");
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return fail("VALIDATION_ERROR", "Dung lượng ảnh vượt quá giới hạn 5MB.");
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return fail("VALIDATION_ERROR", "Chỉ chấp nhận định dạng ảnh JPG, PNG, WEBP hoặc AVIF.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const headerBytes = new Uint8Array(arrayBuffer.slice(0, 16));
  if (!hasValidImageSignature(headerBytes, file.type)) {
    return fail("VALIDATION_ERROR", "Nội dung tệp không khớp với định dạng ảnh hợp lệ.");
  }

  const extMap: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
  };
  const ext = extMap[file.type] || "jpg";
  const safeName = file.name
    .replace(/\.[^/.]+$/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .slice(0, 40);
  const filePath = `${Date.now()}-${safeName || "photo"}.${ext}`;

  const { error: uploadError } = await ctx.supabase.storage
    .from("portfolio")
    .upload(filePath, arrayBuffer, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadError) {
    console.error("[STORAGE_UPLOAD_ERROR]", uploadError);
    return fail("DB_ERROR", "Tải ảnh lên kho lưu trữ thất bại. Vui lòng thử lại.");
  }

  const { data: publicData } = ctx.supabase.storage
    .from("portfolio")
    .getPublicUrl(filePath);

  return ok({ url: publicData.publicUrl });
}

export const savePortfolioPhotoAction = defineAction<SavePortfolioPhotoInput, void>(
  savePortfolioPhotoSchema,
  async (input, { supabase }) => {
    const cleanTitle = (input.title?.trim() || input.album_name).normalize("NFC");

    if (input.id) {
      const updatePayload: {
        group_name: MainGroup;
        album_name: string;
        title: string;
        image_url: string;
        sort_order?: number;
      } = {
        group_name: input.group_name,
        album_name: input.album_name,
        title: cleanTitle,
        image_url: input.image_url,
      };
      if (typeof input.sort_order === "number") {
        updatePayload.sort_order = input.sort_order;
      }

      const { error } = await supabase
        .from("portfolio_photos")
        .update(updatePayload)
        .eq("id", input.id);

      if (error) {
        return fail("DB_ERROR", mapDbError(error));
      }
    } else {
      let nextOrder = typeof input.sort_order === "number" ? input.sort_order : 0;
      if (typeof input.sort_order !== "number") {
        const { data: maxRow } = await supabase
          .from("portfolio_photos")
          .select("sort_order")
          .eq("group_name", input.group_name)
          .eq("album_name", input.album_name)
          .order("sort_order", { ascending: false })
          .limit(1)
          .maybeSingle();

        nextOrder = typeof maxRow?.sort_order === "number" ? maxRow.sort_order + 1 : 0;
      }

      const { error } = await supabase.from("portfolio_photos").insert({
        group_name: input.group_name,
        album_name: input.album_name,
        title: cleanTitle,
        image_url: input.image_url,
        sort_order: nextOrder,
      });

      if (error) {
        return fail("DB_ERROR", mapDbError(error));
      }
    }

    revalidatePortfolioRoutes();
    return ok();
  }
);

export const savePortfolioAlbumLinkAction = defineAction<SavePortfolioAlbumLinkInput, void>(
  savePortfolioAlbumLinkSchema,
  async (input, { supabase }) => {
    const { error } = await supabase.from("portfolio_albums").upsert(
      {
        group_name: input.group_name,
        album_name: input.album_name,
        external_url: input.external_url || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "group_name,album_name" }
    );

    if (error) {
      return fail("DB_ERROR", mapDbError(error));
    }

    revalidatePortfolioRoutes();
    return ok();
  }
);

export const reorderPortfolioPhotosAction = defineAction<string[], void>(
  reorderPortfolioPhotosSchema,
  async (orderedIds, { supabase }) => {
    const results = await Promise.all(
      orderedIds.map((id, index) =>
        supabase
          .from("portfolio_photos")
          .update({ sort_order: index })
          .eq("id", id)
      )
    );

    const failed = results.find((r) => r.error);
    if (failed?.error) {
      return fail("DB_ERROR", mapDbError(failed.error));
    }

    revalidatePortfolioRoutes();
    return ok();
  }
);

export async function deletePortfolioPhotoAction(id: string): Promise<ActionResult<void>> {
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
    return fail("VALIDATION_ERROR", "Mã ảnh không hợp lệ.");
  }

  const { data: existing } = await ctx.supabase
    .from("portfolio_photos")
    .select("image_url")
    .eq("id", parsedId.data)
    .maybeSingle();

  const { error } = await ctx.supabase
    .from("portfolio_photos")
    .delete()
    .eq("id", parsedId.data);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  if (existing?.image_url) {
    const storagePath = extractStoragePath(String(existing.image_url));
    if (storagePath) {
      await ctx.supabase.storage.from("portfolio").remove([storagePath]);
    }
  }

  revalidatePortfolioRoutes();
  return ok();
}

export async function renamePortfolioAlbumAction(
  groupName: MainGroup,
  oldAlbumName: string,
  newAlbumName: string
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

  const parsed = renamePortfolioAlbumSchema.safeParse({
    groupName,
    oldAlbumName,
    newAlbumName,
  });
  if (!parsed.success) {
    return fail(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Tên album không hợp lệ."
    );
  }

  const { error } = await ctx.supabase
    .from("portfolio_photos")
    .update({
      album_name: parsed.data.newAlbumName,
      title: parsed.data.newAlbumName,
    })
    .eq("group_name", parsed.data.groupName)
    .eq("album_name", parsed.data.oldAlbumName);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  await ctx.supabase
    .from("portfolio_albums")
    .update({ album_name: parsed.data.newAlbumName })
    .eq("group_name", parsed.data.groupName)
    .eq("album_name", parsed.data.oldAlbumName);

  revalidatePortfolioRoutes();
  return ok();
}

export async function deletePortfolioAlbumAction(
  groupName: MainGroup,
  albumName: string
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

  const parsed = deletePortfolioAlbumSchema.safeParse({
    groupName,
    albumName,
  });
  if (!parsed.success) {
    return fail(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Tên album không hợp lệ."
    );
  }

  const { data: existingRows } = await ctx.supabase
    .from("portfolio_photos")
    .select("image_url")
    .eq("group_name", parsed.data.groupName)
    .eq("album_name", parsed.data.albumName);

  const { error } = await ctx.supabase
    .from("portfolio_photos")
    .delete()
    .eq("group_name", parsed.data.groupName)
    .eq("album_name", parsed.data.albumName);

  if (error) {
    return fail("DB_ERROR", mapDbError(error));
  }

  await ctx.supabase
    .from("portfolio_albums")
    .delete()
    .eq("group_name", parsed.data.groupName)
    .eq("album_name", parsed.data.albumName);

  const pathsToRemove = (existingRows ?? [])
    .map((r) => extractStoragePath(r.image_url))
    .filter((p): p is string => Boolean(p));

  if (pathsToRemove.length > 0) {
    await ctx.supabase.storage.from("portfolio").remove(pathsToRemove);
  }

  revalidatePortfolioRoutes();
  return ok();
}