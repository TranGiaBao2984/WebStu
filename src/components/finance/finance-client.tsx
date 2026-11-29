"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  AlertCircle,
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
      [c.csvSummaryLabels.netProfit, r.net_profit ?? 0],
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
        <div>
          <p className="text-sm font-semibold">{vi.finance.client.periodLabel}</p>
          <p className="text-xs text-muted-foreground">
            {vi.finance.client.revenueRuleNote}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="month"
            className="w-44"
            value={selectedMonth}
            onChange={(e) => handleMonthChange(e.target.value)}
          />
          <Button type="button" variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="mr-1.5 h-4 w-4" />
            {vi.finance.client.exportCsvBtn}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{vi.finance.client.deliveredSalesLabel}</span>
              <TrendingUp className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 text-xl font-bold">{formatVND(r.delivered_sales)}</p>
            <p className="mt-1 text-xs text-muted-foreground max-w-2xl leading-relaxed">
              {vi.finance.client.signedRevenuePrefix(formatVND(r.signed_revenue))}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{vi.finance.client.cashInLabel}</span>
              <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-xl font-bold text-emerald-700">{formatVND(r.cash_in)}</p>
            <p className="mt-1 text-xs text-muted-foreground max-w-2xl leading-relaxed">
              {vi.finance.client.cashInSub(formatVND(r.deposit_in), formatVND(r.balance_in))}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{vi.finance.client.cashOutLabel}</span>
              <ArrowUpRight className="h-4 w-4 text-destructive" />
            </div>
            <p className="mt-2 text-xl font-bold text-destructive">{formatVND(r.cash_out)}</p>
            <p className="mt-1 text-xs text-muted-foreground max-w-2xl leading-relaxed">
              {vi.finance.client.refundOutPrefix(formatVND(r.refund_out))}
            </p>
          </CardContent>
        </Card>

        <Card className="border-primary/30">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{vi.finance.client.netProfitLabel}</span>
              <AlertCircle className="h-4 w-4 text-primary" />
            </div>
            <p className="mt-2 text-xl font-bold text-amber-700">
              {formatVND(r.net_profit ?? 0)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground max-w-2xl leading-relaxed">
              {vi.finance.client.customerDebtPrefix(formatVND(r.customer_debt))}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {vi.finance.client.breakdownTitle(selectedMonth)}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="space-y-2 rounded-lg p-3.5 bg-muted/40">
            <p className="font-semibold text-emerald-700">{vi.finance.client.cashflowInTitle}</p>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{vi.finance.client.depositInLabel}</span>
              <span className="font-medium">{formatVND(r.deposit_in)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{vi.finance.client.balanceInLabel}</span>
              <span className="font-medium">{formatVND(r.balance_in)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{vi.finance.client.heldDepositLabel}</span>
              <span className="font-medium">{formatVND(r.held_deposit)}</span>
            </div>
            <div className="flex justify-between border-t pt-2 font-semibold">
              <span>{vi.finance.client.totalDebtLabel}</span>
              <span className="text-primary">{formatVND(r.customer_debt)}</span>
            </div>
          </div>

          <div className="space-y-2 rounded-lg p-3.5 bg-muted/40">
            <p className="font-semibold text-destructive">{vi.finance.client.expensesProfitTitle}</p>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{vi.finance.client.directExpenseLabel}</span>
              <span className="font-medium">{formatVND(r.cash_out_booking)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{vi.finance.client.generalExpenseLabel}</span>
              <span className="font-medium">{formatVND(r.cash_out_general)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{vi.finance.client.grossProfitLabel}</span>
              <span className="font-medium">{formatVND(r.gross_profit ?? 0)}</span>
            </div>
            <div className="flex justify-between border-t pt-2 font-semibold">
              <span>{vi.finance.client.netProfitLabel}</span>
              <span className="text-primary">{formatVND(r.net_profit ?? 0)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{vi.finance.client.ledgerTitle}</CardTitle>
          <CardDescription>
            {vi.finance.client.ledgerDesc}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form onSubmit={handleAddExpense} className="space-y-3 rounded-lg border bg-muted/40 p-3.5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">{vi.finance.client.scopeLabel}</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                  value={scope}
                  onChange={(e) => setScope(e.target.value as "booking" | "general" | "capex")}
                >
                  <option value="general">{vi.finance.scopes.general}</option>
                  <option value="booking">{vi.finance.scopes.booking}</option>
                  <option value="capex">{vi.finance.scopes.capex}</option>
                </select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">{vi.finance.client.categoryLabel}</Label>
                <Input
                  placeholder={vi.finance.client.categoryPlaceholder}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">{vi.finance.client.amountLabel}</Label>
                <Input
                  type="text"
                  inputMode="numeric"
                  className="tabular-nums"
                  placeholder="0"
                  value={formatVNDInput(amount)}
                  onChange={(e) => setAmount(parseVNDInput(e.target.value))}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                {scope === "booking" && (
                  <select
                    className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm"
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

                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={isPaid}
                    onChange={(e) => setIsPaid(e.target.checked)}
                    className="h-4 w-4 rounded border-input"
                  />
                  {vi.finance.client.paidStatus}
                </label>

                {isPaid && (
                  <Input
                    type="date"
                    className="h-9 w-40"
                    value={paidDate}
                    onChange={(e) => setPaidDate(e.target.value)}
                  />
                )}
              </div>

              <Button type="submit" disabled={isPending}>
                <Plus className="mr-1.5 h-4 w-4" />
                {vi.finance.client.addExpenseBtn}
              </Button>
            </div>
          </form>

          {expenses.length === 0 ? (
            <p className="text-sm text-muted-foreground">{vi.finance.client.emptyExpenses}</p>
          ) : (
            <div className="divide-y rounded-lg bg-muted/40">
              {expenses.map((ex) => (
                <div
                  key={ex.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{SCOPE_LABELS[ex.scope]}</Badge>
                      <span className="font-semibold">{ex.category}</span>
                      {ex.bookingShortCode && (
                        <span className="font-mono text-xs text-primary">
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
                    <span className="font-bold text-destructive">-{formatVND(ex.amount)}</span>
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
                      title={ex.is_paid ? vi.finance.client.markUnpaidTitle : vi.finance.client.markPaidTitle}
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