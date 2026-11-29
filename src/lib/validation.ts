import { z } from "zod";
import { vi } from "@/i18n/vi";

export const uuidSchema = z.string().uuid(vi.errors.validation.invalidUuid);

export const dateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, vi.errors.validation.invalidDate);

export const timeKeySchema = z
  .string()
  .regex(/^\d{2}:\d{2}(:\d{2})?$/, vi.errors.validation.invalidTime);

export const monthKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/, vi.errors.validation.invalidMonth);

export function isSafeHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export const httpsUrlSchema = z
  .string()
  .trim()
  .max(500, vi.errors.validation.urlMaxLength)
  .refine(isSafeHttpsUrl, vi.errors.validation.urlHttpsRequired);

/**
 * Cho phép chuỗi rỗng hoặc tự bổ sung https:// nếu người dùng nhập domain thuần (vd: facebook.com/abc),
 * đồng thời từ chối các giao thức nguy hiểm như javascript:, data:, http:.
 */
export const optionalHttpsUrlSchema = z
  .string()
  .trim()
  .max(500, vi.errors.validation.urlMaxLength)
  .transform((val) => {
    if (!val) return "";
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(val) && !val.includes(":")) {
      return `https://${val}`;
    }
    return val;
  })
  .refine((val) => val === "" || isSafeHttpsUrl(val), {
    message: vi.errors.validation.urlHttpsProtocol,
  });

/**
 * Loại bỏ các ký tự điều khiển cú pháp bộ lọc PostgREST (.or / ilike)
 * để tránh người dùng nhập dấu phẩy, ngoặc hoặc wildcard làm sai lệch truy vấn.
 */
export function sanitizePostgrestSearch(raw: string, maxLength = 80): string {
  return raw
    .trim()
    .slice(0, maxLength)
    .replace(/[,()*\\;%_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}