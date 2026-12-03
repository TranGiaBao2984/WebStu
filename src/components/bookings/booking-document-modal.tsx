"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Printer, RefreshCw, X } from "lucide-react";
import type {
  BookingDocumentRow,
  DocumentSnapshot,
} from "@/features/documents/queries";
import { formatVND } from "@/lib/money";
import { formatDateVN, formatTimeVN } from "@/lib/date";
import { Button } from "@/components/ui/button";
import { vi } from "@/i18n/vi";

export function BookingDocumentModal({
  document,
  isPending,
  onSync,
  onClose,
}: {
  document: BookingDocumentRow;
  isPending: boolean;
  onSync: () => void;
  onClose: () => void;
}) {
  const activeSnap = document.snapshot as unknown as DocumentSnapshot;

  useEffect(() => {
    const body = globalThis.document?.body;
    if (!body) return;

    const prevOverflow = body.style.overflow;
    body.setAttribute("data-printing-modal", "true");
    body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      body.removeAttribute("data-printing-modal");
      body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  if (!activeSnap || typeof globalThis.document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-doc-modal-title"
      onClick={onClose}
      className="print-modal-root fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs print:static print:bg-transparent print:p-0"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl print:max-h-none print:w-full print:max-w-none print:overflow-visible print:rounded-none print:border-none print:p-0 print:shadow-none"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 print:hidden">
          <span
            id="booking-doc-modal-title"
            className="text-sm font-semibold text-muted-foreground"
          >
            {vi.documents.modal.headerTitle(activeSnap.client?.name ?? "")}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="rounded-xl"
              disabled={isPending}
              onClick={onSync}
              title={vi.documents.syncTitle}
            >
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${isPending ? "animate-spin" : ""}`}
              />
              {vi.documents.modal.syncLatestBtn}
            </Button>
            <Button
              type="button"
              size="sm"
              className="rounded-xl"
              onClick={() => window.print()}
            >
              <Printer className="mr-1.5 h-4 w-4" />
              {vi.documents.modal.printBtn}
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="rounded-xl"
              onClick={onClose}
              aria-label={vi.documents.modal.closeAria}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="space-y-5 text-sm">
          <div className="flex items-start justify-between border-b border-border pb-4">
            <div>
              <h2 className="text-xl font-bold uppercase tracking-tight text-foreground">
                {activeSnap.studio.name}
              </h2>
              {activeSnap.studio.phone && (
                <p className="text-xs text-muted-foreground tabular-nums">
                  Hotline: {activeSnap.studio.phone}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-base font-bold text-primary">
                {vi.documents.modal.docHeading}
              </p>
              <p className="font-mono text-xs text-muted-foreground">
                {vi.documents.modal.docCodePrefix} {document.code}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {vi.documents.modal.docDatePrefix}{" "}
                {formatDateVN(document.synced_at)}
              </p>
            </div>
          </div>

          <div className="grid gap-3 rounded-xl border border-border/60 bg-muted/40 p-3.5 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">
                {vi.documents.modal.clientHeading}
              </p>
              <p className="font-semibold text-foreground">
                {activeSnap.client.name}
              </p>
              <p className="text-xs tabular-nums">
                {activeSnap.client.phone || vi.documents.modal.noPhone}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">
                {vi.documents.modal.bookingHeading}
              </p>
              <p className="font-semibold text-foreground">
                {activeSnap.booking.shortCode} — {activeSnap.booking.title}
              </p>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {vi.documents.modal.section1Title}
            </h3>
            {activeSnap.sessions.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {vi.documents.modal.noSessions}
              </p>
            ) : (
              <div className="space-y-1.5">
                {activeSnap.sessions.map((s, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-border px-3 py-2 text-xs tabular-nums"
                  >
                    <span className="font-semibold text-foreground">
                      {formatDateVN(s.startIso)} ({formatTimeVN(s.startIso)} –{" "}
                      {formatTimeVN(s.endIso)})
                    </span>
                    {s.location
                      ? `${vi.documents.modal.locationPrefix} ${s.location}`
                      : ""}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {vi.documents.modal.section2Title}
            </h3>
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
              {activeSnap.items.length === 0 ? (
                <div className="px-3 py-2 text-xs text-muted-foreground">
                  {vi.documents.modal.noItems}
                </div>
              ) : (
                activeSnap.items.map((it, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3 py-2"
                  >
                    <span>{it.name}</span>
                    <span className="font-semibold tabular-nums">
                      {formatVND(it.amount)}
                    </span>
                  </div>
                ))
              )}
              <div className="flex items-center justify-between bg-muted/40 px-3 py-2 font-bold">
                <span>{vi.documents.modal.totalLabel}</span>
                <span className="tabular-nums">
                  {formatVND(activeSnap.financials.total)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2 text-emerald-700">
                <span>{vi.documents.modal.paidLabel}</span>
                <span className="font-semibold tabular-nums">
                  {formatVND(activeSnap.financials.paid)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2 font-bold text-primary">
                <span>{vi.documents.modal.remainingLabel}</span>
                <span className="tabular-nums">
                  {formatVND(activeSnap.financials.remaining)}
                </span>
              </div>
            </div>
          </div>

          {activeSnap.booking.note && (
            <div>
              <h3 className="mb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {vi.documents.modal.section3Title}
              </h3>
              <p className="rounded-xl border border-border bg-muted/30 p-2.5 text-xs">
                {activeSnap.booking.note}
              </p>
            </div>
          )}

          {activeSnap.studio.doc_footer && (
            <div className="border-t border-border pt-3 text-center text-xs italic text-muted-foreground">
              {activeSnap.studio.doc_footer}
            </div>
          )}
        </div>
      </div>
    </div>,
    globalThis.document.body
  );
}