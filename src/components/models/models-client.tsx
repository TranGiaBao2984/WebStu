"use client";

import { useMemo, useRef, useState, useTransition } from "react";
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
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Star,
  AlertTriangle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  createModelAction,
  updateModelAction,
  deleteModelAction,
} from "@/features/models/actions";
import type { StudioModelItem } from "@/features/models/queries";
import { vi } from "@/i18n/vi";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function ModelsClient({
  initialModels,
  tableMissing = false,
}: {
  initialModels: StudioModelItem[];
  tableMissing?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState("");
  const [selectedStyle, setSelectedStyle] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);
  const [editingModel, setEditingModel] = useState<StudioModelItem | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);

  // Form states
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [socialLink, setSocialLink] = useState("");
  const [styles, setStyles] = useState<string[]>([]);
  const [customStyle, setCustomStyle] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [urlInput, setUrlInput] = useState("");
  const [notes, setNotes] = useState("");

  // Lightbox xem ảnh phóng to
  const [lightbox, setLightbox] = useState<{
    model: StudioModelItem;
    index: number;
  } | null>(null);

  // Tổng hợp danh sách tag phong cách từ dữ liệu thực tế + gợi ý mặc định
  const availableStyles = useMemo(() => {
    const set = new Set<string>(vi.models.presetStyles);
    for (const m of initialModels) {
      for (const st of m.styles) {
        if (st.trim()) set.add(st.trim());
      }
    }
    return Array.from(set);
  }, [initialModels]);

  // Lọc danh sách mẫu tức thì (0ms)
  const filteredModels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialModels.filter((m) => {
      if (selectedStyle !== "all" && !m.styles.includes(selectedStyle)) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        (m.phone ?? "").toLowerCase().includes(q) ||
        (m.notes ?? "").toLowerCase().includes(q) ||
        m.styles.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [initialModels, search, selectedStyle]);

  const resetForm = () => {
    setName("");
    setPhone("");
    setSocialLink("");
    setStyles([]);
    setCustomStyle("");
    setPhotos([]);
    setUrlInput("");
    setNotes("");
    setEditingModel(null);
  };

  const openCreateForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (m: StudioModelItem) => {
    setEditingModel(m);
    setName(m.name);
    setPhone(m.phone ?? "");
    setSocialLink(m.social_link ?? "");
    setStyles(m.styles ?? []);
    setCustomStyle("");
    const mergedPhotos = Array.from(
      new Set([m.avatar_url, ...(m.gallery_urls ?? [])].filter((u): u is string => Boolean(u)))
    );
    setPhotos(mergedPhotos);
    setUrlInput("");
    setNotes(m.notes ?? "");
    setShowForm(true);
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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setIsUploading(true);
    try {
      const supabase = createClient();
      const uploadedUrls: string[] = [];

      for (const file of files) {
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const filePath = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

        const { error: uploadErr } = await supabase.storage
          .from("models")
          .upload(filePath, file, { cacheControl: "3600", upsert: false });

        if (uploadErr) {
          throw uploadErr;
        }

        const { data: pub } = supabase.storage.from("models").getPublicUrl(filePath);
        if (pub?.publicUrl) {
          uploadedUrls.push(pub.publicUrl);
        }
      }

      if (uploadedUrls.length > 0) {
        setPhotos((prev) => Array.from(new Set([...prev, ...uploadedUrls])));
        toast.success(vi.models.uploadSuccessToast(uploadedUrls.length));
      }
    } catch {
      toast.error(vi.models.uploadErrorToast);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const makeCoverPhoto = (idx: number) => {
    if (idx <= 0 || idx >= photos.length) return;
    setPhotos((prev) => {
      const target = prev[idx];
      return [target, ...prev.filter((_, i) => i !== idx)];
    });
  };

  const removePhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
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
      };

      const res = editingModel
        ? await updateModelAction(editingModel.id, payload)
        : await createModelAction(payload);

      if (!res.ok) {
        toast.error(res.message);
        return;
      }

      toast.success(editingModel ? vi.models.updatedToast : vi.models.createdToast);
      setShowForm(false);
      resetForm();
      router.refresh();
    });
  };

  const handleDelete = async (m: StudioModelItem) => {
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
        toast.success(vi.models.deletedToast);
        router.refresh();
      }
    });
  };

  const getModelPhotos = (m: StudioModelItem): string[] =>
    Array.from(
      new Set([m.avatar_url, ...(m.gallery_urls ?? [])].filter((u): u is string => Boolean(u)))
    );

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
            <Badge className="rounded-full bg-accent px-3 py-0.5 text-xs font-bold text-[#0297DE]">
              {vi.models.totalBadge(initialModels.length)}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {vi.models.subtitle}
          </p>
        </div>

        <Button
          type="button"
          onClick={openCreateForm}
          className="h-10 rounded-xl bg-[#0297DE] px-4 text-xs font-semibold text-white shadow-2xs hover:bg-[#0297DE]/90 sm:text-sm"
        >
          <Plus className="mr-1.5 h-4 w-4" />
          {vi.models.addBtn}
        </Button>
      </div>

      {/* Form Thêm / Sửa thông tin bạn mẫu */}
      {showForm && (
        <Card className="rounded-2xl border-[#0297DE]/40 bg-white shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg font-bold text-foreground">
                {editingModel ? vi.models.editTitle : vi.models.addTitle}
              </CardTitle>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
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

              {/* Khu vực tải ảnh & quản lý ảnh mẫu */}
              <div className="space-y-2.5">
                <Label>{vi.models.fields.photos}</Label>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="shrink-0 border-[#0297DE]/50 bg-accent/50 text-[#0297DE] hover:bg-accent"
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
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleAddPhotoUrl}
                      className="shrink-0"
                    >
                      {vi.models.fields.addUrlBtn}
                    </Button>
                  </div>
                </div>

                {photos.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4 md:grid-cols-6">
                    {photos.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="group relative aspect-[3/4] overflow-hidden rounded-xl border border-border bg-muted"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`${name || "Mẫu"} ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />

                        {idx === 0 ? (
                          <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-[#0297DE] px-1.5 py-0.5 text-[10px] font-bold text-white shadow-2xs">
                            <Star className="h-2.5 w-2.5 fill-white" />
                            {vi.models.fields.coverBadge}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => makeCoverPhoto(idx)}
                            className="absolute left-1.5 top-1.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[10px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 cursor-pointer"
                          >
                            {vi.models.fields.setCoverBtn}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => removePhoto(idx)}
                          aria-label={vi.common.delete}
                          className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white hover:bg-destructive cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Chọn tag phong cách */}
              <div className="space-y-2">
                <Label>{vi.models.fields.styles}</Label>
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
                  className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs placeholder:text-muted-foreground focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20"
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

      {/* Thanh tìm kiếm & Bộ lọc phong cách nhanh */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedStyle("all")}
            className={cn(
              "inline-flex h-8 shrink-0 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer",
              selectedStyle === "all"
                ? "border-[#0297DE] bg-[#0297DE] text-white shadow-2xs"
                : "border-border bg-white text-foreground hover:border-[#0297DE] hover:text-[#0297DE]"
            )}
          >
            {vi.models.allStyles}
          </button>

          {availableStyles.map((st) => {
            const active = selectedStyle === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setSelectedStyle(st)}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer",
                  active
                    ? "border-[#0297DE] bg-[#0297DE] text-white shadow-2xs"
                    : "border-border bg-white text-foreground hover:border-[#0297DE] hover:text-[#0297DE]"
                )}
              >
                {st}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={vi.models.searchPlaceholder}
            className="h-10 rounded-xl border-border bg-white pl-9 pr-9 text-sm shadow-2xs"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Lưới thẻ các bạn mẫu */}
      {filteredModels.length === 0 ? (
        <Card className="rounded-2xl border-border bg-white">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-[#0297DE]">
              <Sparkles className="h-6 w-6" />
            </div>
            <p className="text-sm text-muted-foreground">
              {initialModels.length === 0 ? vi.models.empty : vi.models.emptyFiltered}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredModels.map((model) => {
            const modelPhotos = getModelPhotos(model);
            const cover = modelPhotos[0];

            return (
              <Card
                key={model.id}
                className="group overflow-hidden rounded-2xl border-border bg-white shadow-2xs transition-all hover:border-[#0297DE]/50 hover:shadow-md"
              >
                {/* Khung ảnh chân dung 3:4 */}
                <div
                  onClick={() => {
                    if (modelPhotos.length > 0) {
                      setLightbox({ model, index: 0 });
                    }
                  }}
                  className={cn(
                    "relative aspect-[3/4] w-full overflow-hidden bg-accent/40",
                    modelPhotos.length > 0 && "cursor-zoom-in"
                  )}
                >
                  {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={cover}
                      alt={model.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
                      <ImagePlus className="h-8 w-8 text-[#0297DE]/50" />
                      <span className="text-xs">Chưa có ảnh mẫu</span>
                    </div>
                  )}

                  {modelPhotos.length > 1 && (
                    <span className="absolute bottom-2.5 right-2.5 rounded-full bg-black/65 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-2xs">
                      {vi.models.card.photoCount(modelPhotos.length)}
                    </span>
                  )}

                  {/* Nút Sửa / Xóa nhanh góc trên phải */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-xl bg-white/90 p-1 shadow-xs backdrop-blur-2xs"
                  >
                    <button
                      type="button"
                      onClick={() => openEditForm(model)}
                      aria-label={vi.common.edit}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(model)}
                      aria-label={vi.common.delete}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Thông tin chi tiết bên dưới thẻ */}
                <CardContent className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="truncate text-base font-bold text-foreground">
                      {model.name}
                    </h3>
                    {model.social_link && (
                      <a
                        href={model.social_link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-accent px-2 py-0.5 text-[11px] font-semibold text-[#0297DE] hover:underline"
                      >
                        <span>{vi.models.card.openProfile}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  {model.phone && (
                    <div className="flex items-center gap-1.5 text-xs font-medium tabular-nums text-muted-foreground">
                      <Phone className="h-3.5 w-3.5 text-[#0297DE]" />
                      <span>{model.phone}</span>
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
          })}
        </div>
      )}

      {/* Lightbox xem phóng to bộ ảnh của bạn mẫu */}
      {lightbox && (() => {
        const gallery = getModelPhotos(lightbox.model);
        const currentUrl = gallery[lightbox.index] ?? gallery[0];
        if (!currentUrl) return null;

        return (
          <div
            onClick={() => setLightbox(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[90vh] max-w-3xl flex-col items-center overflow-hidden rounded-2xl bg-white p-3 shadow-2xl"
            >
              <div className="mb-2 flex w-full items-center justify-between px-1">
                <div>
                  <p className="text-sm font-bold text-foreground">{lightbox.model.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Ảnh {lightbox.index + 1} / {gallery.length}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-[#0297DE] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative flex max-h-[75vh] items-center justify-center overflow-hidden rounded-xl bg-black/5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentUrl}
                  alt={lightbox.model.name}
                  className="max-h-[75vh] w-auto object-contain"
                />

                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          model: lightbox.model,
                          index: (lightbox.index - 1 + gallery.length) % gallery.length,
                        })
                      }
                      className="absolute left-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-foreground shadow-md hover:bg-white cursor-pointer"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          model: lightbox.model,
                          index: (lightbox.index + 1) % gallery.length,
                        })
                      }
                      className="absolute right-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-foreground shadow-md hover:bg-white cursor-pointer"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}