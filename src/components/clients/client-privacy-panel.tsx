"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Download, UserX, Loader2 } from "lucide-react";
import {
  anonymizeClientDataAction,
  exportClientPersonalDataAction,
} from "@/features/clients/privacy-actions";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";

interface MinimalClient {
  id: string;
  name: string;
  phone: string | null;
}

export function ClientPrivacyPanel({ clients }: { clients: MinimalClient[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [selectedId, setSelectedId] = useState<string>("");
  const [isPending, startTransition] = useTransition();

  const handleExport = () => {
    if (!selectedId) return;
    startTransition(async () => {
      const res = await exportClientPersonalDataAction(selectedId);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }

      const blob = new Blob([JSON.stringify(res.data, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = downloadUrl;
      a.download = `ho-so-du-lieu-khach-${selectedId.slice(0, 8)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(downloadUrl);
      toast.success("Đã xuất bản sao dữ liệu cá nhân (JSON) theo Điều 14 Nghị định 13.");
    });
  };

  const handleAnonymize = async () => {
    if (!selectedId) return;
    const target = clients.find((c) => c.id === selectedId);
    const confirmed = await confirm({
      title: "Ẩn danh hóa dữ liệu cá nhân",
      description: `Xác nhận ẩn danh hóa vĩnh viễn thông tin cá nhân (Họ tên, SĐT, Link MXH) của "${target?.name}" theo yêu cầu xóa dữ liệu Nghị định 13/2023/NĐ-CP? Lịch sử doanh thu và mã lịch hẹn cũ vẫn được giữ nguyên để không sai lệch sổ sách.`,
      confirmText: "Xác nhận ẩn danh",
      variant: "destructive",
    });
    if (!confirmed) return;

    startTransition(async () => {
      const res = await anonymizeClientDataAction(selectedId);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      setSelectedId("");
      toast.success("Đã ẩn danh hóa dữ liệu định danh khách hàng thành công.");
      router.refresh();
    });
  };

  return (
    <div className="rounded-2xl border bg-card p-5 space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">
              Tuân thủ Nghị định 13/2023/NĐ-CP (Quyền chủ thể dữ liệu)
            </h2>
            <p className="text-xs text-muted-foreground max-w-2xl leading-relaxed">
              Xuất bản sao hồ sơ dữ liệu cá nhân hoặc ẩn danh hóa thông tin định danh khi khách hàng yêu cầu xóa dữ liệu.
            </p>
          </div>
        </div>

        <Link
          href="/privacy"
          target="_blank"
          className="text-xs font-medium text-primary hover:underline shrink-0"
        >
          Xem Chính sách bảo mật ↗
        </Link>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="h-10 flex-1 rounded-xl border bg-background px-3.5 text-sm focus:border-primary focus:outline-none"
        >
          <option value="">-- Chọn khách hàng cần trích xuất hoặc ẩn danh --</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.phone || "Chưa có SĐT"})
            </option>
          ))}
        </select>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!selectedId || isPending}
            onClick={handleExport}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border bg-background px-4 text-xs font-medium hover:bg-accent disabled:opacity-50 cursor-pointer"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            Xuất dữ liệu (JSON)
          </button>

          <button
            type="button"
            disabled={!selectedId || isPending}
            onClick={handleAnonymize}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-destructive/10 px-4 text-xs font-medium text-destructive hover:bg-destructive/20 disabled:opacity-50 cursor-pointer"
          >
            <UserX className="h-3.5 w-3.5" />
            Ẩn danh / Xóa PII
          </button>
        </div>
      </div>
    </div>
  );
}