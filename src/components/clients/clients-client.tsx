"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ExternalLink,
  Repeat,
  Download,
  CalendarPlus,
  UserX,
  UsersRound,
  UserPlus,
  Wallet,
} from "lucide-react";
import { clientSchema, type ClientInput } from "@/features/clients/schema";
import {
  createClientAction,
  updateClientAction,
  anonymizeClientAction,
  deleteClientAction,
} from "@/features/clients/actions";
import type { ClientWithStats } from "@/features/clients/queries";
import { formatVND } from "@/lib/money";
import { formatDateVN, getDateKeyHCM } from "@/lib/date";
import { downloadCsv } from "@/lib/csv";
import { vi } from "@/i18n/vi";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type ClientTierKey = "all" | "vip" | "returning" | "new";

function getClientTier(c: ClientWithStats): Exclude<ClientTierKey, "all"> {
  if (c.sessionsCount >= 3 || c.totalSpent >= 10_000_000) return "vip";
  if (c.sessionsCount >= 2) return "returning";
  return "new";
}

export function ClientsClient({
  initialClients,
  initialSearch,
}: {
  initialClients: ClientWithStats[];
  initialSearch: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [activeTier, setActiveTier] = useState<ClientTierKey>("all");
  const [showForm, setShowForm] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientWithStats | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentMonthKey = useMemo(() => getDateKeyHCM().slice(0, 7), []);
  const currentMonthNumber = Number(currentMonthKey.slice(5, 7));

  const kpiStats = useMemo(() => {
    let newThisMonth = 0;
    let returningCount = 0;
    let totalRevenue = 0;
    let vipCount = 0;
    let loyalOnlyCount = 0;
    let newTierCount = 0;

    for (const c of initialClients) {
      if (c.created_at && c.created_at.startsWith(currentMonthKey)) {
        newThisMonth += 1;
      }
      if (c.isReturning) {
        returningCount += 1;
      }
      totalRevenue += Number(c.totalSpent ?? 0);

      const tier = getClientTier(c);
      if (tier === "vip") vipCount += 1;
      else if (tier === "returning") loyalOnlyCount += 1;
      else newTierCount += 1;
    }

    return {
      total: initialClients.length,
      newThisMonth,
      returningCount,
      totalRevenue,
      vipCount,
      loyalOnlyCount,
      newTierCount,
    };
  }, [currentMonthKey, initialClients]);

  const filteredClients = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return initialClients.filter((c) => {
      if (activeTier !== "all" && getClientTier(c) !== activeTier) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.phone ?? "").toLowerCase().includes(q) ||
        (c.source ?? "").toLowerCase().includes(q)
      );
    });
  }, [activeTier, initialClients, searchInput]);

  const form = useForm<ClientInput>({
    resolver: zodResolver(clientSchema),
    defaultValues: { name: "", phone: "", link: "", source: "" },
  });

  const openCreate = () => {
    setEditingClient(null);
    form.reset({ name: "", phone: "", link: "", source: "" });
    setShowForm(true);
  };

  const openEdit = (c: ClientWithStats) => {
    setEditingClient(c);
    form.reset({
      name: c.name,
      phone: c.phone ?? "",
      link: c.link ?? "",
      source: c.source ?? "",
    });
    setShowForm(true);
  };

  const onSubmit = async (values: ClientInput) => {
    const res = editingClient
      ? await updateClientAction(editingClient.id, values)
      : await createClientAction(values);

    if (!res.ok) {
      toast.error(res.message);
      return;
    }

    toast.success(editingClient ? vi.clients.updated : vi.clients.created);
    setShowForm(false);
    setEditingClient(null);
    form.reset({ name: "", phone: "", link: "", source: "" });
    router.refresh();
  };

  const handleAnonymize = async (client: ClientWithStats) => {
    const confirmed = await confirm({
      title: vi.clients.list.anonymizeTitle,
      description: vi.clients.list.anonymizeDesc(client.name),
      confirmText: vi.clients.privacy.anonymizeConfirmBtn,
      variant: "destructive",
    });
    if (!confirmed) return;

    startTransition(async () => {
      const res = await anonymizeClientAction(client.id);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        toast.success(vi.clients.list.anonymizedToast);
        router.refresh();
      }
    });
  };

  const handleDelete = async (client: ClientWithStats) => {
    const confirmed = await confirm({
      title: vi.clients.list.deleteTitle,
      description: vi.clients.list.deleteDesc(client.name),
      confirmText: vi.clients.list.deleteConfirmBtn,
      variant: "destructive",
    });
    if (!confirmed) return;

    startTransition(async () => {
      const res = await deleteClientAction(client.id);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        toast.success(vi.clients.deleted);
        router.refresh();
      }
    });
  };

  const handleExportClientsCsv = () => {
    if (filteredClients.length === 0) {
      toast.error(vi.clients.list.exportEmptyToast);
      return;
    }

    const rows: (string | number | null | undefined)[][] = [
      [...vi.clients.list.csvHeaders],
      ...filteredClients.map((c) => {
        const tier = getClientTier(c);
        const tierLabel =
          tier === "vip"
            ? vi.clients.tabs.vip
            : tier === "returning"
            ? vi.clients.tabs.returning
            : vi.clients.tabs.newClient;
        return [
          c.name,
          c.phone ?? "",
          c.source ?? "",
          c.link ?? "",
          c.sessionsCount,
          c.totalSpent,
          tierLabel,
        ];
      }),
    ];

    downloadCsv(`data-khach-hang-${getDateKeyHCM()}.csv`, rows);
    toast.success(vi.clients.list.exportSuccessToast(filteredClients.length));
  };

  const tierTabs: { key: ClientTierKey; label: string; count: number }[] = [
    { key: "all", label: vi.clients.tabs.all, count: kpiStats.total },
    { key: "vip", label: vi.clients.tabs.vip, count: kpiStats.vipCount },
    { key: "returning", label: vi.clients.tabs.returning, count: kpiStats.loyalOnlyCount },
    { key: "new", label: vi.clients.tabs.newClient, count: kpiStats.newTierCount },
  ];

  return (
    <div className="space-y-6">
      {/* Header trang & Nút hành động chính */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {vi.clients.title}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {vi.clients.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={handleExportClientsCsv}
            className="h-10 rounded-xl border-border bg-white px-4 text-xs font-semibold text-foreground hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE] sm:text-sm"
          >
            <Download className="mr-1.5 h-4 w-4 text-[#0297DE]" />
            {vi.clients.list.exportCsvBtn}
          </Button>
          <Button
            onClick={openCreate}
            className="h-10 rounded-xl bg-[#0297DE] px-4 text-xs font-semibold text-white shadow-2xs hover:bg-[#0297DE]/90 sm:text-sm"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            {vi.clients.addTitle}
          </Button>
        </div>
      </div>

      {/* Hàng 4 thẻ KPI khách hàng */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl border-border bg-white">
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-muted-foreground">
                  {vi.clients.kpi.totalTitle}
                </p>
                <p className="mt-2.5 text-3xl font-extrabold leading-none tracking-tight tabular-nums text-foreground">
                  {kpiStats.total}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {vi.clients.kpi.totalSub}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-[#0297DE]">
                <UsersRound className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-white">
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-muted-foreground">
                  {vi.clients.kpi.newMonthTitle}
                </p>
                <p className="mt-2.5 text-3xl font-extrabold leading-none tracking-tight tabular-nums text-foreground">
                  {kpiStats.newThisMonth}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {vi.clients.kpi.newMonthSub(currentMonthNumber)}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-[#0297DE]">
                <UserPlus className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-white">
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-muted-foreground">
                  {vi.clients.kpi.returningTitle}
                </p>
                <p className="mt-2.5 text-3xl font-extrabold leading-none tracking-tight tabular-nums text-foreground">
                  {kpiStats.returningCount}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {vi.clients.kpi.returningSub}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-[#0297DE]">
                <Repeat className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border bg-white">
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted-foreground">
                  {vi.clients.kpi.revenueTitle}
                </p>
                <p className="mt-2.5 truncate text-2xl font-extrabold leading-none tracking-tight tabular-nums text-foreground sm:text-3xl">
                  {formatVND(kpiStats.totalRevenue)}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {vi.clients.kpi.revenueSub}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-[#0297DE]">
                <Wallet className="h-5 w-5" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Form Thêm / Sửa khách hàng */}
      {showForm && (
        <Card className="rounded-2xl border-[#0297DE]/40 bg-white">
          <CardHeader>
            <CardTitle className="text-lg">
              {editingClient ? vi.clients.editTitle : vi.clients.addTitle}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="client_name">{vi.clients.name} *</Label>
                  <Input
                    id="client_name"
                    placeholder={vi.clients.namePlaceholder}
                    {...form.register("name")}
                  />
                  {form.formState.errors.name && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="client_phone">{vi.clients.phone}</Label>
                  <Input
                    id="client_phone"
                    placeholder={vi.clients.phonePlaceholder}
                    {...form.register("phone")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="client_source">{vi.clients.source}</Label>
                  <select
                    id="client_source"
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#0297DE]"
                    {...form.register("source")}
                  >
                    <option value="">{vi.clients.sourcePlaceholder}</option>
                    {vi.clients.sources.map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="client_link">{vi.clients.link}</Label>
                  <Input
                    id="client_link"
                    placeholder={vi.clients.linkPlaceholder}
                    {...form.register("link")}
                  />
                  {form.formState.errors.link && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.link.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={form.formState.isSubmitting}
                  className="bg-[#0297DE] text-white hover:bg-[#0297DE]/90"
                >
                  {form.formState.isSubmitting ? vi.common.saving : vi.common.save}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowForm(false);
                    setEditingClient(null);
                  }}
                >
                  {vi.common.cancel}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Hàng Pill lọc phân loại & Thanh tìm kiếm */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-border bg-white p-1.5 shadow-2xs">
          {tierTabs.map((tab) => {
            const active = activeTier === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTier(tab.key)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  active
                    ? "bg-[#0297DE] text-white shadow-2xs"
                    : "text-muted-foreground hover:bg-accent hover:text-[#0297DE]"
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums",
                    active
                      ? "bg-white text-[#0297DE]"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-10 rounded-xl border-border bg-white pl-9 text-sm shadow-2xs"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={vi.clients.searchPlaceholder}
          />
        </div>
      </div>

      {/* Bảng Data Khách Hàng */}
      <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3.5">{vi.clients.table.colClient}</th>
                <th className="px-4 py-3.5">{vi.clients.table.colContact}</th>
                <th className="px-4 py-3.5">{vi.clients.table.colLink}</th>
                <th className="px-4 py-3.5">{vi.clients.table.colSource}</th>
                <th className="px-4 py-3.5">{vi.clients.table.colSessions}</th>
                <th className="px-4 py-3.5">{vi.clients.table.colSpent}</th>
                <th className="px-4 py-3.5">{vi.clients.table.colLastVisit}</th>
                <th className="px-4 py-3.5">{vi.clients.table.colTier}</th>
                <th className="px-4 py-3.5 text-right">{vi.clients.table.colActions}</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {filteredClients.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-14 text-center text-sm text-muted-foreground"
                  >
                    {initialClients.length === 0
                      ? vi.clients.empty
                      : vi.clients.table.emptyFiltered}
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => {
                  const isAnonymized = client.name.startsWith(
                    vi.clients.anonymizedPrefix.trim()
                  );
                  const tier = getClientTier(client);

                  return (
                    <tr
                      key={client.id}
                      className="transition-colors hover:bg-accent/35"
                    >
                      <td className="px-4 py-3.5 font-semibold text-foreground">
                        {client.name}
                      </td>

                      <td className="px-4 py-3.5 tabular-nums text-muted-foreground">
                        {client.phone || vi.clients.noPhone}
                      </td>

                      <td className="px-4 py-3.5">
                        {client.link ? (
                          <a
                            href={client.link}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0297DE] hover:underline"
                          >
                            <span>{vi.clients.table.openLinkLabel}</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        {client.source ? (
                          <Badge
                            variant="outline"
                            className="border-border bg-muted/40 text-xs font-medium text-foreground"
                          >
                            {client.source}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 font-semibold tabular-nums text-foreground">
                        {vi.clients.list.sessionsUnit(client.sessionsCount)}
                      </td>

                      <td className="px-4 py-3.5 font-bold tabular-nums text-[#0297DE]">
                        {formatVND(client.totalSpent)}
                      </td>

                      <td className="px-4 py-3.5 text-xs tabular-nums text-muted-foreground">
                        {client.lastSessionDate
                          ? formatDateVN(client.lastSessionDate)
                          : vi.clients.table.noSessionYet}
                      </td>

                      <td className="px-4 py-3.5">
                        {tier === "vip" ? (
                          <Badge className="bg-[#0297DE] text-white">
                            {vi.clients.tabs.vip}
                          </Badge>
                        ) : tier === "returning" ? (
                          <Badge
                            variant="outline"
                            className="border-[#0297DE]/40 bg-accent text-[#0297DE]"
                          >
                            {vi.clients.tabs.returning}
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="border-border bg-white text-muted-foreground"
                          >
                            {vi.clients.tabs.newClient}
                          </Badge>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          {!isAnonymized && (
                            <Link
                              href={`/bookings/new?clientId=${client.id}`}
                              className={cn(
                                buttonVariants({ variant: "outline", size: "sm" }),
                                "h-8 rounded-lg border-border bg-white px-2.5 text-xs font-semibold text-[#0297DE] hover:border-[#0297DE] hover:bg-accent"
                              )}
                              title={vi.clients.list.quickBookTitle}
                            >
                              <CalendarPlus className="mr-1 h-3.5 w-3.5" />
                              {vi.clients.list.quickBookBtn}
                            </Link>
                          )}

                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 hover:bg-accent hover:text-[#0297DE]"
                            onClick={() => openEdit(client)}
                            aria-label={vi.common.edit}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>

                          {!isAnonymized && (
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 hover:bg-amber-50"
                              disabled={isPending}
                              onClick={() => handleAnonymize(client)}
                              title={vi.clients.list.anonymizeIconTitle}
                            >
                              <UserX className="h-4 w-4 text-amber-600" />
                            </Button>
                          )}

                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 hover:bg-destructive/10"
                            disabled={isPending}
                            onClick={() => handleDelete(client)}
                            aria-label={vi.common.delete}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}