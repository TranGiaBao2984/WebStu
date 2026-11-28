import { z } from "zod";

export const uuidSchema = z.string().uuid("Mã định danh không hợp lệ.");

export const dateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không đúng định dạng YYYY-MM-DD.");

export const timeKeySchema = z
  .string()
  .regex(/^\d{2}:\d{2}(:\d{2})?$/, "Giờ không đúng định dạng HH:mm.");

export const monthKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/, "Tháng không đúng định dạng YYYY-MM.");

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
  .max(500, "Đường dẫn tối đa 500 ký tự.")
  .refine(isSafeHttpsUrl, "Đường dẫn phải bắt đầu bằng https:// và đúng định dạng URL.");

/**
 * Cho phép chuỗi rỗng hoặc tự bổ sung https:// nếu người dùng nhập domain thuần (vd: facebook.com/abc),
 * đồng thời từ chối các giao thức nguy hiểm như javascript:, data:, http:.
 */
export const optionalHttpsUrlSchema = z
  .string()
  .trim()
  .max(500, "Đường dẫn tối đa 500 ký tự.")
  .transform((val) => {
    if (!val) return "";
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(val) && !val.includes(":")) {
      return `https://${val}`;
    }
    return val;
  })
  .refine((val) => val === "" || isSafeHttpsUrl(val), {
    message: "Đường dẫn phải sử dụng giao thức bảo mật https://.",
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