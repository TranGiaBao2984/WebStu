import { z } from "zod";
import { dateKeySchema, httpsUrlSchema, uuidSchema } from "@/lib/validation";
import { vi } from "@/i18n/vi";

export const ALBUM_STATUSES = [
  "draft",
  "awaiting_client",
  "client_selecting",
  "client_done",
  "retouching",
  "ready",
  "delivered",
] as const;

export const albumStatusSchema = z.enum(ALBUM_STATUSES, {
  message: vi.albums.validation.invalidStatus,
});

export const createAlbumSchema = z
  .object({
    booking_id: z.string().optional().or(z.literal("")),
    title: z.string().trim().min(1, vi.albums.validation.titleRequired).max(160, vi.albums.validation.titleMax),
    source_ref: httpsUrlSchema,
    max_selectable: z
      .number()
      .int(vi.albums.validation.maxSelectableInt)
      .min(1, vi.albums.validation.maxSelectableMin)
      .max(5000, vi.albums.validation.maxSelectableMax)
      .nullable()
      .optional(),
    due_date: z.string().optional().or(z.literal("")),
  })
  .superRefine((val, ctx) => {
    if (val.booking_id && !uuidSchema.safeParse(val.booking_id).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["booking_id"],
        message: vi.albums.validation.invalidBooking,
      });
    }
    if (val.due_date && !dateKeySchema.safeParse(val.due_date).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["due_date"],
        message: vi.albums.validation.invalidDueDate,
      });
    }
  });

export const publicAlbumTokenSchema = z
  .string()
  .trim()
  .regex(/^[a-f0-9]{24,64}$/i, vi.albums.validation.invalidToken);

export const submitPublicSelectionSchema = z.object({
  token: publicAlbumTokenSchema,
  selectedFiles: z
    .array(
      z
        .string()
        .trim()
        .min(1, vi.albums.validation.fileCodeRequired)
        .max(120, vi.albums.validation.fileCodeMax)
    )
    .max(1000, vi.albums.validation.filesMax),
  clientNote: z.string().trim().max(1000, vi.albums.validation.noteMax),
  finalize: z.boolean(),
});

export type CreateAlbumInput = z.infer<typeof createAlbumSchema>;
export type SubmitPublicSelectionInput = z.infer<typeof submitPublicSelectionSchema>;