"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { modelSchema, type ModelInput } from "./schema";

type ActionResult = { ok: true } | { ok: false; message: string };

function normalizePayload(parsed: ModelInput) {
  const uniquePhotos = Array.from(
    new Set(
      [parsed.avatar_url, ...(parsed.gallery_urls ?? [])]
        .map((u) => u?.trim())
        .filter((u): u is string => Boolean(u))
    )
  );
  const cover = uniquePhotos[0] ?? null;
  const uniqueStyles = Array.from(
    new Set((parsed.styles ?? []).map((s) => s.trim()).filter(Boolean))
  );

  const allowedSet = new Set(uniquePhotos);
  const cleanedPhotoNotes: Record<string, string> = {};
  if (parsed.photo_notes && typeof parsed.photo_notes === "object") {
    for (const [rawUrl, rawNote] of Object.entries(parsed.photo_notes)) {
      const cleanUrl = rawUrl.trim();
      const cleanNote = typeof rawNote === "string" ? rawNote.trim() : "";
      if (cleanUrl && allowedSet.has(cleanUrl) && cleanNote) {
        cleanedPhotoNotes[cleanUrl] = cleanNote;
      }
    }
  }

  return {
    name: parsed.name.trim(),
    avatar_url: cover,
    gallery_urls: uniquePhotos,
    phone: parsed.phone?.trim() || null,
    social_link: parsed.social_link?.trim() || null,
    styles: uniqueStyles,
    notes: parsed.notes?.trim() || null,
    photo_notes: cleanedPhotoNotes,
  };
}

function extractModelStoragePaths(urls: (string | null | undefined)[]): string[] {
  const marker = "/storage/v1/object/public/models/";
  const paths: string[] = [];
  for (const url of urls) {
    if (!url) continue;
    const idx = url.indexOf(marker);
    if (idx !== -1) {
      const rawPath = url.slice(idx + marker.length).split("?")[0];
      if (rawPath) {
        paths.push(decodeURIComponent(rawPath));
      }
    }
  }
  return Array.from(new Set(paths));
}

export async function createModelAction(input: ModelInput): Promise<ActionResult> {
  const parsed = modelSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  }

  const supabase = await createClient();
  const payload = normalizePayload(parsed.data);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let { error } = await (supabase as any).from("studio_models").insert(payload);

  if (error && String(error.message ?? "").includes("photo_notes")) {
    const { photo_notes: _ignored, ...legacyPayload } = payload;
    void _ignored;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const retry = await (supabase as any).from("studio_models").insert(legacyPayload);
    error = retry.error;
  }

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/models");
  return { ok: true };
}

export async function updateModelAction(id: string, input: ModelInput): Promise<ActionResult> {
  const parsed = modelSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  }

  const supabase = await createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: existing } = await (supabase as any)
    .from("studio_models")
    .select("avatar_url, gallery_urls")
    .eq("id", id)
    .single();

  const payload = {
    ...normalizePayload(parsed.data),
    updated_at: new Date().toISOString(),
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let { error } = await (supabase as any)
    .from("studio_models")
    .update(payload)
    .eq("id", id);

  if (error && String(error.message ?? "").includes("photo_notes")) {
    const { photo_notes: _ignored, ...legacyPayload } = payload;
    void _ignored;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const retry = await (supabase as any)
      .from("studio_models")
      .update(legacyPayload)
      .eq("id", id);
    error = retry.error;
  }

  if (error) {
    return { ok: false, message: error.message };
  }

  if (existing) {
    const oldUrls: string[] = [
      existing.avatar_url,
      ...(Array.isArray(existing.gallery_urls) ? existing.gallery_urls : []),
    ].filter(Boolean);
    const keptSet = new Set(payload.gallery_urls);
    const removedUrls = oldUrls.filter((u) => !keptSet.has(u));
    const pathsToRemove = extractModelStoragePaths(removedUrls);
    if (pathsToRemove.length > 0) {
      await supabase.storage.from("models").remove(pathsToRemove);
    }
  }

  revalidatePath("/models");
  return { ok: true };
}

