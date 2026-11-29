# GEMINI.md — Hướng dẫn dự án Framevis

Ứng dụng web quản lý studio chụp ảnh (đặt lịch, lịch chụp, phiếu xác nhận, album chọn ảnh, khách hàng, tài chính & portfolio công khai), vận hành theo mô hình **1 tài khoản chủ studio**.

## 1. Tech stack & Thư viện cốt lõi
- **Core**: Next.js `16.4.6` (App Router), React `19.3.0`, TypeScript `^5` (`strict: true`), `pnpm@12.21.0`.
- **UI & Styling**: Tailwind CSS `4.3.3` (`@tailwindcss/postcss`), shadcn (`base-nova` trong `components.json`), `@base-ui/react` (`Input`), `lucide-react`, `class-variance-authority`, `cn`, `tw-animate-css`.
- **Backend / DB / Auth / Storage**: Supabase (`@supabase/ssr`, `@supabase/supabase-js`) với PostgreSQL, RLS, View (`v_booking_financials`), RPC (`finance_month`, `get_public_album`, `submit_public_album_selection`) và Storage bucket `portfolio`.
- **Validation & Form**: `zod` (`^4.6.7`), `react-hook-form` (`^7.92.0`), `@hookform/resolvers`.
- **Telemetry**: `@vercel/analytics`, `@vercel/speed-insights`.
- **Lưu ý thư viện**: `@tanstack/react-query` và `recharts` có trong `package.json` nhưng hiện chưa dùng trong `src/`.

## 2. Cấu trúc thư mục & Vai trò
- `src/app/`: Routing App Router, `layout.tsx`, `globals.css`, `not-found.tsx`, `global-error.tsx`.
  - `(app)/`: Khu vực quản trị cần đăng nhập (`dashboard`, `bookings` [`new`, `schedule`, `documents`, `[id]`], `albums` [`[token]`], `clients`, `finance`, `portfolio`, `settings`).
  - `(auth)/login/`: Trang đăng nhập (`/signup` và `/register` bị chặn ở `src/proxy.ts`).
  - `album/[token]/`, `customer/` (`[slug]`), `privacy/`: Route công khai cho khách (chọn ảnh qua token, portfolio ISR `3600s`, chính sách dữ liệu).
  - `api/health/route.ts`: API Route Handler duy nhất kiểm tra kết nối DB (`GET`).
- `src/features/<domain>/`: Logic theo domain (`albums`, `auth`, `bookings`, `clients`, `dashboard`, `documents`, `finance`, `portfolio`, `settings`), gồm `schema.ts` (Zod), `queries.ts` (đọc phía server), `actions.ts` (`"use server"`), riêng `portfolio` có `types.ts`.
- `src/components/`: Primitive dùng chung trong `ui/` (`Button`, `Card`, `Dialog`, `Input`, `Toast`, `ConfirmDialog`...), `layout/app-shell.tsx` và Client Component theo domain (`*-client.tsx`, `*-form.tsx`).
- `src/lib/`: Hạ tầng dùng chung (`auth.ts`, `action-result.ts`, `db-errors.ts`, `validation.ts`, `date.ts`, `money.ts`, `csv.ts`, `utils.ts`, `supabase/{client,server}.ts`).
- `src/types/database.ts`: Định nghĩa type `Database` (Tables, Views, Functions, Enums) khớp Supabase.
- `src/i18n/vi.ts`: Tập trung chuỗi giao diện & thông báo tiếng Việt.
- `src/proxy.ts`: Kiểm tra session cookie/JWT tại biên request (cơ chế thay `middleware.ts` trên Next.js 16).
- `supabase/migrations/` & `docs/`: Script SQL schema/RLS/Storage và `docs/ASSUMPTIONS.md`.

## 3. Quy ước code
- **TypeScript**: Bật `strict: true`, path alias `@/*` -> `./src/*`. Lấy kiểu bảng/enum/RPC từ `Database["public"]` (`@/types/database`), suy diễn kiểu input từ Zod (`z.infer` / `z.input`). Tầng action trả về `ActionResult<T>` (`ok()` / `fail(code, message)`).
- **Tailwind CSS v4**: Không dùng `tailwind.config.*`; định nghĩa token trong `:root` và `@theme inline` tại `src/app/globals.css`. Gộp class bằng `cn()` (`@/lib/utils`). Giữ các rule responsive table (`<= 1024px`) và in phiếu (`@media print` với `body[data-printing-modal="true"]`).
- **Component**:
  - `page.tsx` và `layout.tsx` mặc định là **Server Component** (Next.js 16: `params` và `searchParams` là `Promise`, bắt buộc `await`), gọi `features/*/queries.ts` rồi truyền dữ liệu hoặc `Promise` (`use()` + `Suspense`) xuống Client Component (`"use client"`, đặt tên `*-client.tsx` / `*-form.tsx`).
  - Client Component gọi Server Action qua `useTransition` + `router.refresh()`, dùng `useToast()` và `useConfirm()`. Form có validation phức tạp dùng `react-hook-form` + `zodResolver`.
- **API Route & Server Actions**:
  - Ưu tiên **Server Actions** (`"use server"`) cho mọi mutation; chỉ tạo Route Handler trong `src/app/api/` khi cần HTTP endpoint công khai/webhook (đặt `dynamic = "force-dynamic"` và `Cache-Control: no-store` nếu cần dữ liệu realtime).
  - Server Action cần auth phải bọc bằng `defineAction(schema, handler)` / `defineAuthedAction(handler)` hoặc kiểm tra `requireUser()` (`@/lib/auth`), chuẩn hóa lỗi Postgres bằng `mapDbError()` (`@/lib/db-errors`) và gọi `revalidatePath()`.

## 4. Lưu ý quan trọng khi chỉnh sửa / mở rộng
- **Next.js 16 & `AGENTS.md`**: Đọc hướng dẫn trong `node_modules/next/dist/docs/` trước khi dùng API mới; giữ nguyên `AGENTS.md` và không tạo `middleware.ts` song song với `src/proxy.ts`.
- **Dynamic vs Static ISR**: `src/lib/supabase/server.ts` gọi `await connection()` và `cookies()` nên mọi route dùng nó là dynamic. Trang công khai cần ISR (như `/customer`) phải dùng client anon không đọc cookie (xem `listPublicPortfolioPhotos` trong `src/features/portfolio/queries.ts`).
- **Bảo mật & Quyền riêng tư**: Khóa đăng ký công khai; URL ngoài bắt buộc qua `httpsUrlSchema` / `optionalHttpsUrlSchema`; bộ lọc `.or`/`.ilike` của PostgREST phải làm sạch bằng `sanitizePostgrestSearch()` (`@/lib/validation`). Thao tác xuất/ẩn danh dữ liệu khách phải ghi `privacy_audit_logs` (Nghị định 13/2023/NĐ-CP).
- **Múi giờ, Trùng lịch & Tiền tệ**: Chuẩn múi giờ `Asia/Ho_Chi_Minh` (`+07:00`). Ca chụp dùng `tstzrange` qua `buildTstzRangeHCM()` / `parseTstzRange()` (`@/lib/date`) và xử lý lỗi Postgres `23P01` khi trùng khung giờ. Tiền tệ lưu số nguyên **VND** (`formatVND` trong `@/lib/money`).
- **Biến môi trường & Đồng bộ Schema**: Cần `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY` (`.env.example`). Khi thay đổi bảng/RPC/enum trên Supabase, cập nhật đồng bộ `supabase/migrations/`, `src/types/database.ts`, `features/*/schema.ts` và danh sách `revalidatePath()`.
