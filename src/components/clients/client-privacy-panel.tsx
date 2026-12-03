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
import { Select } from "@/components/ui/select";
import { vi } from "@/i18n/vi";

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
      toast.success(vi.clients.privacy.exportedToast);
    });
  };

  const handleAnonymize = async () => {
    if (!selectedId) return;
    const target = clients.find((c) => c.id === selectedId);
    const confirmed = await confirm({
      title: vi.clients.privacy.anonymizeTitle,
      description: vi.clients.privacy.anonymizeDesc(target?.name ?? ""),
      confirmText: vi.clients.privacy.anonymizeConfirmBtn,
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
      toast.success(vi.clients.privacy.anonymizedToast);
      router.refresh();
    });
  };

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-white p-5 shadow-2xs sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-[#0297DE]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-foreground">
              {vi.clients.privacy.panelTitle}
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
              {vi.clients.privacy.panelDesc}
            </p>
          </div>
        </div>

        <Link
          href="/privacy"
          target="_blank"
          className="shrink-0 text-xs font-semibold text-[#0297DE] hover:underline"
        >
          {vi.clients.privacy.viewPolicyLink}
        </Link>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select
          aria-label={vi.clients.privacy.selectClientPlaceholder}
          wrapperClassName="flex-1"
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
        >
          <option value="">{vi.clients.privacy.selectClientPlaceholder}</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.phone || vi.clients.noPhone})
            </option>
          ))}
        </Select>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!selectedId || isPending}
            onClick={handleExport}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-white px-4 text-xs font-semibold text-foreground hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE] disabled:opacity-50"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5 text-[#0297DE]" />
            )}
            {vi.clients.privacy.exportJsonBtn}
          </button>

          <button
            type="button"
            disabled={!selectedId || isPending}
            onClick={handleAnonymize}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-destructive/10 px-4 text-xs font-semibold text-destructive hover:bg-destructive/20 disabled:opacity-50"
          >
            <UserX className="h-3.5 w-3.5" />
            {vi.clients.privacy.anonymizeBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