export async function updateModelPhotoNoteAction(
  modelId: string,
  photoUrl: string,
  rawNote: string
): Promise<ActionResult> {
  const cleanUrl = photoUrl.trim();
  if (!modelId || !cleanUrl) {
    return { ok: false, message: "Không xác định được ảnh cần ghi chú" };
  }

  const cleanNote = rawNote.trim();
  if (cleanNote.length > 2000) {
    return { ok: false, message: "Ghi chú set up đèn tối đa 2000 ký tự" };
  }

  const supabase = await createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: existing, error: fetchErr } = await (supabase as any)
    .from("studio_models")
    .select("photo_notes")
    .eq("id", modelId)
    .single();

  if (fetchErr) {
    const msg = String(fetchErr.message ?? "");
    if (msg.includes("photo_notes") || fetchErr.code === "42703") {
      return {
        ok: false,
        message: "Chưa tạo cột photo_notes trên Supabase. Hãy chạy lệnh SQL thêm cột photo_notes trước nhé.",
      };
    }
    return { ok: false, message: msg || "Không tìm thấy hồ sơ mẫu" };
  }

  const currentNotes: Record<string, string> =
    existing?.photo_notes && typeof existing.photo_notes === "object" && !Array.isArray(existing.photo_notes)
      ? { ...(existing.photo_notes as Record<string, string>) }
      : {};

  if (cleanNote) {
    currentNotes[cleanUrl] = cleanNote;
  } else {
    delete currentNotes[cleanUrl];
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("studio_models")
    .update({
      photo_notes: currentNotes,
      updated_at: new Date().toISOString(),
    })
    .eq("id", modelId);

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/models");
  return { ok: true };
}

export async function appendModelPhotosAction(
  id: string,
  newUrls: string[]
): Promise<ActionResult> {
  const cleanNew = newUrls.map((u) => u.trim()).filter(Boolean);
  if (cleanNew.length === 0) {
    return { ok: false, message: "Không có ảnh hợp lệ để thêm" };
  }

  const supabase = await createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: existing, error: fetchErr } = await (supabase as any)
    .from("studio_models")
    .select("avatar_url, gallery_urls")
    .eq("id", id)
    .single();

  if (fetchErr || !existing) {
    return { ok: false, message: fetchErr?.message ?? "Không tìm thấy bạn mẫu" };
  }

  const merged = Array.from(
    new Set(
      [
        existing.avatar_url,
        ...(Array.isArray(existing.gallery_urls) ? existing.gallery_urls : []),
        ...cleanNew,
      ].filter((u): u is string => Boolean(u))
    )
  );

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("studio_models")
    .update({
      avatar_url: merged[0] ?? null,
      gallery_urls: merged,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/models");
  return { ok: true };
}

export async function deleteModelAction(id: string): Promise<ActionResult> {
  const supabase = await createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: existing } = await (supabase as any)
    .from("studio_models")
    .select("avatar_url, gallery_urls")
    .eq("id", id)
    .single();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any).from("studio_models").delete().eq("id", id);

  if (error) {
    return { ok: false, message: error.message };
  }

  if (existing) {
    const paths = extractModelStoragePaths([
      existing.avatar_url,
      ...(Array.isArray(existing.gallery_urls) ? existing.gallery_urls : []),
    ]);
    if (paths.length > 0) {
      await supabase.storage.from("models").remove(paths);
    }
  }

  revalidatePath("/models");
  return { ok: true };
}

export async function bulkDeleteModelsAction(ids: string[]): Promise<ActionResult> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return { ok: false, message: "Chưa chọn bạn mẫu nào để xóa" };
  }

  const supabase = await createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: rows } = await (supabase as any)
    .from("studio_models")
    .select("avatar_url, gallery_urls")
    .in("id", uniqueIds);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("studio_models")
    .delete()
    .in("id", uniqueIds);

  if (error) {
    return { ok: false, message: error.message };
  }

  if (Array.isArray(rows) && rows.length > 0) {
    const allUrls: string[] = [];
    for (const r of rows) {
      if (r.avatar_url) allUrls.push(String(r.avatar_url));
      if (Array.isArray(r.gallery_urls)) {
        for (const u of r.gallery_urls) allUrls.push(String(u));
      }
    }
    const paths = extractModelStoragePaths(allUrls);
    if (paths.length > 0) {
      await supabase.storage.from("models").remove(paths);
    }
  }

  revalidatePath("/models");
  return { ok: true };
}

