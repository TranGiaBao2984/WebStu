import { z } from "zod";
import { vi } from "@/i18n/vi";

export const studioSettingsSchema = z.object({
  studio_name: z.string().trim().min(1, vi.settings.validation.studioNameRequired).max(120),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  timezone: z
    .string()
    .trim()
    .min(1)
    .regex(/^[A-Za-z_]+(?:\/[A-Za-z_]+)+$/, vi.settings.validation.invalidTimezone),
  doc_footer: z.string().trim().max(500).optional().or(z.literal("")),
});

export const servicePackageSchema = z.object({
  name: z.string().trim().min(1, vi.settings.validation.packageNameRequired).max(150),
  price: z
    .number()
    .refine((val) => !Number.isNaN(val), vi.settings.validation.packagePriceInvalid)
    .int(vi.settings.validation.packagePriceInt)
    .min(0, vi.settings.validation.packagePriceMin)
    .max(10_000_000_000),
  is_active: z.boolean(),
});

export type StudioSettingsInput = z.infer<typeof studioSettingsSchema>;
export type ServicePackageInput = z.infer<typeof servicePackageSchema>;