"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  CalendarRange,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  Download,
} from "lucide-react";
import {
  createExpenseAction,
  toggleExpensePaidAction,
  deleteExpenseAction,
} from "@/features/finance/actions";
import type { FinanceMonthReport, ExpenseWithBooking } from "@/features/finance/queries";
import type { BookingListItem } from "@/features/bookings/queries";
import { formatVND, formatVNDInput, parseVNDInput } from "@/lib/money";
import { formatDateVN, getDateKeyHCM } from "@/lib/date";
import { downloadCsv } from "@/lib/csv";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { vi } from "@/i18n/vi";

const SCOPE_LABELS: Record<"booking" | "general" | "capex", string> = vi.finance.scopes;

export function FinanceClient({
  selectedMonth,
  report,
  expenses,
  bookings,
}: {
  selectedMonth: string;
  report: FinanceMonthReport | null;
  expenses: ExpenseWithBooking[];
  bookings: BookingListItem[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();

  const [scope, setScope] = useState<"booking" | "general" | "capex">("general");
  const [bookingId, setBookingId] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState(0);
  const [isPaid, setIsPaid] = useState(true);
  const [paidDate, setPaidDate] = useState(getDateKeyHCM());

  const handleMonthChange = (nextMonth: string) => {
    if (!nextMonth) return;
    router.push(`/finance?month=${nextMonth}`);
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createExpenseAction({
        scope,
        booking_id: scope === "booking" ? bookingId : undefined,
        category,
        amount,
        is_paid: isPaid,
        paid_at: isPaid ? `${paidDate}T12:00:00+07:00` : undefined,
      });

      if (!res.ok) {
        toast.error(res.message);
      } else {
        setCategory("");
        setAmount(0);
        toast.success(vi.finance.client.createdExpenseToast);
        router.refresh();
      }
    });
  };

  const r = report ?? {
    delivered_sales: 0,
    signed_revenue: 0,
    held_deposit: 0,
    cash_in: 0,
    deposit_in: 0,
    balance_in: 0,
    refund_out: 0,
    cash_out: 0,
    cash_out_booking: 0,
    cash_out_general: 0,
    cogs_delivered: 0,
    gross_profit: 0,
    net_profit: 0,
    customer_debt: 0,
  };

  const netProfit = r.net_profit ?? 0;

  const handleExportCsv = () => {
    const c = vi.finance.client;
    const rows: (string | number | null | undefined)[][] = [
      [c.csvReportTitle, c.csvMonthLabel(selectedMonth)],
      [],
      [...c.csvSummaryHeaders],
      [c.csvSummaryLabels.deliveredSales, r.delivered_sales],
      [c.csvSummaryLabels.signedRevenue, r.signed_revenue],
      [c.csvSummaryLabels.cashIn, r.cash_in],
      [c.csvSummaryLabels.depositIn, r.deposit_in],
      [c.csvSummaryLabels.balanceIn, r.balance_in],
      [c.csvSummaryLabels.cashOut, r.cash_out],
      [c.csvSummaryLabels.refundOut, r.refund_out],
      [c.csvSummaryLabels.grossProfit, r.gross_profit ?? 0],
      [c.csvSummaryLabels.netProfit, netProfit],
      [c.csvSummaryLabels.customerDebt, r.customer_debt],
      [],
      [c.csvExpenseSectionTitle],
      [...c.csvExpenseHeaders],
      ...expenses.map((ex) => [
        SCOPE_LABELS[ex.scope],
        ex.category,
        ex.bookingShortCode ?? "",
        ex.bookingTitle ?? "",
        ex.amount,
        ex.is_paid ? c.paidStatus : c.unpaidStatus,
        ex.is_paid && ex.paid_at ? formatDateVN(ex.paid_at) : "",
      ]),
    ];

    downloadCsv(`bao-cao-tai-chinh-${selectedMonth}.csv`, rows);
    toast.success(c.exportedCsvToast(selectedMonth));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-[#0297DE]">
            <CalendarRange className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">{vi.finance.client.periodLabel}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {vi.finance.client.revenueRuleNote}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Input
            type="month"
            className="h-10 w-44 rounded-xl border-border bg-white text-sm"
            value={selectedMonth}
            onChange={(e) => handleMonthChange(e.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            onClick={handleExportCsv}
            className="h-10 rounded-xl border-border bg-white px-4 text-xs font-semibold text-foreground hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE] sm:text-sm"
          >
            <Download className="mr-1.5 h-4 w-4 text-[#0297DE]" />
            {vi.finance.client.exportCsvBtn}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl border-border bg-white">
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted-foreground">
                  {vi.finance.client.deliveredSalesLabel}
                </p>
                <p className="mt-2.5 truncate text-2xl font-extrabold leading-none tracking-tight tabular-nums text-foreground">
                  {formatVND(r.delivered_sales)}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {vi.finance.client.signedRevenuePrefix(formatVND(r.signed_revenue))}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-[#0297DE]">
                <TrendingUp className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-white">
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted-foreground">
                  {vi.finance.client.cashInLabel}
                </p>
                <p className="mt-2.5 truncate text-2xl font-extrabold leading-none tracking-tight tabular-nums text-emerald-700">
                  {formatVND(r.cash_in)}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {vi.finance.client.cashInSub(formatVND(r.deposit_in), formatVND(r.balance_in))}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <ArrowDownLeft className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-white">
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted-foreground">
                  {vi.finance.client.cashOutLabel}
                </p>
                <p className="mt-2.5 truncate text-2xl font-extrabold leading-none tracking-tight tabular-nums text-destructive">
                  {formatVND(r.cash_out)}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {vi.finance.client.refundOutPrefix(formatVND(r.refund_out))}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-destructive">
                <ArrowUpRight className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-[#0297DE]/45 bg-white">
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted-foreground">
                  {vi.finance.client.netProfitLabel}
                </p>
                <p
                  className={cn(
                    "mt-2.5 truncate text-2xl font-extrabold leading-none tracking-tight tabular-nums",
                    netProfit >= 0 ? "text-[#0297DE]" : "text-destructive"
                  )}
                >
                  {formatVND(netProfit)}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {vi.finance.client.customerDebtPrefix(formatVND(r.customer_debt))}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0297DE] text-white">
                <Wallet className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-2xl border-border bg-white">
        <CardHeader className="p-5 pb-3 sm:px-6 sm:pt-6">
          <CardTitle className="text-base font-bold text-foreground sm:text-lg">
            {vi.finance.client.breakdownTitle(selectedMonth)}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 p-5 pt-2 text-sm sm:grid-cols-2 sm:px-6 sm:pb-6">
          <div className="space-y-2.5 rounded-xl border border-border bg-muted/40 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              {vi.finance.client.cashflowInTitle}
            </p>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{vi.finance.client.depositInLabel}</span>
              <span className="font-semibold tabular-nums">{formatVND(r.deposit_in)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{vi.finance.client.balanceInLabel}</span>
              <span className="font-semibold tabular-nums">{formatVND(r.balance_in)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{vi.finance.client.heldDepositLabel}</span>
              <span className="font-semibold tabular-nums">{formatVND(r.held_deposit)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2.5 font-bold">
              <span>{vi.finance.client.totalDebtLabel}</span>
              <span className="tabular-nums text-[#0297DE]">{formatVND(r.customer_debt)}</span>
            </div>
          </div>

          <div className="space-y-2.5 rounded-xl border border-border bg-muted/40 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-destructive">
              {vi.finance.client.expensesProfitTitle}
            </p>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{vi.finance.client.directExpenseLabel}</span>
              <span className="font-semibold tabular-nums">{formatVND(r.cash_out_booking)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{vi.finance.client.generalExpenseLabel}</span>
              <span className="font-semibold tabular-nums">{formatVND(r.cash_out_general)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{vi.finance.client.grossProfitLabel}</span>
              <span className="font-semibold tabular-nums">{formatVND(r.gross_profit ?? 0)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2.5 font-bold">
              <span>{vi.finance.client.netProfitLabel}</span>
              <span className="tabular-nums text-[#0297DE]">{formatVND(netProfit)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-border bg-white">
        <CardHeader className="p-5 pb-3 sm:px-6 sm:pt-6">
          <CardTitle className="text-base font-bold text-foreground sm:text-lg">
            {vi.finance.client.ledgerTitle}
          </CardTitle>
          <CardDescription>{vi.finance.client.ledgerDesc}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 p-5 pt-2 sm:px-6 sm:pb-6">
          <form
            onSubmit={handleAddExpense}
            className="space-y-3.5 rounded-xl border border-border bg-muted/40 p-4"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">{vi.finance.client.scopeLabel}</Label>
                <select
                  className="flex h-10 w-full rounded-xl border border-input bg-white px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]"
                  value={scope}
                  onChange={(e) => setScope(e.target.value as "booking" | "general" | "capex")}
                >
                  <option value="general">{vi.finance.scopes.general}</option>
                  <option value="booking">{vi.finance.scopes.booking}</option>
                  <option value="capex">{vi.finance.scopes.capex}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">{vi.finance.client.categoryLabel}</Label>
                <Input
                  className="h-10 rounded-xl bg-white"
                  placeholder={vi.finance.client.categoryPlaceholder}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">{vi.finance.client.amountLabel}</Label>
                <Input
                  type="text"
                  inputMode="numeric"
                  className="h-10 rounded-xl bg-white tabular-nums"
                  placeholder="0"
                  value={formatVNDInput(amount)}
                  onChange={(e) => setAmount(parseVNDInput(e.target.value))}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                {scope === "booking" && (
                  <select
                    className="flex h-10 rounded-xl border border-input bg-white px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]"
                    value={bookingId}
                    onChange={(e) => setBookingId(e.target.value)}
                  >
                    <option value="">{vi.finance.client.bookingOptionPlaceholder}</option>
                    {bookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.shortCode} - {b.title}
                      </option>
                    ))}
                  </select>
                )}

                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                  <input
                    type="checkbox"
                    checked={isPaid}
                    onChange={(e) => setIsPaid(e.target.checked)}
                    className="h-4 w-4 rounded border-input accent-[#0297DE]"
                  />
                  {vi.finance.client.paidStatus}
                </label>

                {isPaid && (
                  <Input
                    type="date"
                    className="h-10 w-40 rounded-xl bg-white"
                    value={paidDate}
                    onChange={(e) => setPaidDate(e.target.value)}
                  />
                )}
              </div>

              <Button
                type="submit"
                disabled={isPending}
                className="h-10 rounded-xl bg-[#0297DE] px-4 text-xs font-semibold text-white shadow-2xs hover:bg-[#0297DE]/90 sm:text-sm"
              >
                <Plus className="mr-1.5 h-4 w-4" />
                {vi.finance.client.addExpenseBtn}
              </Button>
            </div>
          </form>

          {expenses.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/40 py-10 text-center text-sm text-muted-foreground">
              {vi.finance.client.emptyExpenses}
            </div>
          ) : (
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-white">
              {expenses.map((ex) => (
                <div
                  key={ex.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3.5 text-sm transition-colors hover:bg-accent/35"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="border-border bg-muted/40 text-xs">
                        {SCOPE_LABELS[ex.scope]}
                      </Badge>
                      <span className="font-semibold text-foreground">{ex.category}</span>
                      {ex.bookingShortCode && (
                        <span className="font-mono text-xs font-semibold text-[#0297DE]">
                          ({ex.bookingShortCode} - {ex.bookingTitle})
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {ex.is_paid
                        ? vi.finance.client.paidAtPrefix(formatDateVN(ex.paid_at))
                        : vi.finance.client.unpaidPayable}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-bold tabular-nums text-destructive">
                      -{formatVND(ex.amount)}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await toggleExpensePaidAction(ex.id, !ex.is_paid);
                          if (!res.ok) toast.error(res.message);
                          else router.refresh();
                        })
                      }
                      title={
                        ex.is_paid
                          ? vi.finance.client.markUnpaidTitle
                          : vi.finance.client.markPaidTitle
                      }
                    >
                      {ex.is_paid ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Clock className="h-4 w-4 text-amber-600" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await deleteExpenseAction(ex.id);
                          if (!res.ok) toast.error(res.message);
                          else {
                            toast.success(vi.finance.client.deletedExpenseToast);
                            router.refresh();
                          }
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
    </div>
  );
}
