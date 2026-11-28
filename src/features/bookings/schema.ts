import { z } from "zod";
import { dateKeySchema, timeKeySchema, uuidSchema } from "@/lib/validation";

export const BOOKING_STATUSES = [
  "pending",
  "confirmed",
  "shooting",
  "selecting",
  "selected",
  "retouching",
  "retouched",
  "completed",
  "cancelled",
] as const;

export type BookingStatusValue = (typeof BOOKING_STATUSES)[number];

export const bookingStatusSchema = z.enum(BOOKING_STATUSES, {
  message: "Trạng thái lịch hẹn không hợp lệ.",
});

export const updateBookingInfoSchema = z.object({
  title: z.string().trim().min(1, "Vui lòng nhập tên buổi chụp").max(160),
  note: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const createBookingSchema = z
  .object({
    client_mode: z.enum(["existing", "new"]),
    client_id: z.string().optional().or(z.literal("")),
    new_client_name: z.string().trim().max(120).optional().or(z.literal("")),
    new_client_phone: z.string().trim().max(25).optional().or(z.literal("")),
    new_client_source: z.string().trim().max(80).optional().or(z.literal("")),
    title: z.string().trim().min(1, "Vui lòng nhập tên buổi chụp").max(160),
    note: z.string().trim().max(1000).optional().or(z.literal("")),
    package_id: z.string().optional().or(z.literal("")),
    custom_item_name: z.string().trim().max(150).optional().or(z.literal("")),
    custom_item_amount: z.number().int().min(0).max(10_000_000_000),
    session_date: z.string().optional().or(z.literal("")),
    start_time: z.string().optional().or(z.literal("")),
    end_time: z.string().optional().or(z.literal("")),
    location: z.string().trim().max(200).optional().or(z.literal("")),
    crew_note: z.string().trim().max(200).optional().or(z.literal("")),
    deposit_amount: z.number().int().min(0).max(10_000_000_000),
    deposit_method: z.string().trim().max(60).optional().or(z.literal("")),
  })
  .superRefine((val, ctx) => {
    if (val.client_mode === "existing") {
      if (!val.client_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["client_id"],
          message: "Vui lòng chọn khách hàng",
        });
      } else if (!uuidSchema.safeParse(val.client_id).success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["client_id"],
          message: "Khách hàng được chọn không hợp lệ",
        });
      }
    }
    if (val.client_mode === "new" && !val.new_client_name) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["new_client_name"],
        message: "Vui lòng nhập tên khách hàng mới",
      });
    }
    if (val.package_id && !uuidSchema.safeParse(val.package_id).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["package_id"],
        message: "Gói dịch vụ không hợp lệ",
      });
    }
    if (val.session_date && !dateKeySchema.safeParse(val.session_date).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["session_date"],
        message: "Ngày chụp không hợp lệ",
      });
    }
    if (val.start_time && !timeKeySchema.safeParse(val.start_time).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["start_time"],
        message: "Giờ bắt đầu không hợp lệ",
      });
    }
    if (val.end_time && !timeKeySchema.safeParse(val.end_time).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["end_time"],
        message: "Giờ kết thúc không hợp lệ",
      });
    }
    if (val.session_date && val.start_time && val.end_time) {
      if (val.end_time <= val.start_time) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["end_time"],
          message: "Giờ kết thúc phải sau giờ bắt đầu",
        });
      }
    }
  });

export const bookingItemSchema = z
  .object({
    kind: z.enum(["package", "custom", "surcharge"]),
    package_id: z.string().optional().or(z.literal("")),
    name: z.string().trim().min(1, "Vui lòng nhập tên hạng mục").max(150),
    amount: z
      .number()
      .int("Số tiền phải là số nguyên VND")
      .min(-10_000_000_000)
      .max(10_000_000_000),
  })
  .superRefine((val, ctx) => {
    if (val.package_id && !uuidSchema.safeParse(val.package_id).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["package_id"],
        message: "Gói dịch vụ không hợp lệ",
      });
    }
  });

export const bookingSessionSchema = z
  .object({
    session_date: dateKeySchema,
    start_time: timeKeySchema,
    end_time: timeKeySchema,
    location: z.string().trim().max(200).optional().or(z.literal("")),
    crew_note: z.string().trim().max(200).optional().or(z.literal("")),
  })
  .refine((v) => v.end_time > v.start_time, {
    message: "Giờ kết thúc phải sau giờ bắt đầu",
    path: ["end_time"],
  });

export const paymentSchema = z.object({
  kind: z.enum(["deposit", "balance", "refund"]),
  amount: z
    .number()
    .int("Số tiền phải là số nguyên VND")
    .positive("Số tiền phải lớn hơn 0")
    .max(10_000_000_000),
  paid_at: z.string().optional().or(z.literal("")),
  method: z.string().trim().max(60).optional().or(z.literal("")),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type UpdateBookingInfoInput = z.infer<typeof updateBookingInfoSchema>;
export type BookingItemInput = z.infer<typeof bookingItemSchema>;
export type BookingSessionInput = z.infer<typeof bookingSessionSchema>;
export type PaymentInput = z.infer<typeof paymentSchema>;