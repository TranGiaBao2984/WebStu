import { z } from "zod";
import { optionalHttpsUrlSchema } from "@/lib/validation";

export const clientSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên khách hàng").max(120, "Tên khách hàng tối đa 120 ký tự"),
  phone: z.string().trim().max(25, "Số điện thoại tối đa 25 ký tự").optional().or(z.literal("")),
  link: optionalHttpsUrlSchema.optional().default(""),
  source: z.string().trim().max(80, "Nguồn khách tối đa 80 ký tự").optional().or(z.literal("")),
});

export type ClientInput = z.input<typeof clientSchema>;