// ============================================================================
// CRUD DANH MỤC PHONG CÁCH / CONCEPT (studio_model_styles)
// ============================================================================

export async function createModelStyleAction(rawName: string): Promise<ActionResult> {
  const cleanName = rawName.trim();
  if (!cleanName) {
    return { ok: false, message: "Vui lòng nhập tên phong cách" };
  }
  if (cleanName.length > 60) {
    return { ok: false, message: "Tên phong cách tối đa 60 ký tự" };
  }

  const supabase = await createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: existingRows } = await (supabase as any)
    .from("studio_model_styles")
    .select("id, name, sort_order");

  const rows: { id: string; name: string; sort_order: number }[] = Array.isArray(existingRows)
    ? existingRows
    : [];

  if (rows.some((r) => r.name.toLowerCase() === cleanName.toLowerCase())) {
    return { ok: false, message: "Phong cách này đã tồn tại" };
  }

  const nextOrder =
    rows.length > 0 ? Math.max(...rows.map((r) => Number(r.sort_order ?? 0))) + 1 : 0;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("studio_model_styles")
    .insert({ name: cleanName, sort_order: nextOrder });

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/models");
  return { ok: true };
}

export async function updateModelStyleAction(
  id: string,
  oldName: string,
  rawNewName: string
): Promise<ActionResult> {
  const cleanNew = rawNewName.trim();
  const cleanOld = oldName.trim();

  if (!cleanNew) {
    return { ok: false, message: "Tên phong cách không được để trống" };
  }
  if (cleanNew.length > 60) {
    return { ok: false, message: "Tên phong cách tối đa 60 ký tự" };
  }
  if (cleanNew === cleanOld) {
    return { ok: true };
  }

  const supabase = await createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: allStyles } = await (supabase as any)
    .from("studio_model_styles")
    .select("id, name");

  if (
    Array.isArray(allStyles) &&
    allStyles.some(
      (r: { id: string; name: string }) =>
        r.id !== id && r.name.toLowerCase() === cleanNew.toLowerCase()
    )
  ) {
    return { ok: false, message: "Tên phong cách mới bị trùng với phong cách đã có" };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("studio_model_styles")
    .update({ name: cleanNew })
    .eq("id", id);

  if (error) {
    return { ok: false, message: error.message };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: affectedModels } = await (supabase as any)
    .from("studio_models")
    .select("id, styles")
    .contains("styles", [cleanOld]);

  if (Array.isArray(affectedModels)) {
    for (const m of affectedModels) {
      const currentStyles: string[] = Array.isArray(m.styles) ? m.styles : [];
      const updatedStyles = Array.from(
        new Set(currentStyles.map((s) => (s === cleanOld ? cleanNew : s)))
      );
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase as any)
        .from("studio_models")
        .update({ styles: updatedStyles, updated_at: new Date().toISOString() })
        .eq("id", m.id);
    }
  }

  revalidatePath("/models");
  return { ok: true };
}

export async function deleteModelStyleAction(
  id: string,
  styleName: string
): Promise<ActionResult> {
  const cleanName = styleName.trim();
  const supabase = await createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("studio_model_styles")
    .delete()
    .eq("id", id);

  if (error) {
    return { ok: false, message: error.message };
  }

  if (cleanName) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: affectedModels } = await (supabase as any)
      .from("studio_models")
      .select("id, styles")
      .contains("styles", [cleanName]);

    if (Array.isArray(affectedModels)) {
      for (const m of affectedModels) {
        const currentStyles: string[] = Array.isArray(m.styles) ? m.styles : [];
        const updatedStyles = currentStyles.filter((s) => s !== cleanName);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (supabase as any)
          .from("studio_models")
          .update({ styles: updatedStyles, updated_at: new Date().toISOString() })
          .eq("id", m.id);
      }
    }
  }

  revalidatePath("/models");
  return { ok: true };
}

export async function reorderModelStylesAction(orderedIds: string[]): Promise<ActionResult> {
  const supabase = await createClient();

  for (let i = 0; i < orderedIds.length; i++) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabase as any)
      .from("studio_model_styles")
      .update({ sort_order: i })
      .eq("id", orderedIds[i]);

    if (error) {
      return { ok: false, message: error.message };
    }
  }

  revalidatePath("/models");
  return { ok: true };
}