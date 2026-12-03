"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  SlidersHorizontal,
  Check,
  X,
} from "lucide-react";
import { createBookingSchema, type CreateBookingInput } from "@/features/bookings/schema";
import { createBookingAction } from "@/features/bookings/actions";
import {
  createServicePackageAction,
  updateServicePackageAction,
  toggleServicePackageActiveAction,
  deleteServicePackageAction,
} from "@/features/settings/actions";
import type { ClientRow } from "@/features/clients/queries";
import type { ServicePackageRow } from "@/features/settings/queries";
import { formatVND, formatVNDInput, parseVNDInput } from "@/lib/money";
import { getDateKeyHCM } from "@/lib/date";
import { vi } from "@/i18n/vi";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VnDateInput, VnTimeInput } from "@/components/ui/vn-date-time";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function NewBookingForm({
  clients,
  packages,
  defaultClientId,
  defaultDate,
  defaultStartTime,
  defaultEndTime,
}: {
  clients: Pick<ClientRow, "id" | "name" | "phone">[];
  packages: ServicePackageRow[];
  defaultClientId?: string;
  defaultDate?: string;
  defaultStartTime?: string;
  defaultEndTime?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [packageList, setPackageList] = useState<ServicePackageRow[]>(packages);
  const [showPackageManager, setShowPackageManager] = useState(false);
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgNameInput, setPkgNameInput] = useState("");
  const [pkgPriceInput, setPkgPriceInput] = useState(0);
  const [isPkgPending, startPkgTransition] = useTransition();

  const form = useForm<CreateBookingInput>({
    resolver: zodResolver(createBookingSchema),
    defaultValues: {
      client_mode: defaultClientId || clients.length > 0 ? "existing" : "new",
      client_id: defaultClientId ?? "",
      new_client_name: "",
      new_client_phone: "",
      new_client_source: "",
      title: "",
      note: "",
      package_id: "",
      custom_item_name: "",
      custom_item_amount: 0,
      session_date: defaultDate || getDateKeyHCM(),
      start_time: defaultStartTime || "09:00",
      end_time: defaultEndTime || "11:00",
      location: "",
      crew_note: "",
      deposit_amount: 0,
      deposit_method: vi.bookings.validation.defaultDepositMethod,
    },
  });

  const clientMode = useWatch({ control: form.control, name: "client_mode" });
  const selectedPackageId = useWatch({ control: form.control, name: "package_id" }) ?? "";
  const customItemAmount = useWatch({ control: form.control, name: "custom_item_amount" }) ?? 0;
  const depositAmount = useWatch({ control: form.control, name: "deposit_amount" }) ?? 0;

  const activePackages = packageList.filter((p) => p.is_active);

  const handlePackageChange = (pkgId: string, listOverride?: ServicePackageRow[]) => {
    form.setValue("package_id", pkgId);
    const source = listOverride ?? packageList;
    const found = source.find((p) => p.id === pkgId);
    if (found && !form.getValues("title")) {
      form.setValue("title", found.name);
    }
  };

  const resetPkgEditor = () => {
    setEditingPkgId(null);
    setPkgNameInput("");
    setPkgPriceInput(0);
  };

  const startEditPackage = (pkg: ServicePackageRow) => {
    setEditingPkgId(pkg.id);
    setPkgNameInput(pkg.name);
    setPkgPriceInput(Number(pkg.price ?? 0));
    setShowPackageManager(true);
  };

  const handleSavePackage = () => {
    const cleanName = pkgNameInput.trim();
    if (!cleanName) {
      toast.error(vi.bookings.newForm.packageNameRequiredToast);
      return;
    }

    startPkgTransition(async () => {
      if (editingPkgId) {
        const current = packageList.find((p) => p.id === editingPkgId);
        const res = await updateServicePackageAction(editingPkgId, {
          name: cleanName,
          price: pkgPriceInput,
          is_active: current?.is_active ?? true,
        });
        if (!res.ok) {
          toast.error(res.message);
          return;
        }
        const nextList = packageList.map((p) => (p.id === editingPkgId ? res.data : p));
        setPackageList(nextList);
        if (res.data.is_active) {
          form.setValue("package_id", res.data.id);
          form.setValue("title", res.data.name);
        }
        toast.success(vi.bookings.newForm.packageUpdatedSelectedToast);
        resetPkgEditor();
        router.refresh();
      } else {
        const res = await createServicePackageAction({
          name: cleanName,
          price: pkgPriceInput,
          is_active: true,
        });
        if (!res.ok) {
          toast.error(res.message);
          return;
        }
        const nextList = [...packageList, res.data];
        setPackageList(nextList);
        form.setValue("package_id", res.data.id);
        form.setValue("title", res.data.name);
        toast.success(vi.bookings.newForm.packageCreatedSelectedToast(res.data.name));
        resetPkgEditor();
        router.refresh();
      }
    });
  };

  const handleTogglePkgActive = (pkg: ServicePackageRow) => {
    startPkgTransition(async () => {
      const nextActive = !pkg.is_active;
      const res = await toggleServicePackageActiveAction(pkg.id, nextActive);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      const nextList = packageList.map((p) =>
        p.id === pkg.id ? { ...p, is_active: nextActive } : p
      );
      setPackageList(nextList);
      if (!nextActive && selectedPackageId === pkg.id) {
        form.setValue("package_id", "");
      }
      toast.success(
        nextActive
          ? vi.bookings.newForm.packageActivatedToast
          : vi.bookings.newForm.packageDeactivatedToast
      );
      router.refresh();
    });
  };

  const handleDeletePkg = async (pkg: ServicePackageRow) => {
    const confirmed = await confirm({
      title: vi.bookings.newForm.deletePackageTitle,
      description: vi.bookings.newForm.deletePackageDesc(pkg.name),
      confirmText: vi.bookings.newForm.deletePackageBtn,
      variant: "destructive",
    });
    if (!confirmed) return;

    startPkgTransition(async () => {
      const res = await deleteServicePackageAction(pkg.id);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      setPackageList((prev) => prev.filter((p) => p.id !== pkg.id));
      if (selectedPackageId === pkg.id) {
        form.setValue("package_id", "");
      }
      if (editingPkgId === pkg.id) {
        resetPkgEditor();
      }
      toast.success(vi.settings.packageDeleted);
      router.refresh();
    });
  };

  const onSubmit = async (values: CreateBookingInput) => {
    const res = await createBookingAction(values);
    if (!res.ok) {
      toast.error(res.message);
      return;
    }
    toast.success(vi.bookings.newForm.createdBookingToast);
    router.push(`/bookings/${res.data.bookingId}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Link href="/bookings" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          {vi.common.back}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {vi.bookings.newBooking}
        </h1>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{vi.bookings.form.selectClient}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={clientMode === "existing" ? "default" : "outline"}
                onClick={() => form.setValue("client_mode", "existing")}
              >
                {vi.bookings.form.clientModeExisting}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={clientMode === "new" ? "default" : "outline"}
                onClick={() => form.setValue("client_mode", "new")}
              >
                {vi.bookings.form.clientModeNew}
              </Button>
            </div>

            {clientMode === "existing" ? (
              <div className="space-y-1.5">
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20"
                  {...form.register("client_id")}
                >
                  <option value="">{vi.bookings.form.selectClientPlaceholder}</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.phone ? `(${c.phone})` : ""}
                    </option>
                  ))}
                </select>
                {form.formState.errors.client_id && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.client_id.message}
                  </p>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>{vi.clients.name} *</Label>
                  <Input
                    placeholder={vi.clients.namePlaceholder}
                    {...form.register("new_client_name")}
                  />
                  {form.formState.errors.new_client_name && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.new_client_name.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label>{vi.clients.phone}</Label>
                  <Input
                    placeholder={vi.clients.phonePlaceholder}
                    {...form.register("new_client_phone")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{vi.clients.source}</Label>
                  <select
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20"
                    {...form.register("new_client_source")}
                  >
                    <option value="">{vi.clients.sourcePlaceholder}</option>
                    {vi.clients.sources.map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">{vi.bookings.newForm.sectionTitle}</CardTitle>
            <Button
              type="button"
              size="sm"
              variant={showPackageManager ? "secondary" : "outline"}
              onClick={() => {
                setShowPackageManager((v) => !v);
                resetPkgEditor();
              }}
            >
              <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" />
              {showPackageManager
                ? vi.bookings.newForm.closePackageManager
                : vi.bookings.newForm.openPackageManager}
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Khung CRUD Gói dịch vụ trực tiếp & Chọn luôn */}
            {showPackageManager && (
              <div className="space-y-3 rounded-xl border border-[#0297DE]/30 bg-accent/60 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#0297DE]">
                    {editingPkgId
                      ? vi.bookings.newForm.editPackageHeading
                      : vi.bookings.newForm.addPackageHeading}
                  </p>
                  {editingPkgId && (
                    <button
                      type="button"
                      onClick={resetPkgEditor}
                      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      {vi.bookings.newForm.cancelEditBtn}
                    </button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
                  <Input
                    className="bg-white"
                    placeholder={vi.bookings.newForm.packageNamePlaceholder}
                    value={pkgNameInput}
                    onChange={(e) => setPkgNameInput(e.target.value)}
                  />
                  <Input
                    type="text"
                    inputMode="numeric"
                    className="bg-white tabular-nums"
                    placeholder={vi.bookings.newForm.packagePricePlaceholder}
                    value={formatVNDInput(pkgPriceInput)}
                    onChange={(e) => setPkgPriceInput(parseVNDInput(e.target.value))}
                  />
                  <Button
                    type="button"
                    disabled={isPkgPending}
                    onClick={handleSavePackage}
                    className="bg-[#0297DE] text-white hover:bg-[#0297DE]/90"
                  >
                    {editingPkgId ? (
                      <>
                        <Check className="mr-1.5 h-4 w-4" />
                        {vi.bookings.newForm.updateAndSelectBtn}
                      </>
                    ) : (
                      <>
                        <Plus className="mr-1.5 h-4 w-4" />
                        {vi.bookings.newForm.addAndSelectBtn}
                      </>
                    )}
                  </Button>
                </div>

                {packageList.length > 0 && (
                  <div className="divide-y divide-border rounded-lg border border-border bg-white">
                    {packageList.map((pkg) => {
                      const isCurrent = selectedPackageId === pkg.id;
                      return (
                        <div
                          key={pkg.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <span className="truncate font-semibold text-foreground">
                              {pkg.name}
                            </span>
                            <span className="font-bold tabular-nums text-[#0297DE]">
                              {formatVND(pkg.price)}
                            </span>
                            {!pkg.is_active && (
                              <Badge variant="secondary" className="text-[10px]">
                                {vi.bookings.newForm.hiddenBadge}
                              </Badge>
                            )}
                            {isCurrent && (
                              <Badge className="bg-[#0297DE] text-[10px] text-white">
                                {vi.bookings.newForm.selectedBadge}
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            {pkg.is_active && !isCurrent && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className="h-7 px-2 text-xs text-[#0297DE] hover:bg-accent"
                                onClick={() => {
                                  form.setValue("package_id", pkg.id);
                                  form.setValue("title", pkg.name);
                                }}
                              >
                                {vi.bookings.newForm.selectBtn}
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs text-muted-foreground"
                              disabled={isPkgPending}
                              onClick={() => handleTogglePkgActive(pkg)}
                            >
                              {pkg.is_active
                                ? vi.bookings.newForm.hideBtn
                                : vi.bookings.newForm.showBtn}
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              disabled={isPkgPending}
                              onClick={() => startEditPackage(pkg)}
                              aria-label={vi.bookings.newForm.editPackageTitle}
                              title={vi.bookings.newForm.editPackageTitle}
                            >
                              <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              disabled={isPkgPending}
                              onClick={() => handleDeletePkg(pkg)}
                              aria-label={vi.bookings.newForm.deletePackageTitleAttr}
                              title={vi.bookings.newForm.deletePackageTitleAttr}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{vi.bookings.form.selectPackage}</Label>
                <div className="flex gap-2">
                  <select
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20"
                    value={selectedPackageId}
                    onChange={(e) => handlePackageChange(e.target.value)}
                  >
                    <option value="">{vi.bookings.form.noPackageOption}</option>
                    {activePackages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {formatVND(p.price)}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="shrink-0"
                    onClick={() => {
                      resetPkgEditor();
                      setShowPackageManager(true);
                    }}
                    aria-label={vi.bookings.newForm.quickAddPackageTitle}
                    title={vi.bookings.newForm.quickAddPackageTitle}
                  >
                    <Plus className="h-4 w-4 text-[#0297DE]" />
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>{vi.bookings.form.bookingTitle} *</Label>
                <Input
                  placeholder={vi.bookings.form.bookingTitlePlaceholder}
                  {...form.register("title")}
                />
                {form.formState.errors.title && (
                  <p className="text-xs text-destructive">{form.formState.errors.title.message}</p>
                )}
              </div>
            </div>

            {!selectedPackageId && (
              <div className="grid gap-4 rounded-lg border bg-muted/40 p-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{vi.bookings.form.customItemName}</Label>
                  <Input
                    placeholder={vi.bookings.newForm.customItemPlaceholder}
                    {...form.register("custom_item_name")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{vi.bookings.form.customItemAmount}</Label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    className="tabular-nums"
                    placeholder="0"
                    value={formatVNDInput(customItemAmount)}
                    onChange={(e) =>
                      form.setValue("custom_item_amount", parseVNDInput(e.target.value), {
                        shouldValidate: true,
                      })
                    }
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>{vi.common.note}</Label>
              <Textarea
                rows={2}
                placeholder={vi.bookings.newForm.notePlaceholder}
                {...form.register("note")}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{vi.bookings.form.sessionSection}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{vi.bookings.form.sessionDate}</Label>
                <Controller
                  control={form.control}
                  name="session_date"
                  render={({ field }) => (
                    <VnDateInput value={field.value ?? ""} onChange={field.onChange} />
                  )}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{vi.bookings.form.startTime}</Label>
                <Controller
                  control={form.control}
                  name="start_time"
                  render={({ field }) => (
                    <VnTimeInput value={field.value ?? ""} onChange={field.onChange} />
                  )}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{vi.bookings.form.endTime}</Label>
                <Controller
                  control={form.control}
                  name="end_time"
                  render={({ field }) => (
                    <VnTimeInput value={field.value ?? ""} onChange={field.onChange} />
                  )}
                />
                {form.formState.errors.end_time && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.end_time.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{vi.bookings.form.location}</Label>
                <Input
                  placeholder={vi.bookings.form.locationPlaceholder}
                  {...form.register("location")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{vi.bookings.form.crewNote}</Label>
                <Input
                  placeholder={vi.bookings.form.crewNotePlaceholder}
                  {...form.register("crew_note")}
                />
              </div>
            </div>

            <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{vi.bookings.form.depositAmount}</Label>
                <Input
                  type="text"
                  inputMode="numeric"
                  className="tabular-nums"
                  placeholder="0"
                  value={formatVNDInput(depositAmount)}
                  onChange={(e) =>
                    form.setValue("deposit_amount", parseVNDInput(e.target.value), {
                      shouldValidate: true,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>{vi.bookings.form.paymentMethod}</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20"
                  {...form.register("deposit_method")}
                >
                  {vi.bookings.form.methods.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-3">
          <Button
            type="submit"
            disabled={form.formState.isSubmitting}
            className="bg-[#0297DE] text-white hover:bg-[#0297DE]/90"
          >
            {form.formState.isSubmitting
              ? vi.bookings.form.submittingCreate
              : vi.bookings.form.submitCreate}
          </Button>
          <Link href="/bookings" className={buttonVariants({ variant: "outline" })}>
            {vi.common.cancel}
          </Link>
        </div>
      </form>
    </div>
  );
}