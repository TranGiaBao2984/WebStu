"use client";
/* eslint-disable @next/next/no-img-element */

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpToLine,
  ExternalLink,
  FolderOpen,
  GripVertical,
  ImagePlus,
  Link2,
  Loader2,
  Pencil,
  FolderPlus,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from "lucide-react";
import {
  deletePortfolioAlbumAction,
  deletePortfolioPhotoAction,
  renamePortfolioAlbumAction,
  reorderPortfolioPhotosAction,
  savePortfolioAlbumLinkAction,
  savePortfolioPhotoAction,
  uploadPortfolioImageAction,
} from "@/features/portfolio/actions";
import type {
  MainGroup,
  PortfolioAlbumMeta,
  PortfolioPhoto,
} from "@/features/portfolio/types";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { vi } from "@/i18n/vi";

const GROUP_OPTIONS: MainGroup[] = ["Concept", "Ngoại cảnh"];

function extractOriginalFilename(url: string): string {
  try {
    const cleanUrl = url.split("?")[0];
    const segments = cleanUrl.split("/");
    const lastSegment = decodeURIComponent(segments[segments.length - 1] || "");
    const hyphenIdx = lastSegment.indexOf("-");
    if (hyphenIdx !== -1 && hyphenIdx <= 15) {
      return lastSegment.slice(hyphenIdx + 1);
    }
    return lastSegment || "image.jpg";
  } catch {
    return "image.jpg";
  }
}

