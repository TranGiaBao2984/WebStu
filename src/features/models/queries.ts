import { createClient } from "@/lib/supabase/server";
import { vi } from "@/i18n/vi";

export interface StudioModelItem {
  id: string;
  name: string;
  avatar_url: string | null;
  gallery_urls: string[];
  phone: string | null;
  social_link: string | null;
  styles: string[];
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface StudioModelStyleItem {
  id: string;
  name: string;
  sort_order: number;
}

export async function listStudioModels(): Promise<{
  models: StudioModelItem[];
  tableMissing: boolean;
}> {
  const supabase = await createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("studio_models")
    .select("id, name, avatar_url, gallery_urls, phone, social_link, styles, notes, created_at, updated_at")
    .order("created_at", { ascending: false });

  if (error) {
    const msg = String(error.message ?? "");
    if (msg.includes("studio_models") || error.code === "42P01" || error.code === "PGRST205") {
      return { models: [], tableMissing: true };
    }
    throw new Error(error.message);
  }

  const models: StudioModelItem[] = (data ?? []).map((row: Record<string, unknown>) => ({
    id: String(row.id ?? ""),
    name: String(row.name ?? ""),
    avatar_url: row.avatar_url ? String(row.avatar_url) : null,
    gallery_urls: Array.isArray(row.gallery_urls)
      ? row.gallery_urls.map((u) => String(u)).filter(Boolean)
      : [],
    phone: row.phone ? String(row.phone) : null,
    social_link: row.social_link ? String(row.social_link) : null,
    styles: Array.isArray(row.styles)
      ? row.styles.map((s) => String(s)).filter(Boolean)
      : [],
    notes: row.notes ? String(row.notes) : null,
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? row.created_at ?? ""),
  }));

  return { models, tableMissing: false };
}

export async function listStudioModelStyles(): Promise<{
  styles: StudioModelStyleItem[];
  stylesTableMissing: boolean;
}> {
  const supabase = await createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("studio_model_styles")
    .select("id, name, sort_order")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    const msg = String(error.message ?? "");
    if (
      msg.includes("studio_model_styles") ||
      error.code === "42P01" ||
      error.code === "PGRST205"
    ) {
      return {
        styles: vi.models.presetStyles.map((name, idx) => ({
          id: `preset-${idx}`,
          name,
          sort_order: idx,
        })),
        stylesTableMissing: true,
      };
    }
    throw new Error(error.message);
  }

  // Nếu bảng mới tạo và chưa có dòng nào, tự động nạp 8 phong cách mặc định để user có thể Sửa/Xóa ngay
  if (!data || data.length === 0) {
    const seedRows = vi.models.presetStyles.map((name, idx) => ({
      name,
      sort_order: idx,
    }));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: inserted, error: seedError } = await (supabase as any)
      .from("studio_model_styles")
      .insert(seedRows)
      .select("id, name, sort_order")
      .order("sort_order", { ascending: true });

    if (!seedError && Array.isArray(inserted) && inserted.length > 0) {
      return {
        styles: inserted.map((r: Record<string, unknown>, idx: number) => ({
          id: String(r.id ?? `seed-${idx}`),
          name: String(r.name ?? ""),
          sort_order: Number(r.sort_order ?? idx),
        })),
        stylesTableMissing: false,
      };
    }
  }

  const styles: StudioModelStyleItem[] = (data ?? []).map(
    (row: Record<string, unknown>, idx: number) => ({
      id: String(row.id ?? ""),
      name: String(row.name ?? ""),
      sort_order: Number(row.sort_order ?? idx),
    })
  );

  return { styles, stylesTableMissing: false };
}