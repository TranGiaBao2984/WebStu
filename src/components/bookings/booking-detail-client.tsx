"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Trash2,
  CalendarClock,
  Wallet,
  Package,
  FileText,
  MessageSquareText,
} from "lucide-react";
import { BOOKING_STATUSES, type BookingStatusValue } from "@/features/bookings/schema";
import {
  deleteBookingAction,
  updateBookingStatusAction,
  updateBookingInfoAction,
  addBookingItemAction,
  deleteBookingItemAction,
  addBookingSessionAction,
  deleteBookingSessionAction,
  addPaymentAction,
  deletePaymentAction,
} from "@/features/bookings/actions";
import {
  createBookingDocumentAction,
  syncBookingDocumentAction,
} from "@/features/documents/actions";
import type { BookingDetailData } from "@/features/bookings/queries";
import type { BookingDocumentRow } from "@/features/documents/queries";
import type { ServicePackageRow } from "@/features/settings/queries";
import { BookingStatusBadge } from "./status-badge";
import { BookingDocumentModal } from "./booking-document-modal";
import { formatVND, formatVNDInput, parseVNDInput } from "@/lib/money";
import { formatDateVN, formatTimeVN, formatDateTimeVN, getDateKeyHCM } from "@/lib/date";
import { vi } from "@/i18n/vi";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VnDateInput, VnTimeInput } from "@/components/ui/vn-date-time";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function BookingDetailClient({
  detail,
  packages,
  documents = [],
}: {
  detail: BookingDetailData;
  packages: ServicePackageRow[];
  documents?: BookingDocumentRow[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const { booking, shortCode, client, items, sessions, payments, financials } = detail;
  const [isPending, startTransition] = useTransition();
  const [isDocModalOpen, setIsDocModalOpen] = useState(false);

  const latestDoc = documents[0] ?? null;

  const [title, setTitle] = useState(booking.title);
  const [note, setNote] = useState(booking.note ?? "");

  const [itemKind, setItemKind] = useState<"package" | "custom" | "surcharge">("package");
  const [selectedPkgId, setSelectedPkgId] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemAmount, setItemAmount] = useState(0);

  const [sessDate, setSessDate] = useState(getDateKeyHCM());
  const [sessStart, setSessStart] = useState("14:00");
  const [sessEnd, setSessEnd] = useState("16:00");
  const [sessLocation, setSessLocation] = useState("");
  const [sessCrew, setSessCrew] = useState("");

  const [payKind, setPayKind] = useState<"deposit" | "balance" | "refund">("balance");
  const [payAmount, setPayAmount] = useState(Math.max(0, financials.remaining));
  const [payMethod, setPayMethod] = useState<string>(vi.bookings.validation.defaultDepositMethod);

  const handleCopyBookingMessage = async () => {
    const greeting = client?.name
      ? vi.bookings.detail.copyGreetingNamed(client.name)
      : vi.bookings.detail.copyGreetingGeneric;
    const sessionLines =
      sessions.length > 0
        ? sessions.map((s) =>
            vi.bookings.detail.copySessionLine(
              formatDateVN(s.startIso),
              formatTimeVN(s.startIso),
              formatTimeVN(s.endIso),
              s.location
            )
          )
        : [vi.bookings.detail.copySessionPending];

    const message = [
      vi.bookings.detail.copyHeaderLine(greeting, shortCode, booking.title),
      ...sessionLines,
      vi.bookings.detail.copyFinanceLine(
        formatVND(financials.total),
        formatVND(financials.paid),
        formatVND(financials.remaining)
      ),
      booking.note ? vi.bookings.detail.copyNoteLine(booking.note) : "",
      vi.bookings.detail.copyClosingLine,
    ]
      .filter(Boolean)
      .join("\n");

    await navigator.clipboard.writeText(message);
    toast.success(vi.bookings.detail.copiedMessageToast);
  };

  const handleOpenOrCreateDocument = () => {
    if (latestDoc) {
      setIsDocModalOpen(true);
      return;
    }

    startTransition(async () => {
      const res = await createBookingDocumentAction(booking.id);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        toast.success(vi.bookings.detail.exportedDocToast);
        router.refresh();
        setIsDocModalOpen(true);
      }
    });
  };

  const handleSyncDocument = () => {
    if (!latestDoc) return;
    startTransition(async () => {
      const res = await syncBookingDocumentAction(latestDoc.id, booking.id);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        toast.success(vi.documents.syncedToast(latestDoc.code));
        router.refresh();
      }
    });
  };

  const handleDeleteBooking = async () => {
    const confirmed = await confirm({
      title: vi.bookings.list.deleteConfirmTitle,
      description: vi.bookings.list.deleteConfirmDesc(shortCode, booking.title),
      confirmText: vi.bookings.list.deleteConfirmBtn,
      variant: "destructive",
    });
    if (!confirmed) return;

    startTransition(async () => {
      const res = await deleteBookingAction(booking.id);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        toast.success(vi.bookings.deleted);
        router.push("/bookings");
        router.refresh();
      }
    });
  };

  const handleStatusChange = (nextStatus: BookingStatusValue) => {
    startTransition(async () => {
      const res = await updateBookingStatusAction(booking.id, nextStatus);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        toast.success(vi.bookings.detail.updatedStatus);
        router.refresh();
      }
    });
  };

  const handleSaveInfo = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateBookingInfoAction(booking.id, { title, note });
      if (!res.ok) {
        toast.error(res.message);
      } else {
        toast.success(vi.bookings.detail.savedInfo);
        router.refresh();
      }
    });
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await addBookingItemAction(booking.id, {
        kind: itemKind,
        package_id: itemKind === "package" ? selectedPkgId : "",
        name: itemName,
        amount: Number(itemAmount),
      });
      if (!res.ok) {
        toast.error(res.message);
      } else {
        setItemName("");
        setItemAmount(0);
        setSelectedPkgId("");
        toast.success(vi.bookings.detail.addedItem);
        router.refresh();
      }
    });
  };

  const handleAddSession = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await addBookingSessionAction(booking.id, {
        session_date: sessDate,
        start_time: sessStart,
        end_time: sessEnd,
        location: sessLocation,
        crew_note: sessCrew,
      });
      if (!res.ok) {
        toast.error(res.message);
      } else {
        setSessLocation("");
        setSessCrew("");
        toast.success(vi.bookings.detail.addedSession);
        router.refresh();
      }
    });
  };

  const handleAddPayment = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await addPaymentAction(booking.id, {
        kind: payKind,
        amount: Number(payAmount),
        method: payMethod,
      });
      if (!res.ok) {
        toast.error(res.message);
      } else {
        setPayAmount(0);
        toast.success(vi.bookings.detail.addedPayment);
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/bookings" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            {vi.common.back}
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-primary">{shortCode}</span>
              <BookingStatusBadge status={booking.status} />
            </div>
            <h1 className="text-xl font-bold sm:text-2xl">{booking.title}</h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {client && (
            <div className="mr-1 text-sm text-muted-foreground">
              {vi.bookings.detail.clientPrefix}{" "}
              <span className="font-semibold text-foreground">{client.name}</span>
              {client.phone ? ` — ${client.phone}` : ""}
            </div>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyBookingMessage}
            title={vi.bookings.detail.copyMessageTitle}
          >
            <MessageSquareText className="mr-1.5 h-4 w-4" />
            {vi.bookings.detail.copyMessageBtn}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isPending}
            onClick={handleOpenOrCreateDocument}
          >
            <FileText className="mr-1.5 h-4 w-4" />
            {latestDoc ? vi.bookings.detail.docBtn : vi.bookings.detail.exportDocBtn}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isPending}
            onClick={handleDeleteBooking}
          >
            <Trash2 className="mr-1.5 h-4 w-4" />
            {vi.bookings.detail.deleteBookingBtn}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{vi.bookings.detail.statusSection}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {BOOKING_STATUSES.map((st) => (
              <Button
                key={st}
                type="button"
                size="sm"
                disabled={isPending}
                variant={booking.status === st ? "default" : "outline"}
                onClick={() => handleStatusChange(st)}
              >
                {vi.bookings.statuses[st]}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wallet className="h-4 w-4 text-primary" />
            <span>{vi.bookings.detail.paymentsSection}</span>
          </CardTitle>
          <CardDescription>{vi.bookings.detail.revenueNote}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-3 gap-3 rounded-xl bg-muted/60 p-4 text-center">
            <div>
              <span className="block text-xs text-muted-foreground">
                {vi.bookings.detail.totalLabel}
              </span>
              <span className="text-base font-bold tabular-nums sm:text-lg">
                {formatVND(financials.total)}
              </span>
            </div>
            <div>
              <span className="block text-xs tabular-nums text-muted-foreground">
                {vi.bookings.detail.paidLabel} ({financials.paidPercent}%)
              </span>
              <span className="text-base font-bold tabular-nums text-emerald-700 sm:text-lg">
                {formatVND(financials.paid)}
              </span>
            </div>
            <div>
              <span className="block text-xs text-muted-foreground">
                {vi.bookings.detail.remainingLabel}
              </span>
              <span className="text-base font-bold tabular-nums text-primary sm:text-lg">
                {formatVND(financials.remaining)}
              </span>
            </div>
          </div>

          <form
            onSubmit={handleAddPayment}
            className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[160px_1fr_160px_auto]"
          >
            <select
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20"
              value={payKind}
              onChange={(e) => setPayKind(e.target.value as "deposit" | "balance" | "refund")}
            >
              <option value="deposit">{vi.bookings.detail.paymentKinds.deposit}</option>
              <option value="balance">{vi.bookings.detail.paymentKinds.balance}</option>
              <option value="refund">{vi.bookings.detail.paymentKinds.refund}</option>
            </select>

            <Input
              type="text"
              inputMode="numeric"
              className="tabular-nums"
              placeholder={vi.bookings.detail.amountPlaceholder}
              value={formatVNDInput(payAmount)}
              onChange={(e) => setPayAmount(parseVNDInput(e.target.value))}
            />

            <select
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20"
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value)}
            >
              {vi.bookings.form.methods.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <Button type="submit" disabled={isPending}>
              <Plus className="mr-1 h-4 w-4" />
              {vi.bookings.detail.recordPaymentBtn}
            </Button>
          </form>

          {payments.length === 0 ? (
            <p className="text-sm text-muted-foreground">{vi.bookings.detail.noPayments}</p>
          ) : (
            <div className="divide-y rounded-lg bg-muted/40">
              {payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 p-3 text-sm">
                  <div>
                    <Badge variant={p.kind === "refund" ? "destructive" : "secondary"}>
                      {vi.bookings.detail.paymentKinds[p.kind]}
                    </Badge>
                    <span className="ml-2 font-semibold tabular-nums">
                      {p.kind === "refund" ? "-" : "+"}
                      {formatVND(p.amount)}
                    </span>
                    <span className="ml-2 text-xs tabular-nums text-muted-foreground">
                      ({p.method || "—"} • {formatDateTimeVN(p.paid_at)})
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={isPending}
                    aria-label={vi.common.delete}
                    title={vi.common.delete}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await deletePaymentAction(booking.id, p.id);
                        if (!res.ok) toast.error(res.message);
                        else router.refresh();
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="h-4 w-4 text-primary" />
            <span>{vi.bookings.detail.sessionsSection}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleAddSession} className="space-y-3 rounded-lg border bg-muted/40 p-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">{vi.bookings.form.sessionDate}</Label>
                <VnDateInput value={sessDate} onChange={setSessDate} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{vi.bookings.form.startTime}</Label>
                <VnTimeInput value={sessStart} onChange={setSessStart} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{vi.bookings.form.endTime}</Label>
                <VnTimeInput value={sessEnd} onChange={setSessEnd} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <Input
                placeholder={vi.bookings.form.locationPlaceholder}
                value={sessLocation}
                onChange={(e) => setSessLocation(e.target.value)}
              />
              <Input
                placeholder={vi.bookings.form.crewNotePlaceholder}
                value={sessCrew}
                onChange={(e) => setSessCrew(e.target.value)}
              />
              <Button type="submit" disabled={isPending}>
                <Plus className="mr-1 h-4 w-4" />
                {vi.bookings.detail.addSessionBtn}
              </Button>
            </div>
          </form>

          {sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">{vi.bookings.detail.noSessions}</p>
          ) : (
            <div className="divide-y rounded-lg bg-muted/40">
              {sessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-2 p-3 text-sm">
                  <div className="space-y-0.5">
                    <p className="font-semibold tabular-nums text-primary">
                      {formatDateVN(s.startIso)} • {formatTimeVN(s.startIso)} –{" "}
                      {formatTimeVN(s.endIso)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {s.location || vi.bookings.detail.noLocation}
                      {s.crew_note ? `${vi.bookings.detail.crewNotePrefix}${s.crew_note}` : ""}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={isPending}
                    aria-label={vi.common.delete}
                    title={vi.common.delete}
                    onClick={() =>
                      startTransition(async () => {
                        const res = await deleteBookingSessionAction(booking.id, s.id);
                        if (!res.ok) toast.error(res.message);
                        else router.refresh();
                      })
                    }
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Package className="h-4 w-4 text-primary" />
            <span>{vi.bookings.detail.itemsSection}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={handleAddItem}
            className="grid gap-3 rounded-lg border bg-muted/40 p-3 sm:grid-cols-[140px_1fr_150px_auto]"
          >
            <select
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20"
              value={itemKind}
              onChange={(e) => {
                const k = e.target.value as "package" | "custom" | "surcharge";
                setItemKind(k);
                setSelectedPkgId("");
                setItemName("");
                setItemAmount(0);
              }}
            >
              <option value="package">{vi.bookings.detail.itemKinds.package}</option>
              <option value="custom">{vi.bookings.detail.itemKinds.custom}</option>
              <option value="surcharge">{vi.bookings.detail.itemKinds.surcharge}</option>
            </select>

            {itemKind === "package" ? (
              <select
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20"
                value={selectedPkgId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedPkgId(id);
                  const found = packages.find((p) => p.id === id);
                  if (found) {
                    setItemName(found.name);
                    setItemAmount(Number(found.price));
                  }
                }}
              >
                <option value="">{vi.bookings.detail.selectPackagePlaceholder}</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatVND(p.price)})
                  </option>
                ))}
              </select>
            ) : (
              <Input
                placeholder={vi.bookings.detail.customItemPlaceholder}
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
              />
            )}

            <Input
              type="text"
              inputMode="numeric"
              className="tabular-nums"
              placeholder={vi.bookings.detail.amountPlaceholder}
              value={formatVNDInput(itemAmount)}
              onChange={(e) => setItemAmount(parseVNDInput(e.target.value))}
            />

            <Button type="submit" disabled={isPending}>
              <Plus className="mr-1 h-4 w-4" />
              {vi.bookings.detail.addItemBtn}
            </Button>
          </form>

          {items.length > 0 && (
            <div className="divide-y rounded-lg bg-muted/40">
              {items.map((it) => (
                <div key={it.id} className="flex items-center justify-between gap-2 p-3 text-sm">
                  <div>
                    <Badge variant="outline" className="mr-2">
                      {vi.bookings.detail.itemKinds[it.kind as "package" | "custom" | "surcharge"] ??
                        it.kind}
                    </Badge>
                    <span className="font-medium">{it.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums">{formatVND(it.amount)}</span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={isPending}
                      aria-label={vi.common.delete}
                      title={vi.common.delete}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await deleteBookingItemAction(booking.id, it.id);
                          if (!res.ok) toast.error(res.message);
                          else router.refresh();
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{vi.bookings.detail.infoSection}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveInfo} className="space-y-3">
            <div className="space-y-1">
              <Label>{vi.bookings.form.bookingTitle}</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>{vi.common.note}</Label>
              <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <Button type="submit" variant="secondary" disabled={isPending}>
              {vi.common.save}
            </Button>
          </form>
        </CardContent>
      </Card>

      {isDocModalOpen && latestDoc && (
        <BookingDocumentModal
          document={latestDoc}
          isPending={isPending}
          onSync={handleSyncDocument}
          onClose={() => setIsDocModalOpen(false)}
        />
      )}
    </div>
  );
}