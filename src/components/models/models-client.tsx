"use client";

import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ExternalLink,
  Phone,
  Upload,
  X,
  ImagePlus,
  UsersRound,
  ChevronLeft,
  ChevronRight,
  Star,
  AlertTriangle,
  LayoutGrid,
  List,
  Eye,
  Copy,
  Check,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Calendar,
  SlidersHorizontal,
  Lightbulb,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { compressImageFiles } from "@/lib/image-compress";
import {
  createModelAction,
  updateModelAction,
  updateModelPhotoNoteAction,
  appendModelPhotosAction,
  deleteModelAction,
  bulkDeleteModelsAction,
  createModelStyleAction,
  updateModelStyleAction,
  deleteModelStyleAction,
  reorderModelStylesAction,
} from "@/features/models/actions";
import type { StudioModelItem, StudioModelStyleItem } from "@/features/models/queries";
import { formatDateVN } from "@/lib/date";
import { vi } from "@/i18n/vi";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type SortKey = "newest" | "updated" | "name_asc" | "most_photos";
const PAGE_BATCH_SIZE = 24;

function getModelPhotos(m: StudioModelItem): string[] {
  return Array.from(
    new Set([m.avatar_url, ...(m.gallery_urls ?? [])].filter((u): u is string => Boolean(u)))
  );
}

