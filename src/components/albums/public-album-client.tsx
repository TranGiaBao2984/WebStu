"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  useDeferredValue,
} from "react";
import {
  Camera,
  ExternalLink,
  Plus,
  X,
  Send,
  Save,
  CheckCircle2,
  Phone,
  Search,
  ArrowUpDown,
  Trash2,
  Copy,
  Check,
  Lock,
  Sparkles,
  CalendarClock,
  UserRound,
} from "lucide-react";
import { submitPublicSelectionAction } from "@/features/albums/actions";
import type { PublicAlbumData } from "@/features/albums/queries";
import { formatDateVN } from "@/lib/date";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { vi } from "@/i18n/vi";

const emptySubscribe = () => () => {};

function parseSelectedFiles(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((x) => String(x).trim()).filter(Boolean);
}

function tokenizeCodes(rawText: string): string[] {
  return Array.from(
    new Set(
      rawText
        .split(/[\s,;|\n\r]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

export function PublicAlbumClient({
  token,
  album,
}: {
  token: string;
  album: PublicAlbumData;
}) {
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const draftStorageKey = `framevis:album-draft:${token}`;

  const [selected, setSelected] = useState<string[]>(() =>
    parseSelectedFiles(album.selected_files)
  );
  const [singleInput, setSingleInput] = useState("");
  const [bulkInput, setBulkInput] = useState("");
  const [filterQuery, setFilterQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<"added" | "alpha">("added");
  const [recentlyAdded, setRecentlyAdded] = useState<string[]>([]);
  const [copiedCodes, setCopiedCodes] = useState(false);

  const [clientNote, setClientNote] = useState(album.client_note ?? "");
  const [status, setStatus] = useState(album.status);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [hasUserEdited, setHasUserEdited] = useState(false);
  const [draftDismissed, setDraftDismissed] = useState(false);
  const [isPending, startTransition] = useTransition();

  const copyTimerRef = useRef<number | null>(null);
  const deferredFilterQuery = useDeferredValue(filterQuery);

  const isLocked = status !== "awaiting_client" && status !== "client_selecting";
  const maxAllowed = album.max_selectable;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const rawDraftJson = useSyncExternalStore(
    emptySubscribe,
    () => {
      if (isLocked) return null;
      try {
        return window.localStorage.getItem(draftStorageKey);
      } catch {
        return null;
      }
    },
    () => null
  );

  const restoredDraft = useMemo(() => {
    if (isLocked || !rawDraftJson) return null;
    try {
      const parsed = JSON.parse(rawDraftJson) as {
        selected?: unknown;
        clientNote?: unknown;
      };
      const draftFiles = parseSelectedFiles(parsed.selected);
      const draftNote = typeof parsed.clientNote === "string" ? parsed.clientNote : "";
      const serverFiles = parseSelectedFiles(album.selected_files);
      const serverNote = album.client_note ?? "";

      const isDifferent =
        JSON.stringify(draftFiles) !== JSON.stringify(serverFiles) ||
        draftNote !== serverNote;

      if (isDifferent && (draftFiles.length > 0 || draftNote.length > 0)) {
        return { selected: draftFiles, clientNote: draftNote };
      }
      return null;
    } catch {
      return null;
    }
  }, [album.client_note, album.selected_files, isLocked, rawDraftJson]);

  const activeSelected = !hasUserEdited && restoredDraft ? restoredDraft.selected : selected;
  const activeClientNote = !hasUserEdited && restoredDraft ? restoredDraft.clientNote : clientNote;
  const showDraftBanner = !isLocked && !draftDismissed && Boolean(restoredDraft);

  useEffect(() => {
    if (isLocked || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        draftStorageKey,
        JSON.stringify({ selected: activeSelected, clientNote: activeClientNote })
      );
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }, [activeClientNote, activeSelected, draftStorageKey, isLocked]);

  useEffect(() => {
    if (recentlyAdded.length === 0) return;
    const timer = window.setTimeout(() => setRecentlyAdded([]), 1600);
    return () => window.clearTimeout(timer);
  }, [recentlyAdded]);

  const bulkDetectedTokens = useMemo(() => tokenizeCodes(bulkInput), [bulkInput]);

  const displayedCodes = useMemo(() => {
    const q = deferredFilterQuery.trim().toLowerCase();
    const indexed = activeSelected.map((code, idx) => ({ code, index: idx + 1 }));
    const filtered = q
      ? indexed.filter((item) => item.code.toLowerCase().includes(q))
      : indexed;

    if (sortOrder === "alpha") {
      return [...filtered].sort((a, b) =>
        a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: "base" })
      );
    }
    return filtered;
  }, [activeSelected, deferredFilterQuery, sortOrder]);

  const progressPercent = useMemo(() => {
    if (!maxAllowed || maxAllowed <= 0) return 0;
    return Math.min(100, Math.round((activeSelected.length / maxAllowed) * 100));
  }, [activeSelected.length, maxAllowed]);

  const isQuotaFull = Boolean(maxAllowed && activeSelected.length >= maxAllowed);

  const addCodes = (rawText: string): boolean => {
    const tokens = tokenizeCodes(rawText);
    if (tokens.length === 0) return false;

    const existingSet = new Set(activeSelected);
    const newlyAdded = tokens.filter((t) => !existingSet.has(t));
    if (newlyAdded.length === 0) {
      toast.error(vi.albums.public.duplicateFilesToast);
      return false;
    }

    const merged = [...activeSelected, ...newlyAdded];
    if (maxAllowed && merged.length > maxAllowed) {
      toast.error(vi.albums.public.maxAllowedError(maxAllowed, merged.length));
      return false;
    }

    setHasUserEdited(true);
    setSelected(merged);
    setRecentlyAdded(newlyAdded);
    toast.success(vi.albums.public.addedHighlightToast(newlyAdded.length));
    return true;
  };

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (addCodes(singleInput)) {
      setSingleInput("");
    }
  };

  const handleAddBulk = () => {
    if (addCodes(bulkInput)) {
      setBulkInput("");
    }
  };

  const removeCode = (code: string) => {
    if (isLocked) return;
    setHasUserEdited(true);
    setSelected(activeSelected.filter((item) => item !== code));
  };

  const handleClearAll = async () => {
    if (isLocked || activeSelected.length === 0) return;
    const confirmed = await confirm({
      title: vi.albums.public.clearAllConfirmTitle,
      description: vi.albums.public.clearAllConfirmDesc(activeSelected.length),
      confirmText: vi.albums.public.clearAllConfirmBtn,
      variant: "destructive",
    });
    if (!confirmed) return;

    setHasUserEdited(true);
    setSelected([]);
    setFilterQuery("");
    toast.success(vi.albums.public.clearedAllToast);
  };

  const handleCopyList = async () => {
    if (activeSelected.length === 0) return;
    await navigator.clipboard.writeText(activeSelected.join(", "));
    setCopiedCodes(true);
    toast.success(vi.albums.public.copiedListToast(activeSelected.length));
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedCodes(false), 2000);
  };

  const handleSaveOrSubmit = async (finalize: boolean) => {
    if (finalize && activeSelected.length === 0) {
      toast.error(vi.albums.public.emptyBeforeFinalizeToast);
      return;
    }

    if (finalize) {
      const confirmed = await confirm({
        title: vi.albums.public.finalizeConfirmTitle,
        description: vi.albums.public.finalizeConfirmDesc(activeSelected.length),
        confirmText: vi.albums.public.finalizeConfirmBtn,
      });
      if (!confirmed) return;
    }

    startTransition(async () => {
      const res = await submitPublicSelectionAction({
        token,
        selectedFiles: activeSelected,
        clientNote: activeClientNote,
        finalize,
      });

      if (!res.ok) {
        toast.error(res.message);
      } else if (finalize) {
        setStatus("client_done");
        setDraftDismissed(true);
        try {
          window.localStorage.removeItem(draftStorageKey);
        } catch {
          // Bỏ qua nếu trình duyệt chặn localStorage
        }
        const msg = vi.albums.public.finalizedToast;
        setSubmittedNotice(msg);
        toast.success(msg);
      } else {
        setStatus("client_selecting");
        setDraftDismissed(true);
        toast.success(vi.albums.public.savedDraftToast);
      }
    });
  };

  const recentSet = useMemo(() => new Set(recentlyAdded), [recentlyAdded]);

  return (
    <div className="min-h-screen bg-background pb-24 sm:pb-12">
      {/* Sticky Studio Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-2xs">
              <Camera className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-foreground sm:text-base">
                {album.studio_name}
              </p>
              {album.studio_phone && (
                <a
                  href={`tel:${album.studio_phone}`}
                  className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-primary"
                >
                  <Phone className="h-3 w-3 shrink-0" />
                  <span className="tabular-nums">{album.studio_phone}</span>
                </a>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex items-center rounded-lg border border-border bg-muted px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-foreground sm:hidden">
              {activeSelected.length}
              {maxAllowed ? `/${maxAllowed}` : ""}
            </span>

            <Badge
              variant={isLocked ? "secondary" : "default"}
              className="gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold"
            >
              {isLocked ? (
                <>
                  <Lock className="h-3 w-3" />
                  <span>{vi.albums.public.statusLocked}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3 w-3" />
                  <span>{vi.albums.public.statusOpen}</span>
                </>
              )}
            </Badge>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-5 px-3.5 pt-5 sm:space-y-6 sm:px-6 sm:pt-8">
        {/* Album Hero & Tiến độ chọn ảnh */}
        <Card className="overflow-hidden rounded-2xl border-border bg-card shadow-2xs">
          <CardContent className="space-y-5 p-4 sm:p-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {album.client_name && (
                  <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                    <UserRound className="h-3.5 w-3.5 text-primary" />
                    {vi.albums.public.clientPrefix(album.client_name)}
                  </span>
                )}
                {album.due_date ? (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <CalendarClock className="h-3.5 w-3.5 text-primary" />
                    {vi.albums.public.dueDatePrefix(formatDateVN(album.due_date))}
                  </span>
                ) : (
                  <span>{vi.albums.public.retouchSubtitle}</span>
                )}
              </div>

              <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {album.title}
              </h1>
            </div>

            {/* Thanh tiến độ định mức chọn ảnh */}
            <div className="rounded-xl border border-border bg-muted/50 p-3.5 sm:p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {vi.albums.public.quotaProgressLabel}
                </span>
                <div className="flex items-baseline gap-2 tabular-nums">
                  <span className="text-lg font-extrabold text-foreground sm:text-xl">
                    {activeSelected.length}
                    {maxAllowed ? (
                      <span className="text-sm font-semibold text-muted-foreground">
                        {" "}
                        / {maxAllowed}
                      </span>
                    ) : null}
                  </span>
                  {maxAllowed ? (
                    <span
                      className={cn(
                        "rounded-md px-2 py-0.5 text-[11px] font-semibold",
                        isQuotaFull
                          ? "bg-emerald-500/15 text-emerald-700"
                          : "bg-accent text-accent-foreground"
                      )}
                    >
                      {isQuotaFull
                        ? vi.albums.public.quotaReached
                        : vi.albums.public.remainingSelectable(
                            Math.max(0, maxAllowed - activeSelected.length)
                          )}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {vi.albums.public.quotaUnlimited}
                    </span>
                  )}
                </div>
              </div>

              {maxAllowed ? (
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      isQuotaFull ? "bg-emerald-600" : "bg-primary"
                    )}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              ) : null}
            </div>

            {/* Bước 1: Mở thư mục Google Drive */}
            <div className="flex flex-col gap-3 rounded-xl border border-primary/20 bg-accent/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-foreground">
                  {vi.albums.public.step1Title}
                </p>
                <p className="text-xs text-muted-foreground">
                  {vi.albums.public.step1Desc}
                </p>
              </div>
              <a
                href={album.source_ref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-2xs transition-colors hover:bg-primary/90 sm:h-10 sm:w-auto"
              >
                <ExternalLink className="h-4 w-4" />
                {vi.albums.public.openDriveBtn}
              </a>
            </div>

            {showDraftBanner && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-950">
                {vi.albums.public.restoredDraftBeforeStrong}
                <strong>{vi.albums.public.restoredDraftStrong1}</strong>
                {vi.albums.public.restoredDraftMiddle}
                <strong>{vi.albums.public.restoredDraftStrong2}</strong>
                {vi.albums.public.restoredDraftAfterStrong}
              </div>
            )}

            {submittedNotice && (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{submittedNotice}</span>
              </div>
            )}

            {isLocked && !submittedNotice && (
              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/60 px-4 py-3 text-xs text-muted-foreground">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                <span>{vi.albums.public.lockedHelperNote}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Bước 2: Nhập mã ảnh & Bộ lọc danh sách đã chọn */}
        <Card className="rounded-2xl border-border bg-card shadow-2xs">
          <CardContent className="space-y-5 p-4 sm:p-6">
            {!isLocked && (
              <div className="space-y-4">
                <form onSubmit={handleAddSingle} className="space-y-2">
                  <Label className="text-sm font-bold text-foreground">
                    {vi.albums.public.step2Label}
                  </Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        className="h-11 rounded-xl pr-8 font-mono text-sm sm:h-10"
                        placeholder={vi.albums.public.singleCodePlaceholder}
                        value={singleInput}
                        onChange={(e) => setSingleInput(e.target.value)}
                      />
                      {singleInput && (
                        <button
                          type="button"
                          onClick={() => setSingleInput("")}
                          aria-label={vi.albums.public.removeCodeAria(singleInput)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <Button
                      type="submit"
                      disabled={!singleInput.trim()}
                      className="h-11 shrink-0 rounded-xl px-4 font-semibold shadow-2xs sm:h-10"
                    >
                      <Plus className="mr-1.5 h-4 w-4" />
                      {vi.albums.public.addCodeBtn}
                    </Button>
                  </div>
                </form>

                <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <Label className="text-xs font-semibold text-muted-foreground">
                      {vi.albums.public.bulkLabel}
                    </Label>
                    {bulkDetectedTokens.length > 0 && (
                      <span className="rounded-md bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground tabular-nums">
                        {vi.albums.public.detectedCodesCount(bulkDetectedTokens.length)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Textarea
                      rows={2}
                      className="rounded-xl bg-card font-mono text-xs sm:text-sm"
                      placeholder={vi.albums.public.bulkPlaceholder}
                      value={bulkInput}
                      onChange={(e) => setBulkInput(e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={bulkDetectedTokens.length === 0}
                      onClick={handleAddBulk}
                      className="h-10 w-full shrink-0 rounded-xl font-semibold sm:h-auto sm:w-auto"
                    >
                      {vi.albums.public.addBulkBtn}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Danh sách mã ảnh đã chọn + Thanh tìm kiếm / sắp xếp */}
            <div className={cn("space-y-3", !isLocked && "border-t border-border pt-5")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-sm font-bold text-foreground tabular-nums">
                  {vi.albums.public.selectedListLabel(activeSelected.length)}
                  {maxAllowed ? ` / ${maxAllowed}` : ""})
                </Label>

                {activeSelected.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setSortOrder((prev) => (prev === "added" ? "alpha" : "added"))
                      }
                      className="h-8 rounded-lg px-2.5 text-xs"
                    >
                      <ArrowUpDown className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                      {sortOrder === "added"
                        ? vi.albums.public.sortAddedBtn
                        : vi.albums.public.sortAlphaBtn}
                    </Button>

                    {isLocked ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleCopyList}
                        className="h-8 rounded-lg px-2.5 text-xs"
                      >
                        {copiedCodes ? (
                          <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                        )}
                        {vi.albums.public.copyListBtn}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={handleClearAll}
                        className="h-8 rounded-lg px-2.5 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" />
                        {vi.albums.public.clearAllBtn}
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* Thanh lọc nhanh khi danh sách có từ 4 mã trở lên */}
              {activeSelected.length >= 4 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="h-9 rounded-xl bg-muted/40 pl-9 pr-8 text-xs sm:text-sm"
                    placeholder={vi.albums.public.filterPlaceholder}
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                  />
                  {filterQuery && (
                    <button
                      type="button"
                      onClick={() => setFilterQuery("")}
                      aria-label="Xóa bộ lọc mã ảnh"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}

              {activeSelected.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-muted/40 py-8 text-center text-xs text-muted-foreground">
                  {vi.albums.public.noSelectedCodes}
                </div>
              ) : displayedCodes.length === 0 ? (
                <div className="flex flex-col items-center gap-2.5 rounded-xl border border-dashed border-border bg-muted/40 p-5 text-center">
                  <p className="text-xs text-muted-foreground">
                    {vi.albums.public.noFilterMatch(filterQuery.trim())}
                  </p>
                  {!isLocked && filterQuery.trim() && (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="h-8 rounded-lg text-xs font-semibold"
                      onClick={() => {
                        const codeToAdd = filterQuery.trim();
                        if (addCodes(codeToAdd)) {
                          setFilterQuery("");
                        }
                      }}
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      {vi.albums.public.quickAddFromFilter(filterQuery.trim())}
                    </Button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-muted/30 p-2.5 sm:grid-cols-3 sm:p-3">
                  {displayedCodes.map(({ code, index }) => {
                    const isFresh = recentSet.has(code);
                    return (
                      <div
                        key={code}
                        className={cn(
                          "group flex items-center justify-between gap-2 rounded-xl border bg-card px-2.5 py-2 shadow-2xs transition-all duration-200",
                          isFresh
                            ? "border-primary bg-accent ring-2 ring-primary/30"
                            : "border-border hover:border-primary/40 hover:bg-accent/30"
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-muted-foreground">
                            {String(index).padStart(2, "0")}
                          </span>
                          <span className="truncate font-mono text-xs font-semibold text-foreground sm:text-[13px]">
                            {code}
                          </span>
                        </div>

                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() => removeCode(code)}
                            aria-label={vi.albums.public.removeCodeAria(code)}
                            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive active:scale-90"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Ghi chú cho studio */}
            <div className="space-y-1.5 border-t border-border pt-4">
              <Label className="text-sm font-bold text-foreground">
                {vi.albums.public.noteLabel}
              </Label>
              <Textarea
                rows={3}
                disabled={isLocked}
                className="rounded-xl text-sm"
                placeholder={vi.albums.public.notePlaceholder}
                value={activeClientNote}
                onChange={(e) => {
                  setHasUserEdited(true);
                  setClientNote(e.target.value);
                }}
              />
            </div>

            {/* Thanh nút hành động trên Tablet / Desktop (>= 640px) */}
            {!isLocked && (
              <div className="hidden items-center justify-between gap-3 border-t border-border pt-4 sm:flex">
                <span className="text-xs text-muted-foreground">
                  {vi.albums.public.autoDraftSavedHint}
                </span>
                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => handleSaveOrSubmit(false)}
                    className="h-10 rounded-xl px-4 font-semibold"
                  >
                    <Save className="mr-1.5 h-4 w-4" />
                    {vi.albums.public.saveDraftBtn}
                  </Button>
                  <Button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSaveOrSubmit(true)}
                    className="h-10 rounded-xl px-5 font-semibold shadow-2xs"
                  >
                    <Send className="mr-1.5 h-4 w-4" />
                    {vi.albums.public.finalizeBtn}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Thanh hành động nổi (Sticky Bar) cố định đáy trên Mobile (< 640px) */}
      {!isLocked && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-3.5 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_-6px_rgba(15,23,42,0.1)] backdrop-blur-md sm:hidden">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tabular-nums text-foreground">
                {vi.albums.public.stickySelectedSummary(activeSelected.length, maxAllowed)}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {vi.albums.public.autoDraftSavedHint}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => handleSaveOrSubmit(false)}
                className="h-11 rounded-xl px-3 text-xs font-semibold"
              >
                <Save className="mr-1.5 h-4 w-4" />
                {vi.albums.public.stickySaveShort}
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={() => handleSaveOrSubmit(true)}
                className="h-11 rounded-xl px-3.5 text-xs font-semibold shadow-2xs"
              >
                <Send className="mr-1.5 h-4 w-4" />
                {vi.albums.public.stickySubmitShort}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}