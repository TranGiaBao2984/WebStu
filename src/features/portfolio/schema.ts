import { z } from "zod";
import { httpsUrlSchema, optionalHttpsUrlSchema, uuidSchema } from "@/lib/validation";

export const mainGroupSchema = z.enum(["Concept", "Ngoại cảnh"], {
  message: "Nhóm danh mục không hợp lệ.",
});

export const albumNameSchema = z
  .string()
  .trim()
  .min(1, "Vui lòng nhập tên Album.")
  .max(120, "Tên Album tối đa 120 ký tự.")
  .transform((val) => val.normalize("NFC"));

export const savePortfolioPhotoSchema = z.object({
  id: uuidSchema.optional(),
  group_name: mainGroupSchema,
  album_name: albumNameSchema,
  title: z.string().trim().max(150).optional(),
  image_url: httpsUrlSchema,
  sort_order: z.number().int().min(0).max(10000).optional(),
});

export const savePortfolioAlbumLinkSchema = z.object({
  group_name: mainGroupSchema,
  album_name: albumNameSchema,
  external_url: optionalHttpsUrlSchema,
});

export const reorderPortfolioPhotosSchema = z
  .array(uuidSchema)
  .min(1, "Danh sách sắp xếp trống.")
  .max(500, "Danh sách sắp xếp tối đa 500 ảnh.");

export const renamePortfolioAlbumSchema = z.object({
  groupName: mainGroupSchema,
  oldAlbumName: albumNameSchema,
  newAlbumName: albumNameSchema,
});

export const deletePortfolioAlbumSchema = z.object({
  groupName: mainGroupSchema,
  albumName: albumNameSchema,
});

export type SavePortfolioPhotoInput = z.input<typeof savePortfolioPhotoSchema>;
export type SavePortfolioAlbumLinkInput = z.input<typeof savePortfolioAlbumLinkSchema>;