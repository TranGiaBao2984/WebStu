import { createClient } from "@/lib/supabase/server";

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
}

export async function listStudioModels(): Promise<{
  models: StudioModelItem[];
  tableMissing: boolean;
}> {
  const supabase = await createClient();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any)
    .from("studio_models")
    .select("id, name, avatar_url, gallery_urls, phone, social_link, styles, notes, created_at")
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
  }));

  return { models, tableMissing: false };
}