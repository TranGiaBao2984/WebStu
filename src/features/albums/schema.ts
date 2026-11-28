import { z } from "zod";
import { dateKeySchema, httpsUrlSchema, uuidSchema } from "@/lib/validation";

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
  message: "Trạng thái album không hợp lệ.",
});

export const createAlbumSchema = z
  .object({
    booking_id: z.string().optional().or(z.literal("")),
    title: z.string().trim().min(1, "Vui lòng nhập tên Album.").max(160, "Tên Album tối đa 160 ký tự."),
    source_ref: httpsUrlSchema,
    max_selectable: z
      .number()
      .int("Số ảnh tối đa phải là số nguyên.")
      .min(1, "Số ảnh tối đa phải lớn hơn 0.")
      .max(5000, "Số ảnh tối đa không vượt quá 5000.")
      .nullable()
      .optional(),
    due_date: z.string().optional().or(z.literal("")),
  })
  .superRefine((val, ctx) => {
    if (val.booking_id && !uuidSchema.safeParse(val.booking_id).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["booking_id"],
        message: "Lịch hẹn được chọn không hợp lệ.",
      });
    }
    if (val.due_date && !dateKeySchema.safeParse(val.due_date).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["due_date"],
        message: "Hạn chọn ảnh không hợp lệ.",
      });
    }
  });

export const publicAlbumTokenSchema = z
  .string()
  .trim()
  .regex(/^[a-f0-9]{24,64}$/i, "Đường dẫn album không hợp lệ.");

export const submitPublicSelectionSchema = z.object({
  token: publicAlbumTokenSchema,
  selectedFiles: z
    .array(
      z
        .string()
        .trim()
        .min(1, "Mã ảnh không được để trống.")
        .max(120, "Mỗi mã ảnh tối đa 120 ký tự.")
    )
    .max(1000, "Danh sách chọn tối đa 1000 mã ảnh."),
  clientNote: z.string().trim().max(1000, "Ghi chú tối đa 1000 ký tự."),
  finalize: z.boolean(),
});

export type CreateAlbumInput = z.infer<typeof createAlbumSchema>;
export type SubmitPublicSelectionInput = z.infer<typeof submitPublicSelectionSchema>;