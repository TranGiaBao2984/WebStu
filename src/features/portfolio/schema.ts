import { z } from "zod";
import { httpsUrlSchema, optionalHttpsUrlSchema, uuidSchema } from "@/lib/validation";
import { vi } from "@/i18n/vi";

export const mainGroupSchema = z.enum(["Concept", "Ngoại cảnh"], {
  message: vi.portfolio.validation.invalidGroup,
});

export const albumNameSchema = z
  .string()
  .trim()
  .min(1, vi.portfolio.validation.albumNameRequired)
  .max(120, vi.portfolio.validation.albumNameMax)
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
  .min(1, vi.portfolio.validation.reorderEmpty)
  .max(500, vi.portfolio.validation.reorderMax);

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