function ModelPortraitImage({
  src,
  alt,
  priority = false,
  className,
}: {
  src: string;
  alt: string;
  priority?: boolean;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hasError = failedSrc === src;

  if (hasError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-accent/40 text-muted-foreground">
        <ImagePlus className="h-8 w-8 text-[#0297DE]/50" />
        <span className="text-xs">Không tải được ảnh</span>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-muted/40">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority ? "high" : "auto"}
        onError={() => setFailedSrc(src)}
        className={cn(
          "relative z-10 h-full w-full object-cover object-top transition-transform duration-300 motion-reduce:transition-none",
          className
        )}
      />
    </div>
  );
}

/**
 * Lightbox xem ảnh hỗ trợ vuốt ngang, phím mũi tên + ESC
 * và khung ghi chú set up đèn riêng cho từng tấm ảnh.
 */
function ModelPhotoLightbox({
  model,
  initialIndex,
  onNoteUpdated,
  onClose,
}: {
  model: StudioModelItem;
  initialIndex: number;
  onNoteUpdated?: (modelId: string, photoUrl: string, note: string) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const gallery = useMemo(() => getModelPhotos(model), [model]);
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(0, initialIndex), Math.max(0, gallery.length - 1))
  );
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [snapDirection, setSnapDirection] = useState<"prev" | "next" | "reset" | null>(null);

  // State quản lý note set up đèn cho từng ảnh
  const [localNotes, setLocalNotes] = useState<Record<string, string>>(
    () => model.photo_notes ?? {}
  );
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [copiedNote, setCopiedNote] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    startTime: number;
    lockedAxis: "x" | "y" | null;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    lockedAxis: null,
  });

  const hasMultiple = gallery.length > 1;
  const prevIndex = (index - 1 + gallery.length) % gallery.length;
  const nextIndex = (index + 1) % gallery.length;
  const currentUrl = gallery[index] ?? "";
  const currentNote = localNotes[currentUrl] ?? "";

  const goToIndex = useCallback((nextIdx: number) => {
    setIndex(nextIdx);
    setDragOffset(0);
    setIsEditingNote(false);
    setCopiedNote(false);
  }, []);

  const commitSnap = useCallback(
    (dir: "prev" | "next" | "reset" | null) => {
      if (!dir) return;
      if (dir === "next" && gallery.length > 1) {
        setIndex((prev) => (prev + 1) % gallery.length);
        setIsEditingNote(false);
        setCopiedNote(false);
      } else if (dir === "prev" && gallery.length > 1) {
        setIndex((prev) => (prev - 1 + gallery.length) % gallery.length);
        setIsEditingNote(false);
        setCopiedNote(false);
      }
      setSnapDirection(null);
      setDragOffset(0);
    },
    [gallery.length]
  );

  useEffect(() => {
    if (!snapDirection) return;
    const timer = window.setTimeout(() => {
      commitSnap(snapDirection);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [snapDirection, commitSnap]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditingNote) {
        if (e.key === "Escape") {
          e.stopPropagation();
          setIsEditingNote(false);
        }
        return;
      }

      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowRight" && hasMultiple && !snapDirection) {
        goToIndex((index + 1) % gallery.length);
      } else if (e.key === "ArrowLeft" && hasMultiple && !snapDirection) {
        goToIndex((index - 1 + gallery.length) % gallery.length);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [gallery.length, goToIndex, hasMultiple, index, isEditingNote, onClose, snapDirection]);

  useEffect(() => {
    if (!hasMultiple) return;
    const preloadNext = new Image();
    preloadNext.src = gallery[nextIndex];
    const preloadPrev = new Image();
    preloadPrev.src = gallery[prevIndex];
  }, [gallery, hasMultiple, nextIndex, prevIndex]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (snapDirection !== null) return;

    gestureRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      lockedAxis: null,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (g.pointerId !== e.pointerId) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (g.lockedAxis === null) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dx) >= Math.abs(dy)) {
        g.lockedAxis = "x";
        setIsDragging(true);
      } else {
        g.lockedAxis = "y";
        return;
      }
    }

    if (g.lockedAxis === "x") {
      setDragOffset(hasMultiple ? dx : dx * 0.22);
    }
  };

  const finishGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (g.pointerId !== e.pointerId) return;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    const wasHorizontal = g.lockedAxis === "x";
    g.pointerId = null;
    g.lockedAxis = null;
    setIsDragging(false);

    if (!wasHorizontal) {
      setDragOffset(0);
      return;
    }

    const width = viewportRef.current?.clientWidth || 320;
    const dt = Math.max(1, performance.now() - g.startTime);
    const velocity = dragOffset / dt;
    const threshold = Math.min(72, width * 0.18);

    if (hasMultiple && (dragOffset < -threshold || velocity < -0.35)) {
      setSnapDirection("next");
      setDragOffset(-width);
    } else if (hasMultiple && (dragOffset > threshold || velocity > 0.35)) {
      setSnapDirection("prev");
      setDragOffset(width);
    } else {
      setSnapDirection("reset");
      setDragOffset(0);
    }
  };

  const triggerStepSlide = (dir: "prev" | "next") => {
    if (!hasMultiple || snapDirection !== null || isDragging) return;
    const width = viewportRef.current?.clientWidth || 320;
    setSnapDirection(dir);
    setDragOffset(dir === "next" ? -width : width);
  };

  const startEditNote = () => {
    setNoteDraft(currentNote);
    setIsEditingNote(true);
  };

  const handleSaveNote = async () => {
    if (!currentUrl || isSavingNote) return;
    setIsSavingNote(true);
    try {
      const res = await updateModelPhotoNoteAction(model.id, currentUrl, noteDraft);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }

      const trimmed = noteDraft.trim();
      setLocalNotes((prev) => {
        const next = { ...prev };
        if (trimmed) {
          next[currentUrl] = trimmed;
        } else {
          delete next[currentUrl];
        }
        return next;
      });
      onNoteUpdated?.(model.id, currentUrl, trimmed);
      setIsEditingNote(false);
      toast.success(trimmed ? "Đã lưu ghi chú set up đèn" : "Đã xóa ghi chú ảnh");
      router.refresh();
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleCopyNote = async () => {
    if (!currentNote) return;
    try {
      await navigator.clipboard.writeText(currentNote);
      setCopiedNote(true);
      toast.success("Đã sao chép thông số set up đèn");
      window.setTimeout(() => setCopiedNote(false), 2000);
    } catch {
      // Ignore
    }
  };

  if (gallery.length === 0) return null;

  const trackTransform = hasMultiple
    ? `translate3d(calc(-100% + ${dragOffset}px), 0, 0)`
    : `translate3d(${dragOffset}px, 0, 0)`;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${model.name} (${index + 1}/${gallery.length})`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-white p-3 shadow-2xl sm:p-4"
      >
        {/* Thanh tiêu đề Lightbox */}
        <div className="mb-2 flex w-full items-center justify-between gap-3 px-1">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-bold text-foreground sm:text-base">
                {model.name}
              </p>
              {currentNote && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 border border-amber-200">
                  <Lightbulb className="h-3 w-3 text-amber-500" />
                  Có note đèn
                </span>
              )}
            </div>
            <p className="text-xs tabular-nums text-muted-foreground">
              Ảnh {index + 1} / {gallery.length}
              {hasMultiple && (
                <span className="ml-2 text-[#0297DE] sm:hidden">• Vuốt ngang để chuyển ảnh</span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình xem ảnh"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent hover:text-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Khung vuốt chuyển ảnh */}
        <div
          ref={viewportRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishGesture}
          onPointerCancel={finishGesture}
          className={cn(
            "relative flex w-full flex-1 select-none items-center overflow-hidden rounded-xl bg-muted/40 touch-pan-y",
            isDragging ? "cursor-grabbing" : hasMultiple ? "cursor-grab" : "cursor-default"
          )}
        >
          <div
            onTransitionEnd={(e) => {
              if (e.target === e.currentTarget && e.propertyName === "transform") {
                commitSnap(snapDirection);
              }
            }}
            style={{
              transform: trackTransform,
              transition:
                snapDirection !== null
                  ? "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)"
                  : "none",
            }}
            className="flex h-full w-full will-change-transform"
          >
            {hasMultiple ? (
              <>
                <div className="flex h-[48dvh] max-h-[56vh] w-full shrink-0 items-center justify-center px-1 sm:h-[54dvh]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={gallery[prevIndex]}
                    alt={`${model.name} ${prevIndex + 1}`}
                    draggable={false}
                    decoding="async"
                    className="pointer-events-none max-h-full w-auto rounded-lg object-contain"
                  />
                </div>
                <div className="flex h-[48dvh] max-h-[56vh] w-full shrink-0 items-center justify-center px-1 sm:h-[54dvh]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={gallery[index]}
                    alt={`${model.name} ${index + 1}`}
                    draggable={false}
                    decoding="async"
                    className="pointer-events-none max-h-full w-auto rounded-lg object-contain"
                  />
                </div>
                <div className="flex h-[48dvh] max-h-[56vh] w-full shrink-0 items-center justify-center px-1 sm:h-[54dvh]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={gallery[nextIndex]}
                    alt={`${model.name} ${nextIndex + 1}`}
                    draggable={false}
                    decoding="async"
                    className="pointer-events-none max-h-full w-auto rounded-lg object-contain"
                  />
                </div>
              </>
            ) : (
              <div className="flex h-[48dvh] max-h-[56vh] w-full shrink-0 items-center justify-center px-1 sm:h-[54dvh]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={gallery[0]}
                  alt={model.name}
                  draggable={false}
                  decoding="async"
                  className="pointer-events-none max-h-full w-auto rounded-lg object-contain"
                />
              </div>
            )}
          </div>

          {hasMultiple && (
            <>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => triggerStepSlide("prev")}
                aria-label="Ảnh trước"
                className="absolute left-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-border/80 bg-white/95 text-foreground shadow-sm hover:bg-white hover:text-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE] cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => triggerStepSlide("next")}
                aria-label="Ảnh tiếp theo"
                className="absolute right-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-border/80 bg-white/95 text-foreground shadow-sm hover:bg-white hover:text-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE] cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {/* Khung ghi chú Set up đèn cho tấm ảnh đang xem */}
        <div className="mt-2.5 rounded-xl border border-border bg-muted/25 p-2.5 sm:p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
              <span>Set up đèn & Thông số chụp (Ảnh #{index + 1})</span>
            </div>

            {!isEditingNote && (
              <div className="flex items-center gap-1.5">
                {currentNote && (
                  <button
                    type="button"
                    onClick={() => void handleCopyNote()}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:border-[#0297DE] hover:text-[#0297DE] cursor-pointer"
                  >
                    {copiedNote ? (
                      <Check className="h-3 w-3 text-emerald-600" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>Chép</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={startEditNote}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0297DE] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0297DE]/90 cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                  <span>{currentNote ? "Sửa note" : "+ Thêm note đèn"}</span>
                </button>
              </div>
            )}
          </div>

          {isEditingNote ? (
            <div className="mt-2 space-y-2">
              <textarea
                rows={3}
                autoFocus
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                    e.preventDefault();
                    void handleSaveNote();
                  }
                }}
                placeholder="VD: Key light: Godox AD600 + Octabox 120cm góc 45° trái (công suất 1/4) | Fill: Hắt sáng bạc phải | Rim light: Đèn tóc sau | Camera: 85mm f/2.8, ISO 100, 1/160s"
                className="flex w-full rounded-lg border border-input bg-white px-2.5 py-2 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted-foreground">
                  Mẹo: Bấm Ctrl + Enter để lưu nhanh
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isSavingNote}
                    onClick={() => setIsEditingNote(false)}
                    className="h-7 bg-white px-2.5 text-xs"
                  >
                    {vi.common.cancel}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isSavingNote}
                    onClick={() => void handleSaveNote()}
                    className="h-7 bg-[#0297DE] px-3 text-xs text-white hover:bg-[#0297DE]/90"
                  >
                    {isSavingNote ? vi.common.saving : "Lưu note đèn"}
                  </Button>
                </div>
              </div>
            </div>
          ) : currentNote ? (
            <p className="mt-1.5 max-h-20 overflow-y-auto whitespace-pre-line rounded-lg border border-[#0297DE]/20 bg-white px-2.5 py-2 text-xs leading-relaxed text-foreground">
              {currentNote}
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              Chưa có ghi chú set up đèn cho tấm ảnh này. Bấm{" "}
              <button
                type="button"
                onClick={startEditNote}
                className="font-semibold text-[#0297DE] hover:underline cursor-pointer"
              >
                + Thêm note đèn
              </button>{" "}
              để lưu công thức ánh sáng.
            </p>
          )}
        </div>

        {/* Thanh chấm chỉ báo vị trí ảnh */}
        {hasMultiple && (
          <div className="mt-2 flex items-center justify-center gap-1.5 overflow-x-auto py-1">
            {gallery.map((url, dotIdx) => {
              const active = dotIdx === index;
              const hasNote = Boolean(localNotes[url]);
              return (
                <button
                  key={dotIdx}
                  type="button"
                  onClick={() => {
                    if (snapDirection === null) {
                      goToIndex(dotIdx);
                    }
                  }}
                  title={hasNote ? `Ảnh ${dotIdx + 1} (Có note đèn)` : `Ảnh ${dotIdx + 1}`}
                  aria-label={`Xem ảnh ${dotIdx + 1}`}
                  className={cn(
                    "h-2 rounded-full transition-all cursor-pointer",
                    active
                      ? "w-5 bg-[#0297DE]"
                      : hasNote
                      ? "w-2 bg-amber-400 hover:bg-amber-500"
                      : "w-2 bg-border hover:bg-[#0297DE]/50"
                  )}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface ModelGridCardProps {
  model: StudioModelItem;
  priority: boolean;
  isChecked: boolean;
  isPending: boolean;
  copiedPhoneId: string | null;
  onOpenDetail: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onOpenLightbox: (model: StudioModelItem, index: number) => void;
  onOpenEdit: (model: StudioModelItem) => void;
  onDelete: (model: StudioModelItem) => void;
  onCopyPhone: (model: StudioModelItem) => void;
}

const ModelGridCard = memo(function ModelGridCard({
  model,
  priority,
  isChecked,
  isPending,
  copiedPhoneId,
  onOpenDetail,
  onToggleSelect,
  onOpenLightbox,
  onOpenEdit,
  onDelete,
  onCopyPhone,
}: ModelGridCardProps) {
  const modelPhotos = useMemo(() => getModelPhotos(model), [model]);
  const cover = modelPhotos[0];
  const notedCount = useMemo(
    () => modelPhotos.filter((u) => Boolean(model.photo_notes?.[u])).length,
    [model.photo_notes, modelPhotos]
  );

  return (
    <Card
      onClick={() => onOpenDetail(model.id)}
      className={cn(
        "group cursor-pointer gap-0 overflow-hidden rounded-2xl border bg-white py-0 transition-colors hover:border-[#0297DE]/60",
        isChecked ? "border-[#0297DE] ring-2 ring-[#0297DE]/20" : "border-border"
      )}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-accent/40">
        {cover ? (
          <ModelPortraitImage
            src={cover}
            alt={model.name}
            priority={priority}
            className="group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImagePlus className="h-8 w-8 text-[#0297DE]/50" />
            <span className="text-xs">Chưa có ảnh mẫu</span>
          </div>
        )}

        <div onClick={(e) => e.stopPropagation()} className="absolute left-2.5 top-2.5 z-20">
          <input
            type="checkbox"
            checked={isChecked}
            onChange={() => onToggleSelect(model.id)}
            aria-label={`Chọn ${model.name}`}
            className="h-4 w-4 rounded border-border accent-[#0297DE] shadow-2xs cursor-pointer"
          />
        </div>

        {notedCount > 0 && (
          <span
            title={`Có ${notedCount} ảnh đã ghi chú set up đèn`}
            className="absolute bottom-2.5 left-2.5 z-20 inline-flex items-center gap-1 rounded-full bg-amber-500/90 px-2 py-0.5 text-[10px] font-bold tabular-nums text-white backdrop-blur-2xs"
          >
            <Lightbulb className="h-2.5 w-2.5" />
            {notedCount}
          </span>
        )}

        {modelPhotos.length > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenLightbox(model, 0);
            }}
            className="absolute bottom-2.5 right-2.5 z-20 rounded-full bg-black/65 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-white backdrop-blur-2xs hover:bg-black/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            {vi.models.card.photoCount(modelPhotos.length)}
          </button>
        )}

        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-2.5 top-2.5 z-20 flex items-center gap-1 rounded-xl border border-border/60 bg-white/95 p-1 shadow-xs backdrop-blur-2xs transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
        >
          <button
            type="button"
            onClick={() => onOpenDetail(model.id)}
            title={vi.models.card.viewDetail}
            aria-label={vi.models.card.viewDetail}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onOpenEdit(model)}
            title={vi.common.edit}
            aria-label={vi.common.edit}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => onDelete(model)}
            title={vi.common.delete}
            aria-label={vi.common.delete}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <CardContent className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate text-base font-bold text-foreground group-hover:text-[#0297DE]">
            {model.name}
          </h3>
          {model.social_link && (
            <a
              href={model.social_link}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-accent px-2 py-0.5 text-[11px] font-semibold text-[#0297DE] hover:underline"
            >
              <span>{vi.models.card.openProfile}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {model.phone && (
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium tabular-nums text-muted-foreground">
              <Phone className="h-3.5 w-3.5 text-[#0297DE]" />
              <span>{model.phone}</span>
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCopyPhone(model);
              }}
              aria-label={vi.models.detail.copyPhoneBtn}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
            >
              {copiedPhoneId === model.id ? (
                <Check className="h-3 w-3 text-emerald-600" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
          </div>
        )}

        {model.styles.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {model.styles.map((st) => (
              <Badge
                key={st}
                variant="outline"
                className="border-[#0297DE]/30 bg-accent/60 text-[11px] font-semibold text-[#0297DE]"
              >
                {st}
              </Badge>
            ))}
          </div>
        )}

        {model.notes && (
          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {model.notes}
          </p>
        )}
      </CardContent>
    </Card>
  );
});

export function ModelsClient({
  initialModels,
  initialStyles = [],
  tableMissing = false,
  stylesTableMissing = false,
}: {
  initialModels: StudioModelItem[];
  initialStyles?: StudioModelStyleItem[];
  tableMissing?: boolean;
  stylesTableMissing?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const quickDetailFileRef = useRef<HTMLInputElement>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [sortBy, setSortBy] = useState<SortKey>("newest");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [selectedStyle, setSelectedStyle] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_BATCH_SIZE);

  // Form Create / Edit / Duplicate states
  const [showForm, setShowForm] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit" | "duplicate">("create");
  const [editingModel, setEditingModel] = useState<StudioModelItem | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [socialLink, setSocialLink] = useState("");
  const [styles, setStyles] = useState<string[]>([]);
  const [customStyle, setCustomStyle] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoNotes, setPhotoNotes] = useState<Record<string, string>>({});
  const [activeNotePhotoUrl, setActiveNotePhotoUrl] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [notes, setNotes] = useState("");

  // Style Manager CRUD Modal states
  const [showStyleManager, setShowStyleManager] = useState(false);
  const [newStyleName, setNewStyleName] = useState("");
  const [editingStyleId, setEditingStyleId] = useState<string | null>(null);
  const [editingStyleName, setEditingStyleName] = useState("");

  // Detail Modal & Lightbox states
  const [detailModelId, setDetailModelId] = useState<string | null>(null);
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{
    model: StudioModelItem;
    index: number;
  } | null>(null);

  const detailModel = useMemo(
    () => (detailModelId ? (initialModels.find((m) => m.id === detailModelId) ?? null) : null),
    [detailModelId, initialModels]
  );

  const { availableStyles, styleCounts } = useMemo(() => {
    const orderedNames: string[] = [];
    const seen = new Set<string>();

    const baseList =
      initialStyles.length > 0
        ? initialStyles.map((s) => s.name)
        : [...vi.models.presetStyles];

    for (const sName of baseList) {
      const clean = sName.trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        orderedNames.push(clean);
      }
    }

    const counts: Record<string, number> = { all: initialModels.length };
    for (const m of initialModels) {
      for (const st of m.styles) {
        const clean = st.trim();
        if (!clean) continue;
        if (!seen.has(clean)) {
          seen.add(clean);
          orderedNames.push(clean);
        }
        counts[clean] = (counts[clean] ?? 0) + 1;
      }
    }
    return { availableStyles: orderedNames, styleCounts: counts };
  }, [initialModels, initialStyles]);

  const activeSelectedStyle =
    selectedStyle === "all" || availableStyles.includes(selectedStyle)
      ? selectedStyle
      : "all";

  const filteredModels = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const list = initialModels.filter((m) => {
      if (activeSelectedStyle !== "all" && !m.styles.includes(activeSelectedStyle)) {
        return false;
      }
      if (!q) return true;
      const matchesPhotoNote = Object.values(m.photo_notes ?? {}).some((n) =>
        n.toLowerCase().includes(q)
      );
      return (
        m.name.toLowerCase().includes(q) ||
        (m.phone ?? "").toLowerCase().includes(q) ||
        (m.notes ?? "").toLowerCase().includes(q) ||
        m.styles.some((s) => s.toLowerCase().includes(q)) ||
        matchesPhotoNote
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name_asc") {
        return a.name.localeCompare(b.name, "vi");
      }
      if (sortBy === "most_photos") {
        return getModelPhotos(b).length - getModelPhotos(a).length;
      }
      if (sortBy === "updated") {
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [initialModels, deferredSearch, activeSelectedStyle, sortBy]);

  const visibleModels = useMemo(
    () => filteredModels.slice(0, visibleCount),
    [filteredModels, visibleCount]
  );

  useEffect(() => {
    const target = loadMoreRef.current;
    if (!target || visibleCount >= filteredModels.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(filteredModels.length, prev + PAGE_BATCH_SIZE));
        }
      },
      { rootMargin: "320px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [filteredModels.length, visibleCount]);

  const resetForm = () => {
    setName("");
    setPhone("");
    setSocialLink("");
    setStyles([]);
    setCustomStyle("");
    setPhotos([]);
    setPhotoNotes({});
    setActiveNotePhotoUrl(null);
    setUrlInput("");
    setNotes("");
    setEditingModel(null);
    setFormMode("create");
  };

  const openCreateForm = () => {
    resetForm();
    setFormMode("create");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openEditForm = useCallback((m: StudioModelItem) => {
    setDetailModelId(null);
    setEditingModel(m);
    setFormMode("edit");
    setName(m.name);
    setPhone(m.phone ?? "");
    setSocialLink(m.social_link ?? "");
    setStyles(m.styles ?? []);
    setCustomStyle("");
    setPhotos(getModelPhotos(m));
    setPhotoNotes(m.photo_notes ?? {});
    setActiveNotePhotoUrl(null);
    setUrlInput("");
    setNotes(m.notes ?? "");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const openDuplicateForm = (m: StudioModelItem) => {
    setDetailModelId(null);
    setEditingModel(null);
    setFormMode("duplicate");
    setName(`${m.name} (Bản sao)`);
    setPhone(m.phone ?? "");
    setSocialLink(m.social_link ?? "");
    setStyles(m.styles ?? []);
    setCustomStyle("");
    setPhotos(getModelPhotos(m));
    setPhotoNotes(m.photo_notes ?? {});
    setActiveNotePhotoUrl(null);
    setUrlInput("");
    setNotes(m.notes ?? "");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleStyleTag = (tag: string) => {
    setStyles((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomStyle = () => {
    const trimmed = customStyle.trim();
    if (!trimmed) return;
    if (!styles.includes(trimmed)) {
      setStyles((prev) => [...prev, trimmed]);
    }
    setCustomStyle("");
  };

  const handleAddPhotoUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!photos.includes(trimmed)) {
      setPhotos((prev) => [...prev, trimmed]);
    }
    setUrlInput("");
  };

  const uploadFilesToStorage = async (files: File[]): Promise<string[]> => {
    const imageFiles = files.filter((f) => f.type.startsWith("image/"));
    if (imageFiles.length === 0) return [];

    const optimizedFiles = await compressImageFiles(imageFiles, {
      maxDimension: 1400,
      quality: 0.84,
    });

    const supabase = createClient();
    const uploadedUrls: string[] = [];

    for (const file of optimizedFiles) {
      const ext = file.name.split(".").pop()?.toLowerCase() || "webp";
      const filePath = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("models")
        .upload(filePath, file, {
          cacheControl: "31536000",
          contentType: file.type || "image/webp",
          upsert: false,
        });

      if (uploadErr) {
        throw uploadErr;
      }

      const { data: pub } = supabase.storage.from("models").getPublicUrl(filePath);
      if (pub?.publicUrl) {
        uploadedUrls.push(pub.publicUrl);
      }
    }

    return uploadedUrls;
  };

  const handleFormFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setIsUploading(true);
    try {
      const urls = await uploadFilesToStorage(files);
      if (urls.length > 0) {
        setPhotos((prev) => Array.from(new Set([...prev, ...urls])));
        toast.success(vi.models.uploadSuccessToast(urls.length));
      }
    } catch {
      toast.error(vi.models.uploadErrorToast);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleQuickDetailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!detailModel || files.length === 0) return;

    setIsUploading(true);
    try {
      const urls = await uploadFilesToStorage(files);
      if (urls.length > 0) {
        const res = await appendModelPhotosAction(detailModel.id, urls);
        if (!res.ok) {
          toast.error(res.message);
        } else {
          toast.success(vi.models.uploadSuccessToast(urls.length));
          router.refresh();
        }
      }
    } catch {
      toast.error(vi.models.uploadErrorToast);
    } finally {
      setIsUploading(false);
      if (quickDetailFileRef.current) quickDetailFileRef.current.value = "";
    }
  };

  const makeCoverPhoto = (idx: number) => {
    if (idx <= 0 || idx >= photos.length) return;
    setPhotos((prev) => {
      const target = prev[idx];
      return [target, ...prev.filter((_, i) => i !== idx)];
    });
  };

  const movePhoto = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= photos.length) return;
    setPhotos((prev) => {
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[targetIdx];
      next[targetIdx] = temp;
      return next;
    });
  };

  const removePhoto = (idx: number) => {
    const removedUrl = photos[idx];
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
    if (removedUrl) {
      setPhotoNotes((prev) => {
        const next = { ...prev };
        delete next[removedUrl];
        return next;
      });
      if (activeNotePhotoUrl === removedUrl) {
        setActiveNotePhotoUrl(null);
      }
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Vui lòng nhập tên bạn mẫu");
      return;
    }

    startTransition(async () => {
      const payload = {
        name,
        avatar_url: photos[0] ?? "",
        gallery_urls: photos,
        phone,
        social_link: socialLink,
        styles,
        notes,
        photo_notes: photoNotes,
      };

      const res =
        formMode === "edit" && editingModel
          ? await updateModelAction(editingModel.id, payload)
          : await createModelAction(payload);

      if (!res.ok) {
        toast.error(res.message);
        return;
      }

      toast.success(
        formMode === "edit" ? vi.models.updatedToast : vi.models.createdToast
      );
      setShowForm(false);
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = useCallback(
    async (m: StudioModelItem) => {
      const confirmed = await confirm({
        title: vi.models.deleteTitle,
        description: vi.models.deleteDesc(m.name),
        confirmText: vi.models.deleteConfirmBtn,
        variant: "destructive",
      });
      if (!confirmed) return;

      startTransition(async () => {
        const res = await deleteModelAction(m.id);
        if (!res.ok) {
          toast.error(res.message);
        } else {
          setDetailModelId((prev) => (prev === m.id ? null : prev));
          setSelectedIds((prev) => prev.filter((id) => id !== m.id));
          toast.success(vi.models.deletedToast);
          router.refresh();
        }
      });
    },
    [confirm, router, toast]
  );

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    const confirmed = await confirm({
      title: vi.models.bulk.deleteTitle(count),
      description: vi.models.bulk.deleteDesc(count),
      confirmText: vi.models.bulk.deleteSelectedBtn,
      variant: "destructive",
    });
    if (!confirmed) return;

    startTransition(async () => {
      const res = await bulkDeleteModelsAction(selectedIds);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        setSelectedIds([]);
        toast.success(vi.models.bulk.deletedToast(count));
        router.refresh();
      }
    });
  };

  const handleCreateStyle = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newStyleName.trim();
    if (!trimmed) return;

    startTransition(async () => {
      const res = await createModelStyleAction(trimmed);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      setNewStyleName("");
      toast.success(vi.models.styleManager.createdToast);
      router.refresh();
    });
  };

  const handleSaveEditStyle = (item: StudioModelStyleItem) => {
    const trimmed = editingStyleName.trim();
    if (!trimmed) return;
    if (trimmed === item.name) {
      setEditingStyleId(null);
      return;
    }

    startTransition(async () => {
      const res = await updateModelStyleAction(item.id, item.name, trimmed);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      if (selectedStyle === item.name) {
        setSelectedStyle(trimmed);
      }
      setEditingStyleId(null);
      toast.success(vi.models.styleManager.updatedToast);
      router.refresh();
    });
  };

  const handleDeleteStyle = async (item: StudioModelStyleItem) => {
    const usageCount = styleCounts[item.name] ?? 0;
    const confirmed = await confirm({
      title: vi.models.styleManager.deleteTitle,
      description: vi.models.styleManager.deleteDesc(item.name, usageCount),
      confirmText: vi.models.styleManager.deleteConfirmBtn,
      variant: "destructive",
    });
    if (!confirmed) return;

    startTransition(async () => {
      const res = await deleteModelStyleAction(item.id, item.name);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      if (selectedStyle === item.name) {
        setSelectedStyle("all");
      }
      toast.success(vi.models.styleManager.deletedToast);
      router.refresh();
    });
  };

  const handleMoveStyleOrder = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= initialStyles.length) return;

    const reordered = [...initialStyles];
    const temp = reordered[index];
    reordered[index] = reordered[targetIdx];
    reordered[targetIdx] = temp;

    startTransition(async () => {
      const res = await reorderModelStylesAction(reordered.map((s) => s.id));
      if (!res.ok) {
        toast.error(res.message);
      } else {
        router.refresh();
      }
    });
  };

  const toggleSelectOne = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const toggleSelectAllFiltered = () => {
    const filteredIds = filteredModels.map((m) => m.id);
    const allSelected =
      filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleCopyPhone = useCallback(
    async (model: StudioModelItem) => {
      if (!model.phone) return;
      try {
        await navigator.clipboard.writeText(model.phone);
        setCopiedPhoneId(model.id);
        toast.success(vi.models.detail.copiedPhoneToast);
        setTimeout(() => setCopiedPhoneId(null), 2000);
      } catch {
        // Ignore clipboard fallback
      }
    },
    [toast]
  );

  const handleOpenLightbox = useCallback((model: StudioModelItem, index: number) => {
    setLightbox({ model, index });
  }, []);

  const handleLightboxNoteUpdated = useCallback(
    (modelId: string, photoUrl: string, note: string) => {
      setLightbox((prev) => {
        if (!prev || prev.model.id !== modelId) return prev;
        const nextNotes = { ...(prev.model.photo_notes ?? {}) };
        if (note) {
          nextNotes[photoUrl] = note;
        } else {
          delete nextNotes[photoUrl];
        }
        return {
          ...prev,
          model: {
            ...prev.model,
            photo_notes: nextNotes,
          },
        };
      });
    },
    []
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const activeNotePhotoIndex = activeNotePhotoUrl ? photos.indexOf(activeNotePhotoUrl) : -1;

  return (
    <div className="space-y-6">
      {tableMissing && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 sm:text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>{vi.models.tableMissingNotice}</p>
        </div>
      )}

      {/* Header trang */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {vi.models.title}
            </h1>
            <Badge className="rounded-full bg-accent px-3 py-0.5 text-xs font-bold tabular-nums text-[#0297DE]">
              {vi.models.totalBadge(initialModels.length)}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {vi.models.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowStyleManager(true)}
            className="h-10 rounded-xl border-border bg-white px-3.5 text-xs font-semibold text-foreground hover:border-[#0297DE] hover:bg-accent hover:text-[#0297DE] sm:text-sm"
          >
            <SlidersHorizontal className="mr-1.5 h-4 w-4 text-[#0297DE]" />
            {vi.models.styleManager.manageBtn}
          </Button>

          <div className="inline-flex items-center rounded-xl border border-border bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                viewMode === "grid"
                  ? "bg-[#0297DE] text-white"
                  : "text-muted-foreground hover:text-[#0297DE]"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>{vi.models.viewMode.grid}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                viewMode === "table"
                  ? "bg-[#0297DE] text-white"
                  : "text-muted-foreground hover:text-[#0297DE]"
              )}
            >
              <List className="h-3.5 w-3.5" />
              <span>{vi.models.viewMode.table}</span>
            </button>
          </div>

          <Button
            type="button"
            onClick={openCreateForm}
            className="h-10 rounded-xl bg-[#0297DE] px-4 text-xs font-semibold text-white hover:bg-[#0297DE]/90 sm:text-sm"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            {vi.models.addBtn}
          </Button>
        </div>
      </div>

      {/* Form Thêm / Sửa / Nhân bản thông tin bạn mẫu */}
      {showForm && (
        <Card className="rounded-2xl border-[#0297DE]/40 bg-white">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-bold text-foreground">
                {formMode === "edit"
                  ? vi.models.editTitle
                  : formMode === "duplicate"
                  ? vi.models.duplicateTitle
                  : vi.models.addTitle}
              </CardTitle>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
                aria-label={vi.common.cancel}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="model_name">{vi.models.fields.name} *</Label>
                  <Input
                    id="model_name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={vi.models.fields.namePlaceholder}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="model_phone">{vi.models.fields.phone}</Label>
                  <Input
                    id="model_phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={vi.models.fields.phonePlaceholder}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="model_social">{vi.models.fields.socialLink}</Label>
                  <Input
                    id="model_social"
                    value={socialLink}
                    onChange={(e) => setSocialLink(e.target.value)}
                    placeholder={vi.models.fields.socialLinkPlaceholder}
                  />
                </div>
              </div>

              {/* Khu vực tải ảnh & quản lý thứ tự + note set up đèn từng ảnh */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label>{vi.models.fields.photos}</Label>
                  {photos.length > 0 && (
                    <span className="text-[11px] text-muted-foreground">
                      Bấm nút <strong className="text-foreground">Note đèn</strong> trên từng ảnh để ghi công thức ánh sáng
                    </span>
                  )}
                </div>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFiles(true);
                  }}
                  onDragLeave={() => setIsDraggingFiles(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingFiles(false);
                    const droppedFiles = Array.from(e.dataTransfer.files ?? []);
                    void handleFormFiles(droppedFiles);
                  }}
                  className={cn(
                    "flex flex-col gap-2.5 rounded-xl border-2 border-dashed p-3 transition-colors sm:flex-row",
                    isDraggingFiles
                      ? "border-[#0297DE] bg-accent/60"
                      : "border-border bg-muted/20"
                  )}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => void handleFormFiles(Array.from(e.target.files ?? []))}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="shrink-0 border-[#0297DE]/50 bg-white text-[#0297DE] hover:bg-accent"
                  >
                    <Upload className="mr-1.5 h-4 w-4" />
                    {isUploading ? vi.models.fields.uploadingText : vi.models.fields.uploadBtn}
                  </Button>

                  <div className="flex flex-1 gap-2">
                    <Input
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddPhotoUrl();
                        }
                      }}
                      placeholder={vi.models.fields.imageUrlPlaceholder}
                      className="bg-white"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleAddPhotoUrl}
                      className="shrink-0 bg-white"
                    >
                      {vi.models.fields.addUrlBtn}
                    </Button>
                  </div>
                </div>

                {photos.length > 0 && (
                  <>
                    <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4 md:grid-cols-6">
                      {photos.map((url, idx) => {
                        const hasNote = Boolean(photoNotes[url]?.trim());
                        const isEditingThisNote = activeNotePhotoUrl === url;
                        return (
                          <div
                            key={`${url}-${idx}`}
                            className={cn(
                              "group relative aspect-[3/4] overflow-hidden rounded-xl border bg-muted",
                              isEditingThisNote
                                ? "border-[#0297DE] ring-2 ring-[#0297DE]/30"
                                : "border-border"
                            )}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={url}
                              alt={`${name || "Mẫu"} ${idx + 1}`}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover"
                            />

                            {idx === 0 ? (
                              <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-[#0297DE] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                <Star className="h-2.5 w-2.5 fill-white" />
                                {vi.models.fields.coverBadge}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => makeCoverPhoto(idx)}
                                className="absolute left-1.5 top-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white transition-opacity sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
                              >
                                {vi.models.fields.setCoverBtn}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => removePhoto(idx)}
                              aria-label={vi.common.delete}
                              className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white hover:bg-destructive cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>

                            {/* Nút mở nhanh note set up đèn cho từng ảnh */}
                            <button
                              type="button"
                              onClick={() =>
                                setActiveNotePhotoUrl((prev) => (prev === url ? null : url))
                              }
                              className={cn(
                                "absolute left-1.5 bottom-8 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold shadow-2xs cursor-pointer",
                                hasNote || isEditingThisNote
                                  ? "bg-amber-500 text-white"
                                  : "bg-black/70 text-white sm:opacity-0 sm:group-hover:opacity-100"
                              )}
                            >
                              <Lightbulb className="h-2.5 w-2.5" />
                              <span>{hasNote ? "Đã note đèn" : "Note đèn"}</span>
                            </button>

                            {photos.length > 1 && (
                              <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => movePhoto(idx, -1)}
                                  aria-label={vi.models.fields.moveLeftAria}
                                  className="flex h-6 w-6 items-center justify-center rounded-md bg-black/70 text-white disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowLeft className="h-3 w-3" />
                                </button>
                                <span className="rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
                                  #{idx + 1}
                                </span>
                                <button
                                  type="button"
                                  disabled={idx === photos.length - 1}
                                  onClick={() => movePhoto(idx, 1)}
                                  aria-label={vi.models.fields.moveRightAria}
                                  className="flex h-6 w-6 items-center justify-center rounded-md bg-black/70 text-white disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {activeNotePhotoUrl && activeNotePhotoIndex !== -1 && (
                      <div className="rounded-xl border border-[#0297DE]/40 bg-accent/40 p-3">
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
                            <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                            <span>
                              Ghi chú set up đèn cho Ảnh #{activeNotePhotoIndex + 1}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setActiveNotePhotoUrl(null)}
                            className="text-xs font-semibold text-[#0297DE] hover:underline cursor-pointer"
                          >
                            Xong
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={photoNotes[activeNotePhotoUrl] ?? ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPhotoNotes((prev) => ({
                              ...prev,
                              [activeNotePhotoUrl]: val,
                            }));
                          }}
                          placeholder="VD: Key light: Godox AD600 + Octabox 120cm góc 45° trái (1/4) | Fill: Hắt sáng phải | Camera: 85mm f/2.8, ISO 100"
                          className="flex w-full rounded-lg border border-input bg-white px-3 py-2 text-xs placeholder:text-muted-foreground focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Chọn thẻ phong cách */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>{vi.models.fields.styles}</Label>
                  <button
                    type="button"
                    onClick={() => setShowStyleManager(true)}
                    className="text-xs font-semibold text-[#0297DE] hover:underline cursor-pointer"
                  >
                    + {vi.models.styleManager.manageBtn}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availableStyles.map((tag) => {
                    const active = styles.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleStyleTag(tag)}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer",
                          active
                            ? "border-[#0297DE] bg-[#0297DE] text-white"
                            : "border-border bg-white text-muted-foreground hover:border-[#0297DE] hover:text-[#0297DE]"
                        )}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>

                <div className="flex max-w-sm gap-2 pt-1">
                  <Input
                    value={customStyle}
                    onChange={(e) => setCustomStyle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCustomStyle();
                      }
                    }}
                    placeholder={vi.models.fields.customStylePlaceholder}
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAddCustomStyle}
                    aria-label={vi.common.add}
                    className="h-8 px-2.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {/* Ghi chú */}
              <div className="space-y-1.5">
                <Label htmlFor="model_notes">{vi.models.fields.notes}</Label>
                <textarea
                  id="model_notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={vi.models.fields.notesPlaceholder}
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20"
                />
              </div>

              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={isPending || isUploading}
                  className="bg-[#0297DE] text-white hover:bg-[#0297DE]/90"
                >
                  {isPending ? vi.common.saving : vi.common.save}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                >
                  {vi.common.cancel}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Thanh hành động hàng loạt khi có mẫu được tick chọn */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0297DE]/40 bg-accent/70 px-4 py-2.5">
          <span className="text-xs font-bold text-[#0297DE] sm:text-sm">
            {vi.models.bulk.selectedCount(selectedIds.length)}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSelectedIds([])}
              className="h-8 bg-white text-xs"
            >
              {vi.models.bulk.clearSelectionBtn}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={isPending}
              onClick={handleBulkDelete}
              className="h-8 text-xs"
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              {vi.models.bulk.deleteSelectedBtn}
            </Button>
          </div>
        </div>
      )}

      {/* Thanh tìm kiếm, Sắp xếp & Bộ lọc phong cách nhanh */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setSelectedStyle("all");
              setVisibleCount(PAGE_BATCH_SIZE);
            }}
            className={cn(
              "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer",
              activeSelectedStyle === "all"
                ? "border-[#0297DE] bg-[#0297DE] text-white"
                : "border-border bg-white text-foreground hover:border-[#0297DE] hover:text-[#0297DE]"
            )}
          >
            <span>{vi.models.allStyles}</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                activeSelectedStyle === "all"
                  ? "bg-white text-[#0297DE]"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {styleCounts.all ?? 0}
            </span>
          </button>

          {availableStyles.map((st) => {
            const active = activeSelectedStyle === st;
            const count = styleCounts[st] ?? 0;
            return (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setSelectedStyle(st);
                  setVisibleCount(PAGE_BATCH_SIZE);
                }}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer",
                  active
                    ? "border-[#0297DE] bg-[#0297DE] text-white"
                    : "border-border bg-white text-foreground hover:border-[#0297DE] hover:text-[#0297DE]"
                )}
              >
                <span>{st}</span>
                {count > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums",
                      active
                        ? "bg-white text-[#0297DE]"
                        : "bg-accent text-[#0297DE]"
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowStyleManager(true)}
            title={vi.models.styleManager.manageBtn}
            aria-label={vi.models.styleManager.manageBtn}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-dashed border-[#0297DE]/60 bg-white text-[#0297DE] hover:bg-accent cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sắp xếp danh sách mẫu"
            wrapperClassName="w-full sm:w-auto"
            className="text-xs font-semibold sm:text-sm"
          >
            <option value="newest">{vi.models.sort.newest}</option>
            <option value="updated">{vi.models.sort.updated}</option>
            <option value="name_asc">{vi.models.sort.nameAsc}</option>
            <option value="most_photos">{vi.models.sort.mostPhotos}</option>
          </Select>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={vi.models.searchPlaceholder}
              className="h-10 rounded-xl border-border bg-white pl-9 pr-9 text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label={vi.dateTimePicker.clearBtn}
                className="absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Nội dung chính: Empty / Grid View / Table View */}
      {filteredModels.length === 0 ? (
        <Card className="rounded-2xl border-border bg-white">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-[#0297DE]">
              <UsersRound className="h-6 w-6" />
            </div>
            <p className="max-w-md text-sm text-muted-foreground">
              {initialModels.length === 0 ? vi.models.empty : vi.models.emptyFiltered}
            </p>
            {initialModels.length === 0 ? (
              <Button
                type="button"
                onClick={openCreateForm}
                className="mt-1 rounded-xl bg-[#0297DE] text-xs font-semibold text-white hover:bg-[#0297DE]/90"
              >
                <Plus className="mr-1.5 h-4 w-4" />
                {vi.models.addBtn}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setSelectedStyle("all");
                }}
                className="mt-1 rounded-xl bg-white text-xs font-semibold"
              >
                Đặt lại bộ lọc
              </Button>
            )}
          </CardContent>
        </Card>
      ) : viewMode === "grid" ? (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {visibleModels.map((model, idx) => (
              <ModelGridCard
                key={model.id}
                model={model}
                priority={idx < 4}
                isChecked={selectedSet.has(model.id)}
                isPending={isPending}
                copiedPhoneId={copiedPhoneId}
                onOpenDetail={setDetailModelId}
                onToggleSelect={toggleSelectOne}
                onOpenLightbox={handleOpenLightbox}
                onOpenEdit={openEditForm}
                onDelete={handleDelete}
                onCopyPhone={handleCopyPhone}
              />
            ))}
          </div>

          {visibleCount < filteredModels.length && (
            <div ref={loadMoreRef} className="flex justify-center pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setVisibleCount((prev) =>
                    Math.min(filteredModels.length, prev + PAGE_BATCH_SIZE)
                  )
                }
                className="rounded-xl bg-white text-xs font-semibold text-[#0297DE] hover:bg-accent"
              >
                Hiển thị thêm ({filteredModels.length - visibleCount} mẫu)
              </Button>
            </div>
          )}
        </>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-xs font-semibold text-muted-foreground">
                  <th className="w-10 px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={
                        filteredModels.length > 0 &&
                        filteredModels.every((m) => selectedSet.has(m.id))
                      }
                      onChange={toggleSelectAllFiltered}
                      aria-label={vi.models.table.colSelect}
                      className="h-4 w-4 rounded border-border accent-[#0297DE] cursor-pointer"
                    />
                  </th>
                  <th className="px-4 py-3.5">{vi.models.table.colModel}</th>
                  <th className="px-4 py-3.5">{vi.models.table.colContact}</th>
                  <th className="px-4 py-3.5">{vi.models.table.colStyles}</th>
                  <th className="px-4 py-3.5">{vi.models.table.colPhotos}</th>
                  <th className="px-4 py-3.5">{vi.models.table.colNotes}</th>
                  <th className="px-4 py-3.5 text-right">{vi.models.table.colActions}</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {visibleModels.map((model) => {
                  const modelPhotos = getModelPhotos(model);
                  const cover = modelPhotos[0];
                  const isChecked = selectedSet.has(model.id);

                  return (
                    <tr
                      key={model.id}
                      tabIndex={0}
                      onClick={() => setDetailModelId(model.id)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setDetailModelId(model.id);
                        }
                      }}
                      className="cursor-pointer transition-colors hover:bg-accent/35 focus-visible:bg-accent/35 focus-visible:outline-none"
                    >
                      <td onClick={(e) => e.stopPropagation()} className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOne(model.id)}
                          aria-label={`Chọn ${model.name}`}
                          className="h-4 w-4 rounded border-border accent-[#0297DE] cursor-pointer"
                        />
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-9 shrink-0 overflow-hidden rounded-lg border border-border bg-accent/40">
                            {cover ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={cover}
                                alt={model.name}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-[#0297DE]/50">
                                <ImagePlus className="h-4 w-4" />
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-foreground">{model.name}</p>
                            {model.social_link && (
                              <a
                                href={model.social_link}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0297DE] hover:underline"
                              >
                                <span>{vi.models.card.openProfile}</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 tabular-nums text-muted-foreground">
                        {model.phone || "—"}
                      </td>

                      <td className="px-4 py-3.5">
                        {model.styles.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {model.styles.map((st) => (
                              <Badge
                                key={st}
                                variant="outline"
                                className="border-[#0297DE]/30 bg-accent/60 text-[11px] font-semibold text-[#0297DE]"
                              >
                                {st}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 font-semibold tabular-nums text-foreground">
                        {vi.models.card.photoCount(modelPhotos.length)}
                      </td>

                      <td className="max-w-xs truncate px-4 py-3.5 text-xs text-muted-foreground">
                        {model.notes || "—"}
                      </td>

                      <td
                        onClick={(e) => e.stopPropagation()}
                        className="px-4 py-3.5 text-right"
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 hover:bg-accent hover:text-[#0297DE]"
                            onClick={() => setDetailModelId(model.id)}
                            title={vi.models.card.viewDetail}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 hover:bg-accent hover:text-[#0297DE]"
                            onClick={() => openEditForm(model)}
                            title={vi.common.edit}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 hover:bg-accent hover:text-[#0297DE]"
                            onClick={() => openDuplicateForm(model)}
                            title={vi.models.detail.duplicateBtn}
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            disabled={isPending}
                            className="h-8 w-8 hover:bg-destructive/10"
                            onClick={() => handleDelete(model)}
                            title={vi.common.delete}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL QUẢN LÝ DANH MỤC PHONG CÁCH */}
      {showStyleManager && (
        <div
          onClick={() => {
            setShowStyleManager(false);
            setEditingStyleId(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-2xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  {vi.models.styleManager.modalTitle}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {vi.models.styleManager.modalSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowStyleManager(false);
                  setEditingStyleId(null);
                }}
                aria-label={vi.common.cancel}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {stylesTableMissing && (
              <div className="mx-5 mt-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p>{vi.models.styleManager.tableMissingNotice}</p>
              </div>
            )}

            <form
              onSubmit={handleCreateStyle}
              className="flex items-center gap-2 border-b border-border bg-muted/20 px-5 py-3.5"
            >
              <Input
                value={newStyleName}
                onChange={(e) => setNewStyleName(e.target.value)}
                placeholder={vi.models.styleManager.newPlaceholder}
                disabled={isPending || stylesTableMissing}
                className="h-9 bg-white text-sm"
              />
              <Button
                type="submit"
                disabled={isPending || stylesTableMissing || !newStyleName.trim()}
                className="h-9 shrink-0 bg-[#0297DE] px-4 text-xs font-semibold text-white hover:bg-[#0297DE]/90"
              >
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                {vi.models.styleManager.addBtn}
              </Button>
            </form>

            <div className="flex-1 divide-y divide-border overflow-y-auto px-5 py-2">
              {initialStyles.length === 0 ? (
                <p className="py-10 text-center text-xs text-muted-foreground">
                  {vi.models.styleManager.empty}
                </p>
              ) : (
                initialStyles.map((item, idx) => {
                  const isEditingThis = editingStyleId === item.id;
                  const usageCount = styleCounts[item.name] ?? 0;

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      {isEditingThis ? (
                        <div className="flex flex-1 items-center gap-2">
                          <Input
                            value={editingStyleName}
                            onChange={(e) => setEditingStyleName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleSaveEditStyle(item);
                              } else if (e.key === "Escape") {
                                setEditingStyleId(null);
                              }
                            }}
                            autoFocus
                            className="h-8 text-sm"
                          />
                          <Button
                            type="button"
                            size="sm"
                            disabled={isPending || !editingStyleName.trim()}
                            onClick={() => handleSaveEditStyle(item)}
                            className="h-8 bg-[#0297DE] px-3 text-xs text-white hover:bg-[#0297DE]/90"
                          >
                            {vi.common.save}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingStyleId(null)}
                            className="h-8 px-2.5 text-xs"
                          >
                            {vi.common.cancel}
                          </Button>
                        </div>
                      ) : (
                        <>
                          <div className="flex min-w-0 items-center gap-2.5">
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                disabled={isPending || stylesTableMissing || idx === 0}
                                onClick={() => handleMoveStyleOrder(idx, -1)}
                                aria-label={vi.models.styleManager.moveUpAria}
                                className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-[#0297DE] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={
                                  isPending ||
                                  stylesTableMissing ||
                                  idx === initialStyles.length - 1
                                }
                                onClick={() => handleMoveStyleOrder(idx, 1)}
                                aria-label={vi.models.styleManager.moveDownAria}
                                className="flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-[#0297DE] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <span className="truncate text-sm font-semibold text-foreground">
                              {item.name}
                            </span>

                            <Badge
                              variant="outline"
                              className="shrink-0 border-[#0297DE]/30 bg-accent/50 text-[11px] font-semibold tabular-nums text-[#0297DE]"
                            >
                              {vi.models.styleManager.modelUsageCount(usageCount)}
                            </Badge>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              disabled={isPending || stylesTableMissing}
                              onClick={() => {
                                setEditingStyleId(item.id);
                                setEditingStyleName(item.name);
                              }}
                              aria-label={vi.common.edit}
                              className="h-8 w-8 hover:bg-accent hover:text-[#0297DE]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              disabled={isPending || stylesTableMissing}
                              onClick={() => void handleDeleteStyle(item)}
                              aria-label={vi.common.delete}
                              className="h-8 w-8 hover:bg-destructive/10"
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL XEM HỒ SƠ CHI TIẾT BẠN MẪU */}
      {detailModel && (() => {
        const gallery = getModelPhotos(detailModel);
        return (
          <div
            onClick={() => setDetailModelId(null)}
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4 backdrop-blur-2xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <div>
                  <p className="text-xs font-medium text-[#0297DE]">
                    {vi.models.detail.title}
                  </p>
                  <h2 className="text-xl font-bold text-foreground">{detailModel.name}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailModelId(null)}
                  aria-label={vi.common.cancel}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto p-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 rounded-xl border border-border bg-muted/25 p-3.5">
                    <p className="text-xs font-semibold text-muted-foreground">
                      {vi.models.detail.contactHeading}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-foreground">
                        <Phone className="h-4 w-4 text-[#0297DE]" />
                        {detailModel.phone || vi.models.detail.noPhone}
                      </span>
                      {detailModel.phone && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleCopyPhone(detailModel)}
                          className="h-7 bg-white px-2.5 text-xs"
                        >
                          {copiedPhoneId === detailModel.id ? (
                            <Check className="mr-1 h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="mr-1 h-3 w-3" />
                          )}
                          {vi.models.detail.copyPhoneBtn}
                        </Button>
                      )}
                    </div>

                    <div>
                      {detailModel.social_link ? (
                        <a
                          href={detailModel.social_link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0297DE] hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>{vi.models.detail.openProfile}</span>
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {vi.models.detail.noLink}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] tabular-nums text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {vi.models.detail.createdAtLabel} {formatDateVN(detailModel.created_at)}
                      </span>
                      <span>
                        {vi.models.detail.updatedAtLabel} {formatDateVN(detailModel.updated_at)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 rounded-xl border border-border bg-muted/25 p-3.5">
                    <p className="text-xs font-semibold text-muted-foreground">
                      {vi.models.detail.stylesHeading}
                    </p>
                    {detailModel.styles.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {detailModel.styles.map((st) => (
                          <Badge
                            key={st}
                            className="bg-[#0297DE] text-xs font-semibold text-white"
                          >
                            {st}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">{vi.models.detail.noStyles}</p>
                    )}

                    <div className="pt-2">
                      <p className="mb-1 text-xs font-semibold text-muted-foreground">
                        {vi.models.detail.notesHeading}
                      </p>
                      <p className="whitespace-pre-line text-xs leading-relaxed text-foreground">
                        {detailModel.notes || vi.models.detail.noNotes}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-muted-foreground">
                      {vi.models.detail.galleryHeading(gallery.length)} — Bấm vào ảnh để xem hoặc ghi chú set up đèn
                    </p>
                    <div>
                      <input
                        ref={quickDetailFileRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(e) => void handleQuickDetailUpload(e)}
                        className="hidden"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isUploading}
                        onClick={() => quickDetailFileRef.current?.click()}
                        className="h-8 border-[#0297DE]/40 text-xs font-semibold text-[#0297DE] hover:bg-accent"
                      >
                        <Upload className="mr-1.5 h-3.5 w-3.5" />
                        {isUploading
                          ? vi.models.fields.uploadingText
                          : vi.models.detail.quickAddPhotoBtn}
                      </Button>
                    </div>
                  </div>

                  {gallery.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {gallery.map((url, idx) => {
                        const photoNote = detailModel.photo_notes?.[url];
                        return (
                          <button
                            key={`${url}-${idx}`}
                            type="button"
                            onClick={() => setLightbox({ model: detailModel, index: idx })}
                            className="group relative aspect-[3/4] overflow-hidden rounded-xl border border-border bg-muted cursor-zoom-in text-left"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={url}
                              alt={`${detailModel.name} ${idx + 1}`}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none"
                            />
                            {idx === 0 && (
                              <span className="absolute left-1.5 top-1.5 rounded bg-[#0297DE] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                {vi.models.fields.coverBadge}
                              </span>
                            )}
                            {photoNote && (
                              <span
                                title={photoNote}
                                className="absolute inset-x-1.5 bottom-1.5 flex items-center gap-1 rounded-lg bg-black/75 px-2 py-1 text-[10px] font-medium text-white backdrop-blur-2xs"
                              >
                                <Lightbulb className="h-3 w-3 shrink-0 text-amber-400" />
                                <span className="truncate">{photoNote}</span>
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
                      Chưa có ảnh nào trong bộ sưu tập của bạn mẫu này.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/20 px-5 py-3.5">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isPending}
                  onClick={() => void handleDelete(detailModel)}
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                  {vi.models.detail.deleteBtn}
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openDuplicateForm(detailModel)}
                    className="bg-white"
                  >
                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                    {vi.models.detail.duplicateBtn}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => openEditForm(detailModel)}
                    className="bg-[#0297DE] text-white hover:bg-[#0297DE]/90"
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />
                    {vi.models.detail.editBtn}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* LIGHTBOX XEM PHÓNG TO ẢNH + NOTE SET UP ĐÈN TỪNG TẤM */}
      {lightbox && (
        <ModelPhotoLightbox
          key={`${lightbox.model.id}-${lightbox.index}`}
          model={lightbox.model}
          initialIndex={lightbox.index}
          onNoteUpdated={handleLightboxNoteUpdated}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}