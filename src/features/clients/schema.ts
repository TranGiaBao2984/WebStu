import { z } from "zod";
import { optionalHttpsUrlSchema } from "@/lib/validation";
import { vi } from "@/i18n/vi";

export const clientSchema = z.object({
  name: z.string().trim().min(1, vi.clients.validation.nameRequired).max(120, vi.clients.validation.nameMax),
  phone: z.string().trim().max(25, vi.clients.validation.phoneMax).optional().or(z.literal("")),
  link: optionalHttpsUrlSchema.optional().default(""),
  source: z.string().trim().max(80, vi.clients.validation.sourceMax).optional().or(z.literal("")),
});

export type ClientInput = z.input<typeof clientSchema>;