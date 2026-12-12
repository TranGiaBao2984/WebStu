import { z } from "zod";

export const modelSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên bạn mẫu").max(120, "Tên tối đa 120 ký tự"),
  avatar_url: z.string().trim().optional().default(""),
  gallery_urls: z.array(z.string().trim()).optional().default([]),
  phone: z.string().trim().max(40).optional().default(""),
  social_link: z.string().trim().max(500).optional().default(""),
  styles: z.array(z.string().trim()).optional().default([]),
  notes: z.string().trim().max(2000).optional().default(""),
  photo_notes: z.record(z.string(), z.string().max(2000)).optional().default({}),
});

export type ModelInput = z.infer<typeof modelSchema>;