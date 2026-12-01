"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2, ShieldCheck, DatabaseBackup, Building2, Package } from "lucide-react";
import {
  studioSettingsSchema,
  servicePackageSchema,
  type StudioSettingsInput,
  type ServicePackageInput,
} from "@/features/settings/schema";
import {
  updateStudioSettingsAction,
  createServicePackageAction,
  toggleServicePackageActiveAction,
  deleteServicePackageAction,
  exportFullStudioBackupAction,
} from "@/features/settings/actions";
import type { StudioSettingsRow, ServicePackageRow } from "@/features/settings/queries";
import { formatVND } from "@/lib/money";
import { vi } from "@/i18n/vi";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SettingsClient({
  initialSettings,
  initialPackages,
}: {
  initialSettings: StudioSettingsRow | null;
  initialPackages: ServicePackageRow[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [isBackingUp, setIsBackingUp] = useState(false);

  const studioForm = useForm<StudioSettingsInput>({
    resolver: zodResolver(studioSettingsSchema),
    defaultValues: {
      studio_name: initialSettings?.studio_name ?? vi.common.appName,
      phone: initialSettings?.phone ?? "",
      timezone: initialSettings?.timezone ?? "Asia/Ho_Chi_Minh",
      doc_footer: initialSettings?.doc_footer ?? "",
    },
  });

  const pkgForm = useForm<ServicePackageInput>({
    resolver: zodResolver(servicePackageSchema),
    defaultValues: {
      name: "",
      price: 0,
      is_active: true,
    },
  });

  const onSaveStudio = async (values: StudioSettingsInput) => {
    const res = await updateStudioSettingsAction(values);
    if (!res.ok) {
      toast.error(res.message);
    } else {
      toast.success(vi.settings.savedStudioSuccess);
      router.refresh();
    }
  };

  const onAddPackage = async (values: ServicePackageInput) => {
    const res = await createServicePackageAction(values);
    if (!res.ok) {
      toast.error(res.message);
    } else {
      pkgForm.reset({ name: "", price: 0, is_active: true });
      toast.success(vi.settings.packageCreated);
      router.refresh();
    }
  };

  const handleTogglePackage = (pkg: ServicePackageRow) => {
    startTransition(async () => {
      const res = await toggleServicePackageActiveAction(pkg.id, !pkg.is_active);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        router.refresh();
      }
    });
  };

  const handleDeletePackage = (id: string) => {
    startTransition(async () => {
      const res = await deleteServicePackageAction(id);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        toast.success(vi.settings.packageDeleted);
        router.refresh();
      }
    });
  };

  const handleDownloadBackup = async () => {
    setIsBackingUp(true);
    try {
      const res = await exportFullStudioBackupAction();
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      const blob = new Blob([res.data.content], {
        type: "application/json;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = res.data.filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      toast.success(vi.settings.backupSuccess(res.data.filename));
    } finally {
      setIsBackingUp(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl border-border bg-white shadow-2xs">
        <CardHeader className="p-5 pb-3 sm:px-6 sm:pt-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-[#0297DE]">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-foreground sm:text-lg">
                {vi.settings.studioSectionTitle}
              </CardTitle>
              <CardDescription>{vi.settings.studioSectionDesc}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-5 pt-2 sm:px-6 sm:pb-6">
          <form onSubmit={studioForm.handleSubmit(onSaveStudio)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="studio_name">{vi.settings.studioName}</Label>
                <Input
                  id="studio_name"
                  className="h-10 rounded-xl bg-white"
                  {...studioForm.register("studio_name")}
                />
                {studioForm.formState.errors.studio_name && (
                  <p className="text-xs text-destructive">
                    {studioForm.formState.errors.studio_name.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone">{vi.settings.phone}</Label>
                <Input
                  id="phone"
                  className="h-10 rounded-xl bg-white"
                  placeholder="0901234567"
                  {...studioForm.register("phone")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="timezone">{vi.settings.timezone}</Label>
              <Input
                id="timezone"
                readOnly
                className="h-10 rounded-xl bg-muted/60"
                {...studioForm.register("timezone")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="doc_footer">{vi.settings.docFooter}</Label>
              <Textarea
                id="doc_footer"
                rows={3}
                className="rounded-xl bg-white"
                placeholder={vi.settings.docFooterPlaceholder}
                {...studioForm.register("doc_footer")}
              />
            </div>

            <Button
              type="submit"
              disabled={studioForm.formState.isSubmitting}
              className="h-10 rounded-xl bg-[#0297DE] px-5 text-xs font-semibold text-white shadow-2xs hover:bg-[#0297DE]/90 sm:text-sm"
            >
              {studioForm.formState.isSubmitting ? vi.common.saving : vi.common.save}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-border bg-white shadow-2xs">
        <CardHeader className="p-5 pb-3 sm:px-6 sm:pt-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-[#0297DE]">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-foreground sm:text-lg">
                {vi.settings.packagesSectionTitle}
              </CardTitle>
              <CardDescription>{vi.settings.packagesSectionDesc}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5 p-5 pt-2 sm:px-6 sm:pb-6">
          <form
            onSubmit={pkgForm.handleSubmit(onAddPackage)}
            className="grid gap-3 rounded-xl border border-border bg-muted/40 p-4 sm:grid-cols-[1fr_180px_auto]"
          >
            <div className="space-y-1.5">
              <Label htmlFor="pkg_name">{vi.settings.packageName}</Label>
              <Input
                id="pkg_name"
                className="h-10 rounded-xl bg-white"
                placeholder={vi.settings.packageNamePlaceholder}
                {...pkgForm.register("name")}
              />
              {pkgForm.formState.errors.name && (
                <p className="text-xs text-destructive">{pkgForm.formState.errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pkg_price">{vi.settings.packagePrice}</Label>
              <Input
                id="pkg_price"
                type="number"
                step={1000}
                min={0}
                className="h-10 rounded-xl bg-white tabular-nums"
                {...pkgForm.register("price", { valueAsNumber: true })}
              />
              {pkgForm.formState.errors.price && (
                <p className="text-xs text-destructive">{pkgForm.formState.errors.price.message}</p>
              )}
            </div>

            <div className="flex items-end">
              <Button
                type="submit"
                className="h-10 w-full rounded-xl bg-[#0297DE] px-4 text-xs font-semibold text-white shadow-2xs hover:bg-[#0297DE]/90 sm:w-auto sm:text-sm"
                disabled={pkgForm.formState.isSubmitting}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                {vi.common.add}
              </Button>
            </div>
          </form>

          {initialPackages.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/40 p-8 text-center text-sm text-muted-foreground">
              {vi.settings.packageEmpty}
            </div>
          ) : (
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-white">
              {initialPackages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 transition-colors hover:bg-accent/35"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{pkg.name}</span>
                      <Badge
                        variant={pkg.is_active ? "default" : "secondary"}
                        className={pkg.is_active ? "bg-[#0297DE] text-white" : ""}
                      >
                        {pkg.is_active ? vi.settings.packageActive : vi.settings.packageInactive}
                      </Badge>
                    </div>
                    <p className="text-sm font-bold tabular-nums text-[#0297DE]">
                      {formatVND(pkg.price)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => handleTogglePackage(pkg)}
                      className="rounded-xl border-border hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE]"
                    >
                      {pkg.is_active ? vi.settings.packageInactive : vi.settings.packageActive}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={isPending}
                      onClick={() => handleDeletePackage(pkg.id)}
                      aria-label={vi.common.delete}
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

      <Card className="rounded-2xl border-border bg-white shadow-2xs">
        <CardHeader className="p-5 pb-3 sm:px-6 sm:pt-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-[#0297DE]">
              <DatabaseBackup className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-foreground sm:text-lg">
                {vi.settings.backupTitle}
              </CardTitle>
              <CardDescription>{vi.settings.backupDesc}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-5 pt-2 sm:px-6 sm:pb-6">
          <Button
            type="button"
            variant="outline"
            disabled={isBackingUp}
            onClick={handleDownloadBackup}
            className="h-10 rounded-xl border-border bg-white px-4 text-xs font-semibold text-foreground hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE] sm:text-sm"
          >
            <DatabaseBackup className="mr-1.5 h-4 w-4 text-[#0297DE]" />
            {isBackingUp ? vi.settings.backingUp : vi.settings.backupBtn}
          </Button>
        </CardContent>
      </Card>

      <Card className="rounded-2xl border-border bg-white shadow-2xs">
        <CardHeader className="p-5 sm:px-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-[#0297DE]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-foreground sm:text-lg">
                {vi.settings.securitySectionTitle}
              </CardTitle>
              <CardDescription>{vi.settings.securityDesc}</CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>
    </div>
  );
}
