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

  return {
    name: parsed.name.trim(),
    avatar_url: cover,
    gallery_urls: uniquePhotos,
    phone: parsed.phone?.trim() || null,
    social_link: parsed.social_link?.trim() || null,
    styles: uniqueStyles,
    notes: parsed.notes?.trim() || null,
  };
}

export async function createModelAction(input: ModelInput): Promise<ActionResult> {
  const parsed = modelSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" };
  }

  const supabase = await createClient();
  const payload = normalizePayload(parsed.data);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any).from("studio_models").insert(payload);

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
  const payload = {
    ...normalizePayload(parsed.data),
    updated_at: new Date().toISOString(),
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabase as any)
    .from("studio_models")
    .update(payload)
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
  const { error } = await (supabase as any).from("studio_models").delete().eq("id", id);

  if (error) {
    return { ok: false, message: error.message };
  }

  revalidatePath("/models");
  return { ok: true };
}