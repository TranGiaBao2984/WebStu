import { z } from "zod";
import { uuidSchema } from "@/lib/validation";
import { vi } from "@/i18n/vi";

export const EXPENSE_SCOPES = ["booking", "general", "capex"] as const;

export const createExpenseSchema = z
  .object({
    scope: z.enum(EXPENSE_SCOPES, {
      message: vi.finance.validation.invalidScope,
    }),
    booking_id: z.string().optional().or(z.literal("")),
    category: z
      .string()
      .trim()
      .min(1, vi.finance.validation.categoryRequired)
      .max(150, vi.finance.validation.categoryMax),
    amount: z
      .number()
      .int(vi.finance.validation.amountInt)
      .positive(vi.finance.validation.amountPositive)
      .max(10_000_000_000),
    is_paid: z.boolean(),
    paid_at: z.string().optional().or(z.literal("")),
  })
  .superRefine((val, ctx) => {
    if (val.scope === "booking" && val.booking_id && !uuidSchema.safeParse(val.booking_id).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["booking_id"],
        message: vi.finance.validation.invalidBooking,
      });
    }
  });

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;