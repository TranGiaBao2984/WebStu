"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Plus, RefreshCw, Trash2, Eye } from "lucide-react";
import {
  createBookingDocumentAction,
  syncBookingDocumentAction,
  deleteBookingDocumentAction,
} from "@/features/documents/actions";
import type { BookingDocumentRow, DocumentSnapshot } from "@/features/documents/queries";
import type { BookingListItem } from "@/features/bookings/queries";
import { BookingDocumentModal } from "./booking-document-modal";
import { formatVND } from "@/lib/money";
import { formatDateTimeVN } from "@/lib/date";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function DocumentsClient({
  documents,
  bookings,
}: {
  documents: BookingDocumentRow[];
  bookings: BookingListItem[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [selectedBookingId, setSelectedBookingId] = useState(bookings[0]?.id ?? "");
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const activePreviewDoc = useMemo(
    () => (previewDocId ? (documents.find((d) => d.id === previewDocId) ?? null) : null),
    [documents, previewDocId]
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createBookingDocumentAction(selectedBookingId);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        toast.success("Đã xuất Phiếu xác nhận (Snapshot) mới.");
        router.refresh();
      }
    });
  };

  const handleSync = (doc: BookingDocumentRow) => {
    startTransition(async () => {
      const res = await syncBookingDocumentAction(doc.id, doc.booking_id);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        toast.success(`Đã đồng bộ lại dữ liệu mới nhất cho phiếu ${doc.code}.`);
        router.refresh();
      }
    });
  };

  const handleDelete = async (doc: BookingDocumentRow) => {
    const confirmed = await confirm({
      title: "Xóa phiếu xác nhận",
      description: `Bạn có chắc muốn xóa phiếu xác nhận "${doc.code}" không?`,
      confirmText: "Xóa phiếu",
      variant: "destructive",
    });
    if (!confirmed) return;

    startTransition(async () => {
      const res = await deleteBookingDocumentAction(doc.id);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        if (previewDocId === doc.id) setPreviewDocId(null);
        toast.success("Đã xóa phiếu xác nhận.");
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Xuất Phiếu xác nhận dịch vụ (Snapshot)</CardTitle>
          <CardDescription>
            Dữ liệu tên Studio, gói chụp, ca chụp và công nợ tại thời điểm xuất sẽ được đóng băng cố định để gửi cho khách.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row">
            <select
              className="flex h-9 flex-1 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs"
              value={selectedBookingId}
              onChange={(e) => setSelectedBookingId(e.target.value)}
            >
              <option value="">-- Chọn lịch hẹn cần xuất phiếu --</option>
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.shortCode} • {b.title} — {b.clientName} ({formatVND(b.total_price)})
                </option>
              ))}
            </select>
            <Button type="submit" disabled={isPending || !selectedBookingId}>
              <Plus className="mr-1.5 h-4 w-4" />
              Xuất phiếu xác nhận
            </Button>
          </form>
        </CardContent>
      </Card>

      {documents.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            Chưa có phiếu xác nhận nào. Hãy chọn một lịch hẹn phía trên để xuất phiếu đầu tiên.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {documents.map((doc) => {
            const snap = doc.snapshot as unknown as DocumentSnapshot;
            return (
              <Card key={doc.id} className="transition-shadow hover:shadow-sm">
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <FileText className="h-4 w-4 text-primary" />
                      <span className="font-mono text-sm font-bold text-primary">{doc.code}</span>
                      <Badge variant="outline">{snap?.booking?.shortCode}</Badge>
                      <span className="font-semibold">{snap?.booking?.title}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Khách hàng: <span className="font-medium text-foreground">{snap?.client?.name}</span>
                      {snap?.client?.phone ? ` (${snap.client.phone})` : ""} • Đồng bộ lần cuối:{" "}
                      {formatDateTimeVN(doc.synced_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-2 text-sm font-bold">
                      {formatVND(snap?.financials?.total ?? 0)}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setPreviewDocId(doc.id)}
                    >
                      <Eye className="mr-1 h-3.5 w-3.5" />
                      Xem & In
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => handleSync(doc)}
                      title="Cập nhật lại số liệu mới nhất từ lịch hẹn"
                    >
                      <RefreshCw className="mr-1 h-3.5 w-3.5" />
                      Đồng bộ
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => handleDelete(doc)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {activePreviewDoc && (
        <BookingDocumentModal
          document={activePreviewDoc}
          isPending={isPending}
          onSync={() => handleSync(activePreviewDoc)}
          onClose={() => setPreviewDocId(null)}
        />
      )}
    </div>
  );
}