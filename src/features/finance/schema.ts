import { z } from "zod";
import { uuidSchema } from "@/lib/validation";

export const EXPENSE_SCOPES = ["booking", "general", "capex"] as const;

export const createExpenseSchema = z
  .object({
    scope: z.enum(EXPENSE_SCOPES, {
      message: "Nhóm chi phí không hợp lệ.",
    }),
    booking_id: z.string().optional().or(z.literal("")),
    category: z
      .string()
      .trim()
      .min(1, "Vui lòng nhập hạng mục chi phí.")
      .max(150, "Nội dung khoản chi tối đa 150 ký tự."),
    amount: z
      .number()
      .int("Số tiền phải là số nguyên VND.")
      .positive("Số tiền chi phí phải lớn hơn 0.")
      .max(10_000_000_000),
    is_paid: z.boolean(),
    paid_at: z.string().optional().or(z.literal("")),
  })
  .superRefine((val, ctx) => {
    if (val.scope === "booking" && val.booking_id && !uuidSchema.safeParse(val.booking_id).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["booking_id"],
        message: "Lịch hẹn được chọn không hợp lệ.",
      });
    }
  });

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;