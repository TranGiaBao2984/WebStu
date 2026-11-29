import { z } from "zod";
import { vi } from "@/i18n/vi";

export const loginSchema = z.object({
  email: z.string().trim().email(vi.auth.validation.invalidEmail),
  password: z.string().min(6, vi.auth.validation.passwordMin),
});

export type LoginInput = z.infer<typeof loginSchema>;