function slugifyAlbum(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

async function compressImageIfNeeded(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  if (file.size <= 1.5 * 1024 * 1024 && file.type !== "image/png") {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 2200;
      let { width, height } = img;

      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const compressed = new File(
            [blob],
            file.name.replace(/\.[^/.]+$/, ".webp"),
            { type: "image/webp" }
          );
          resolve(compressed.size < file.size ? compressed : file);
        },
        "image/webp",
        0.86
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export function PortfolioClient({
  initialPhotos,
  initialAlbumMeta = [],
}: {
  initialPhotos: PortfolioPhoto[];
  initialAlbumMeta?: PortfolioAlbumMeta[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { confirm, prompt } = useConfirm();
  const [optimisticOrder, setOptimisticOrder] = useState<Record<string, number>>({});
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [optimisticLinks, setOptimisticLinks] = useState<Record<string, string | null>>({});

  const photos = useMemo(() => {
    return initialPhotos
      .filter((p) => !hiddenIds.has(p.id))
      .map((p) =>
        p.id in optimisticOrder ? { ...p, sort_order: optimisticOrder[p.id] } : p
      );
  }, [initialPhotos, optimisticOrder, hiddenIds]);

  const albumLinkMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of initialAlbumMeta) {
      if (m.external_url) {
        map.set(`${m.group_name}::${m.album_name}`, m.external_url);
      }
    }
    for (const [k, v] of Object.entries(optimisticLinks)) {
      if (v) map.set(k, v);
      else map.delete(k);
    }
    return map;
  }, [initialAlbumMeta, optimisticLinks]);

  const [selectedGroup, setSelectedGroup] = useState<MainGroup>(GROUP_OPTIONS[0]);
  const [selectedAlbum, setSelectedAlbum] = useState<string>("");

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    current: number;
    total: number;
    label: string;
  } | null>(null);
  const [newAlbumInput, setNewAlbumInput] = useState("");
  const [newAlbumExternalUrl, setNewAlbumExternalUrl] = useState("");
  const [isCreatingAlbumMode, setIsCreatingAlbumMode] = useState(false);

  const [isAlbumLinkModalOpen, setIsAlbumLinkModalOpen] = useState(false);
  const [albumLinkDraft, setAlbumLinkDraft] = useState("");

  const [editingPhoto, setEditingPhoto] = useState<PortfolioPhoto | null>(null);
  const [editGroup, setEditGroup] = useState<MainGroup>(GROUP_OPTIONS[0]);
  const [editAlbum, setEditAlbum] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [isReplacingFile, setIsReplacingFile] = useState(false);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const [isPending, startTransition] = useTransition();

  const albumsInGroup = useMemo(() => {
    const map = new Map<
      string,
      { name: string; count: number; coverUrl: string; photos: PortfolioPhoto[] }
    >();

    const groupPhotos = photos
      .filter((p) => p.group_name === selectedGroup)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

    for (const item of groupPhotos) {
      const existing = map.get(item.album_name);
      if (!existing) {
        map.set(item.album_name, {
          name: item.album_name,
          count: 1,
          coverUrl: item.image_url,
          photos: [item],
        });
      } else {
        existing.count += 1;
        existing.photos.push(item);
      }
    }

    return Array.from(map.values());
  }, [photos, selectedGroup]);

  const resolvedSelectedAlbum = useMemo(() => {
    if (isCreatingAlbumMode) return "";
    if (albumsInGroup.length === 0) return "";
    const exists = albumsInGroup.some((a) => a.name === selectedAlbum);
    return exists ? selectedAlbum : albumsInGroup[0].name;
  }, [albumsInGroup, selectedAlbum, isCreatingAlbumMode]);

  const currentAlbumExternalUrl = resolvedSelectedAlbum
    ? albumLinkMap.get(`${selectedGroup}::${resolvedSelectedAlbum}`) || ""
    : "";

  const existingAlbumsForEditGroup = useMemo(() => {
    const names = new Set<string>();
    for (const p of photos) {
      if (p.group_name === editGroup) {
        names.add(p.album_name);
      }
    }
    return Array.from(names);
  }, [photos, editGroup]);

  const activeAlbumName = isCreatingAlbumMode
    ? newAlbumInput.trim()
    : resolvedSelectedAlbum;

  const activeAlbumPhotos = useMemo(() => {
    if (!activeAlbumName) return [];
    return photos
      .filter(
        (p) => p.group_name === selectedGroup && p.album_name === activeAlbumName
      )
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }, [photos, selectedGroup, activeAlbumName]);

  const persistNewOrder = (reorderedAlbumList: PortfolioPhoto[]) => {
    const nextOrderMap: Record<string, number> = {};
    reorderedAlbumList.forEach((item, idx) => {
      nextOrderMap[item.id] = idx;
    });

    setOptimisticOrder((prev) => ({ ...prev, ...nextOrderMap }));

    startTransition(async () => {
      const res = await reorderPortfolioPhotosAction(reorderedAlbumList.map((p) => p.id));
      if (!res.ok) {
        setOptimisticOrder({});
        toast.error(res.message);
      } else {
        toast.success(vi.portfolio.client.reorderedToast);
        router.refresh();
      }
    });
  };

  const handleMoveIndex = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      toIndex < 0 ||
      toIndex >= activeAlbumPhotos.length
    ) {
      return;
    }

    const updated = [...activeAlbumPhotos];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);
    persistNewOrder(updated);
  };

  const handleDropOnCard = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }

    const fromIndex = activeAlbumPhotos.findIndex((p) => p.id === draggedId);
    const toIndex = activeAlbumPhotos.findIndex((p) => p.id === targetId);
    setDraggedId(null);
    setDragOverId(null);

    if (fromIndex !== -1 && toIndex !== -1) {
      handleMoveIndex(fromIndex, toIndex);
    }
  };

  const handleBatchUpload = async (fileList: FileList | File[]) => {
    const targetAlbum = activeAlbumName;
    if (!targetAlbum) {
      toast.error(vi.portfolio.client.albumRequiredToast);
      return;
    }

    const imageFiles = Array.from(fileList).filter((f) =>
      f.type.startsWith("image/")
    );
    if (imageFiles.length === 0) {
      toast.error(vi.portfolio.client.invalidFilesToast);
      return;
    }

    if (isCreatingAlbumMode && newAlbumExternalUrl.trim()) {
      const linkRes = await savePortfolioAlbumLinkAction({
        group_name: selectedGroup,
        album_name: targetAlbum,
        external_url: newAlbumExternalUrl.trim(),
      });
      if (!linkRes.ok) {
        toast.error(linkRes.message);
      }
    }

    let uploadedCount = 0;

    for (let i = 0; i < imageFiles.length; i++) {
      const rawFile = imageFiles[i];
      setUploadProgress({
        current: i + 1,
        total: imageFiles.length,
        label: rawFile.name,
      });

      const readyFile = await compressImageIfNeeded(rawFile);
      const fd = new FormData();
      fd.append("file", readyFile);

      const uploadRes = await uploadPortfolioImageAction(fd);
      if (!uploadRes.ok) {
        toast.error(vi.portfolio.client.uploadFileErrorToast(rawFile.name, uploadRes.message));
        continue;
      }

      const saveRes = await savePortfolioPhotoAction({
        group_name: selectedGroup,
        album_name: targetAlbum,
        image_url: uploadRes.data.url,
      });

      if (!saveRes.ok) {
        toast.error(vi.portfolio.client.saveFileErrorToast(rawFile.name, saveRes.message));
        continue;
      }

      uploadedCount += 1;
    }

    setUploadProgress(null);
    if (uploadedCount > 0) {
      toast.success(vi.portfolio.client.uploadedBatchToast(uploadedCount, imageFiles.length));
    }
    if (isCreatingAlbumMode && uploadedCount > 0) {
      setIsCreatingAlbumMode(false);
      setSelectedAlbum(targetAlbum);
      setNewAlbumInput("");
      setNewAlbumExternalUrl("");
    }
    router.refresh();
  };

  const handleOpenAlbumLinkModal = () => {
    if (!resolvedSelectedAlbum) return;
    setAlbumLinkDraft(currentAlbumExternalUrl);
    setIsAlbumLinkModalOpen(true);
  };

  const handleSaveAlbumLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedSelectedAlbum) return;

    const normalized = normalizeUrl(albumLinkDraft);
    const key = `${selectedGroup}::${resolvedSelectedAlbum}`;

    setOptimisticLinks((prev) => ({
      ...prev,
      [key]: normalized || null,
    }));
    setIsAlbumLinkModalOpen(false);

    startTransition(async () => {
      const res = await savePortfolioAlbumLinkAction({
        group_name: selectedGroup,
        album_name: resolvedSelectedAlbum,
        external_url: albumLinkDraft.trim(),
      });
      if (!res.ok) {
        setOptimisticLinks((prev) => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });
        toast.error(res.message);
      } else {
        toast.success(
          normalized ? vi.portfolio.client.savedLinkToast : vi.portfolio.client.removedLinkToast
        );
        router.refresh();
      }
    });
  };

  const handleRenameAlbum = async () => {
    if (!resolvedSelectedAlbum) return;
    const nextName = await prompt({
      title: vi.portfolio.client.renameTitle,
      description: vi.portfolio.client.renameDesc(selectedGroup),
      defaultValue: resolvedSelectedAlbum,
      placeholder: vi.portfolio.client.renamePlaceholder,
      confirmText: vi.portfolio.client.renameConfirmBtn,
    });

    if (
      !nextName ||
      !nextName.trim() ||
      nextName.trim() === resolvedSelectedAlbum
    ) {
      return;
    }

    startTransition(async () => {
      const res = await renamePortfolioAlbumAction(
        selectedGroup,
        resolvedSelectedAlbum,
        nextName.trim()
      );
      if (!res.ok) {
        toast.error(res.message);
      } else {
        setSelectedAlbum(nextName.trim());
        toast.success(vi.portfolio.client.renamedToast);
        router.refresh();
      }
    });
  };

  const handleDeleteAlbum = async () => {
    if (!resolvedSelectedAlbum) return;
    const ok = await confirm({
      title: vi.portfolio.client.deleteAlbumTitle,
      description: vi.portfolio.client.deleteAlbumDesc(resolvedSelectedAlbum),
      confirmText: vi.portfolio.client.deleteAlbumConfirmBtn,
      variant: "destructive",
    });
    if (!ok) return;

    startTransition(async () => {
      const res = await deletePortfolioAlbumAction(selectedGroup, resolvedSelectedAlbum);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        setSelectedAlbum("");
        toast.success(vi.portfolio.client.deletedAlbumToast);
        router.refresh();
      }
    });
  };

  const handleDeletePhoto = async (photo: PortfolioPhoto, index: number) => {
    const ok = await confirm({
      title: vi.portfolio.client.deletePhotoTitle,
      description: vi.portfolio.client.deletePhotoDesc(index + 1, photo.album_name),
      confirmText: vi.portfolio.client.deletePhotoConfirmBtn,
      variant: "destructive",
    });
    if (!ok) return;

    setHiddenIds((prev) => new Set(prev).add(photo.id));
    startTransition(async () => {
      const res = await deletePortfolioPhotoAction(photo.id);
      if (!res.ok) {
        setHiddenIds((prev) => {
          const next = new Set(prev);
          next.delete(photo.id);
          return next;
        });
        toast.error(res.message);
      } else {
        toast.success(vi.portfolio.client.deletedPhotoToast);
        router.refresh();
      }
    });
  };

  const openEditModal = (photo: PortfolioPhoto) => {
    setEditingPhoto(photo);
    setEditGroup(photo.group_name);
    setEditAlbum(photo.album_name);
    setEditUrl(photo.image_url);
  };

  const handleReplaceImageInModal = async (file: File) => {
    setIsReplacingFile(true);
    try {
      const ready = await compressImageIfNeeded(file);
      const fd = new FormData();
      fd.append("file", ready);
      const res = await uploadPortfolioImageAction(fd);
      if (!res.ok) {
        toast.error(res.message);
      } else {
        setEditUrl(res.data.url);
        toast.success(vi.portfolio.client.replacedPhotoToast);
      }
    } finally {
      setIsReplacingFile(false);
    }
  };

  const handleSaveEditModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPhoto) return;

    startTransition(async () => {
      const res = await savePortfolioPhotoAction({
        id: editingPhoto.id,
        group_name: editGroup,
        album_name: editAlbum,
        image_url: editUrl,
      });
      if (!res.ok) {
        toast.error(res.message);
      } else {
        setEditingPhoto(null);
        toast.success(vi.portfolio.client.savedPhotoToast);
        router.refresh();
      }
    });
  };

  const draftPreviewUrl = normalizeUrl(albumLinkDraft);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
            {vi.portfolio.client.pageTitle}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed mt-0.5">
            {vi.portfolio.client.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <Link
            href="/customer"
            target="_blank"
            className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-xl border bg-card px-4 text-sm font-medium hover:bg-accent transition-colors"
          >
            <ExternalLink className="h-4 w-4" />
            {vi.portfolio.client.viewCustomerPageBtn}
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
        {GROUP_OPTIONS.map((grp) => {
          const count = new Set(
            photos.filter((p) => p.group_name === grp).map((p) => p.album_name)
          ).size;
          const active = grp === selectedGroup;
          return (
            <button
              key={grp}
              type="button"
              onClick={() => {
                setSelectedGroup(grp);
                setIsCreatingAlbumMode(false);
              }}
              className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-medium transition-all cursor-pointer ${
                active
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "bg-card border text-foreground hover:bg-accent"
              }`}
            >
              <span>{grp}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  active
                    ? "bg-white/20 text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border bg-card p-3.5 sm:p-5 space-y-4 sm:space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:flex-wrap lg:overflow-visible">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mr-1 shrink-0">
              Album:
            </span>

            {albumsInGroup.map((alb) => {
              const isSelected =
                !isCreatingAlbumMode && alb.name === resolvedSelectedAlbum;
              const hasLink = albumLinkMap.has(`${selectedGroup}::${alb.name}`);
              return (
                <button
                  key={alb.name}
                  type="button"
                  onClick={() => {
                    setIsCreatingAlbumMode(false);
                    setSelectedAlbum(alb.name);
                  }}
                  className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-xl px-3.5 text-xs font-medium transition-all cursor-pointer ${
                    isSelected
                      ? "bg-primary/12 text-primary ring-1 ring-primary/40"
                      : "bg-muted/50 text-foreground hover:bg-muted"
                  }`}
                >
                  <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                  <span className="max-w-[160px] sm:max-w-none truncate">
                    {alb.name}
                  </span>
                  <span className="text-muted-foreground">({alb.count})</span>
                  {hasLink && (
                    <span
                      title={vi.portfolio.client.hasLinkTitle}
                      className="inline-flex items-center text-emerald-600"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setIsCreatingAlbumMode(true);
                setNewAlbumInput("");
                setNewAlbumExternalUrl("");
              }}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-dashed px-3.5 text-xs font-medium transition-colors cursor-pointer ${
                isCreatingAlbumMode
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/40"
              }`}
            >
              <FolderPlus className="h-3.5 w-3.5" />
              {vi.portfolio.client.createAlbumBtn}
            </button>
          </div>

          {!isCreatingAlbumMode && resolvedSelectedAlbum && (
            <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleOpenAlbumLinkModal}
                disabled={isPending}
                className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-2.5 sm:px-3 text-xs font-medium transition-colors cursor-pointer ${
                  currentAlbumExternalUrl
                    ? "bg-emerald-500/12 text-emerald-700 ring-1 ring-emerald-500/30 hover:bg-emerald-500/20"
                    : "bg-muted/60 text-foreground hover:bg-muted"
                }`}
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{vi.portfolio.client.openLinkBtn}</span>
                {currentAlbumExternalUrl && (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                )}
              </button>

              <button
                type="button"
                onClick={handleRenameAlbum}
                disabled={isPending}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-muted/60 px-2.5 sm:px-3 text-xs font-medium hover:bg-muted cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{vi.portfolio.client.renameBtn}</span>
              </button>

              <button
                type="button"
                onClick={handleDeleteAlbum}
                disabled={isPending}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-destructive/10 px-2.5 sm:px-3 text-xs font-medium text-destructive hover:bg-destructive/20 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{vi.portfolio.client.deleteAlbumBtn}</span>
              </button>
            </div>
          )}
        </div>

        {isCreatingAlbumMode && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 rounded-xl bg-muted/40 p-3.5">
            <div>
              <label className="block text-xs font-medium mb-1">
                {vi.portfolio.client.newAlbumLabelBefore}<strong>{selectedGroup}</strong> *
              </label>
              <input
                type="text"
                value={newAlbumInput}
                onChange={(e) => setNewAlbumInput(e.target.value)}
                placeholder={vi.portfolio.client.newAlbumPlaceholder}
                className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary focus:outline-none"
                autoFocus
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-2">
              <div className="flex-1">
                <label className="block text-xs font-medium mb-1">
                  {vi.portfolio.client.newAlbumLinkLabel}
                </label>
                <input
                  type="text"
                  value={newAlbumExternalUrl}
                  onChange={(e) => setNewAlbumExternalUrl(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="h-10 w-full rounded-lg border bg-background px-3 text-sm focus:border-primary focus:outline-none"
                />
              </div>

              {albumsInGroup.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsCreatingAlbumMode(false)}
                  className="h-10 rounded-lg border sm:border-0 px-3 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {vi.common.cancel}
                </button>
              )}
            </div>
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingFiles(true);
          }}
          onDragLeave={() => setIsDraggingFiles(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFiles(false);
            if (e.dataTransfer.files?.length) {
              handleBatchUpload(e.dataTransfer.files);
            }
          }}
          onClick={() => {
            if (!uploadProgress) fileInputRef.current?.click();
          }}
          className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 sm:p-6 text-center transition-all cursor-pointer ${
            isDraggingFiles
              ? "border-primary bg-primary/8"
              : "border-border/80 bg-muted/25 hover:border-primary/50 hover:bg-muted/40"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                handleBatchUpload(e.target.files);
                e.target.value = "";
              }
            }}
          />

          {uploadProgress ? (
            <div className="space-y-2 py-1">
              <Loader2 className="h-7 w-7 animate-spin text-primary mx-auto" />
              <p className="text-sm font-medium">
                {vi.portfolio.client.uploadingProgress(uploadProgress.current, uploadProgress.total)}
              </p>
              <p className="text-xs text-muted-foreground truncate max-w-[240px] sm:max-w-xs mx-auto">
                {uploadProgress.label}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <ImagePlus className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium">
                <span className="hidden sm:inline">{vi.portfolio.client.dropzoneDesktop}</span>
                <span className="text-primary underline">{vi.portfolio.client.dropzonePick}</span>
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {vi.portfolio.client.dropzoneHintBefore}
                <strong>{activeAlbumName || vi.portfolio.client.dropzoneNewAlbumFallback}</strong>
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <GripVertical className="h-4 w-4 text-primary shrink-0" />
          <span>
            <span className="hidden lg:inline">{vi.portfolio.client.reorderHintDesktop}</span>
            <span className="lg:hidden">{vi.portfolio.client.reorderHintMobile}</span>
            {vi.portfolio.client.reorderHintAfter}<strong>#1</strong>{vi.portfolio.client.reorderHintCoverSuffix}
          </span>
        </div>
        {activeAlbumPhotos.length > 0 && (
          <span className="font-medium text-foreground">
            {vi.portfolio.client.totalPhotosLabel(activeAlbumPhotos.length)}
          </span>
        )}
      </div>

      {activeAlbumPhotos.length === 0 ? (
        <div className="rounded-2xl border bg-card p-10 sm:p-12 text-center space-y-2">
          <p className="text-sm font-medium">{vi.portfolio.client.emptyTitle}</p>
          <p className="text-xs text-muted-foreground">
            {vi.portfolio.client.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {activeAlbumPhotos.map((photo, index) => {
            const isCover = index === 0;
            const isBeingDragged = draggedId === photo.id;
            const isDropTarget = dragOverId === photo.id && draggedId !== photo.id;

            return (
              <div
                key={photo.id}
                draggable
                onDragStart={(e) => {
                  setDraggedId(photo.id);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverId !== photo.id) setDragOverId(photo.id);
                }}
                onDragLeave={() => {
                  if (dragOverId === photo.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOnCard(photo.id);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-card transition-all cursor-grab active:cursor-grabbing ${
                  isBeingDragged ? "opacity-45 scale-[0.98]" : ""
                } ${
                  isDropTarget
                    ? "ring-2 ring-primary border-primary scale-[1.01]"
                    : "hover:border-foreground/25"
                }`}
              >
                <div className="relative aspect-[4/5] w-full overflow-hidden bg-muted">
                  <img
                    src={photo.image_url}
                    alt={vi.portfolio.client.photoAlt(photo.album_name, index + 1)}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-103 select-none"
                    draggable={false}
                  />

                  <div className="absolute left-2 top-2 sm:left-2.5 sm:top-2.5 flex items-center gap-1">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-semibold shadow-xs backdrop-blur-md ${
                        isCover
                          ? "bg-primary text-primary-foreground"
                          : "bg-black/65 text-white"
                      }`}
                    >
                      <GripVertical className="hidden lg:block h-3 w-3" />
                      {isCover ? vi.portfolio.client.coverBadge : `#${index + 1}`}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setLightboxIndex(index)}
                    title={vi.portfolio.client.zoomTitle}
                    aria-label={vi.portfolio.client.zoomTitle}
                    className="absolute right-2 top-2 sm:right-2.5 sm:top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white opacity-100 lg:opacity-0 lg:group-hover:opacity-100 hover:bg-black/80 transition-opacity cursor-pointer"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>

                  <div className="absolute inset-x-1.5 bottom-1.5 sm:inset-x-2 sm:bottom-2 flex items-center justify-between gap-1 rounded-xl bg-black/75 p-1 sm:p-1.5 text-white backdrop-blur-md opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      disabled={index === 0 || isPending}
                      onClick={() => handleMoveIndex(index, index - 1)}
                      title={vi.portfolio.client.movePrevTitle}
                      aria-label={vi.portfolio.client.movePrevTitle}
                      className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/20 active:bg-white/30 disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>

                    {index > 0 ? (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleMoveIndex(index, 0)}
                        title={vi.portfolio.client.setCoverTitle}
                        className="inline-flex h-7 items-center gap-1 rounded-lg bg-white/15 px-1.5 sm:px-2 text-[11px] sm:text-xs font-medium hover:bg-white/25 active:bg-white/30 cursor-pointer"
                      >
                        <ArrowUpToLine className="h-3 w-3 shrink-0" />
                        <span>{vi.portfolio.client.setCoverLabel}</span>
                      </button>
                    ) : (
                      <span className="text-[11px] sm:text-xs text-white/75 px-1 truncate">
                        {vi.portfolio.client.isCoverLabel}
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={
                        index === activeAlbumPhotos.length - 1 || isPending
                      }
                      onClick={() => handleMoveIndex(index, index + 1)}
                      title={vi.portfolio.client.moveNextTitle}
                      aria-label={vi.portfolio.client.moveNextTitle}
                      className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-white/20 active:bg-white/30 disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1.5 px-2.5 py-2 sm:px-3 sm:py-2.5">
                  <div className="min-w-0 flex-1">
                    <p
                      className="text-[11px] sm:text-xs font-medium text-foreground truncate"
                      title={extractOriginalFilename(photo.image_url)}
                    >
                      {extractOriginalFilename(photo.image_url)}
                    </p>
                    <p className="text-[10px] sm:text-[11px] text-muted-foreground truncate">
                      {photo.album_name}
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(photo)}
                      title={vi.portfolio.client.editPhotoTitle}
                      className="inline-flex h-7 w-7 sm:w-auto items-center justify-center gap-1 rounded-lg sm:px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{vi.portfolio.client.editBtnShort}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePhoto(photo, index)}
                      title={vi.portfolio.client.deletePhotoBtnTitle}
                      aria-label={vi.portfolio.client.deletePhotoBtnTitle}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog
        open={isAlbumLinkModalOpen}
        onOpenChange={setIsAlbumLinkModalOpen}
        title={`Link Album: ${resolvedSelectedAlbum}`}
        description={vi.portfolio.client.linkModalDesc(selectedGroup)}
      >
        <form onSubmit={handleSaveAlbumLink} className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-medium">
              {vi.portfolio.client.linkInputLabel}
            </label>
            <input
              type="text"
              value={albumLinkDraft}
              onChange={(e) => setAlbumLinkDraft(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/..."
              className="h-11 sm:h-10 w-full rounded-xl border bg-background px-3 text-sm focus:border-primary focus:outline-none"
              autoFocus
            />
            <p className="text-[11px] text-muted-foreground">
              {vi.portfolio.client.linkModalHintBefore}<strong>{vi.portfolio.client.linkModalHintStrong}</strong>{vi.portfolio.client.linkModalHintAfter}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t">
            {draftPreviewUrl ? (
              <a
                href={draftPreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-500/12 px-3.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {vi.portfolio.client.openLinkNowBtn}
              </a>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => setIsAlbumLinkModalOpen(false)}
                className="h-10 rounded-xl px-4 text-sm font-medium hover:bg-muted cursor-pointer"
              >
                {vi.portfolio.client.closeBtn}
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="h-10 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
              >
                {vi.portfolio.client.saveLinkBtn}
              </button>
            </div>
          </div>

          {resolvedSelectedAlbum && (
            <div className="pt-1 text-right">
              <Link
                href={`/customer/${slugifyAlbum(resolvedSelectedAlbum)}`}
                target="_blank"
                className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {vi.portfolio.client.openPublicAlbumBtn}
              </Link>
            </div>
          )}
        </form>
      </Dialog>

      <Dialog
        open={Boolean(editingPhoto)}
        onOpenChange={(open) => {
          if (!open) setEditingPhoto(null);
        }}
        title={vi.portfolio.client.editModalTitle}
      >
        <form onSubmit={handleSaveEditModal} className="space-y-4">
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">
                  {vi.portfolio.client.mainGroupLabel}
                </label>
                <Select
                  aria-label={vi.portfolio.client.mainGroupLabel}
                  value={editGroup}
                  onChange={(e) => setEditGroup(e.target.value as MainGroup)}
                  className="h-11 sm:h-10"
                >
                  {GROUP_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  {vi.portfolio.client.albumNameLabel}
                </label>
                <input
                  type="text"
                  list="portfolio-album-suggestions"
                  required
                  value={editAlbum}
                  onChange={(e) => setEditAlbum(e.target.value)}
                  className="h-11 sm:h-10 w-full rounded-xl border bg-background px-3 text-sm focus:border-primary focus:outline-none"
                />
                <datalist id="portfolio-album-suggestions">
                  {existingAlbumsForEditGroup.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                {vi.portfolio.client.replaceFileLabel}
              </label>
              <label className="flex h-11 sm:h-10 items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/30 px-3 text-xs font-medium hover:bg-muted/60 cursor-pointer">
                {isReplacingFile ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {vi.portfolio.client.uploadingNewFile}
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    {vi.portfolio.client.pickNewFile}
                  </>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  disabled={isReplacingFile}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleReplaceImageInModal(f);
                  }}
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingPhoto(null)}
              className="h-10 rounded-xl px-4 text-sm font-medium hover:bg-muted cursor-pointer"
            >
              {vi.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isPending || isReplacingFile}
              className="h-10 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
            >
              {vi.common.save}
            </button>
          </div>
        </form>
      </Dialog>

      {lightboxIndex !== null && activeAlbumPhotos[lightboxIndex] && (
        <div
          onClick={() => setLightboxIndex(null)}
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartXRef.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
            const diff = touchStartXRef.current - endX;
            touchStartXRef.current = null;
            if (Math.abs(diff) > 45) {
              if (diff > 0 && lightboxIndex < activeAlbumPhotos.length - 1) {
                setLightboxIndex(lightboxIndex + 1);
              } else if (diff < 0 && lightboxIndex > 0) {
                setLightboxIndex(lightboxIndex - 1);
              }
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-3 sm:p-4 select-none"
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label={vi.customerPage.albumDetail.closeLightboxAria}
            className="absolute right-3 top-3 sm:right-4 sm:top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          {lightboxIndex > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex(lightboxIndex - 1);
              }}
              aria-label={vi.customerPage.albumDetail.prevPhotoAria}
              className="absolute left-2.5 sm:left-4 z-10 flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}

          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88dvh] max-w-4xl flex flex-col items-center gap-3"
          >
            <img
              src={activeAlbumPhotos[lightboxIndex].image_url}
              alt={vi.portfolio.client.photoAlt(activeAlbumName, lightboxIndex + 1)}
              className="max-h-[76dvh] sm:max-h-[80dvh] w-auto rounded-xl object-contain"
            />
            <p className="text-xs sm:text-sm font-medium text-white text-center px-4">
              #{lightboxIndex + 1} / {activeAlbumPhotos.length} • {activeAlbumName}
            </p>
          </div>

          {lightboxIndex < activeAlbumPhotos.length - 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxIndex(lightboxIndex + 1);
              }}
              aria-label={vi.customerPage.albumDetail.nextPhotoAria}
              className="absolute right-2.5 sm:right-4 z-10 flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}