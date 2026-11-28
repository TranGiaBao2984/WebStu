import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md space-y-4 rounded-2xl border bg-card p-6 shadow-sm">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
          404 • Không tìm thấy trang
        </p>
        <h1 className="text-xl font-bold tracking-tight">
          Đường dẫn không tồn tại hoặc đã thay đổi
        </h1>
        <p className="text-sm text-muted-foreground">
          Nội dung bạn đang truy cập có thể đã bị xóa hoặc đường dẫn không chính xác.
        </p>
        <div className="pt-2">
          <Link href="/dashboard" className={buttonVariants()}>
            Quay về Tổng quan
          </Link>
        </div>
      </div>
    </div>
  );
}