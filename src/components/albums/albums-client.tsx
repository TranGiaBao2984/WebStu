"use client";
import { VnDateInput } from "@/components/ui/vn-date-time";

import { useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Images,
  Plus,
  Copy,
  Check,
  ExternalLink,
  Trash2,
  RefreshCw,
  FolderOpen,
  Search,
  X,
  MessageSquareText,
} from "lucide-react";
import {
  createAlbumAction,
  updateAlbumStatusAction,
  regenerateAlbumTokenAction,
  deleteAlbumAction,
} from "@/features/albums/actions";
import type { AlbumWithBooking, AlbumStatusValue } from "@/features/albums/queries";
import type { BookingListItem } from "@/features/bookings/queries";
import { formatDateVN } from "@/lib/date";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { vi } from "@/i18n/vi";

const ALBUM_STATUS_LABELS: Record<AlbumStatusValue, string> = vi.albums.statuses;

const ALBUM_STATUS_OPTIONS: AlbumStatusValue[] = [
  "draft",
  "awaiting_client",
  "client_selecting",
  "client_done",
  "retouching",
  "ready",
  "delivered",
];

export function AlbumsClient({
  albums,
  bookings,
}: {
  albums: AlbumWithBooking[];
  bookings: BookingListItem[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [bookingId, setBookingId] = useState("");
  const [bookingQuery, setBookingQuery] = useState("");
  const [showBookingDropdown, setShowBookingDropdown] = useState(false);

  const [title, setTitle] = useState("");
  const [sourceRef, setSourceRef] = useState("");
  const [maxSelectable, setMaxSelectable] = useState("20");
  const [dueDate, setDueDate] = useState("");

  const [albumSearch, setAlbumSearch] = useState("");
  const [albumStatusFilter, setAlbumStatusFilter] = useState<string>("all");

  const filteredBookings = useMemo(() => {
    const q = bookingQuery.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter(
      (b) =>
        b.clientName.toLowerCase().includes(q) ||
        (b.clientPhone ?? "").includes(q) ||
        b.title.toLowerCase().includes(q) ||
        b.shortCode.toLowerCase().includes(q)
    );
  }, [bookings, bookingQuery]);

  const filteredAlbums = useMemo(() => {
    const q = albumSearch.trim().toLowerCase();
    return albums.filter((album) => {
      if (albumStatusFilter !== "all" && album.status !== albumStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        album.title.toLowerCase().includes(q) ||
        (album.clientName ?? "").toLowerCase().includes(q) ||
        (album.bookingShortCode ?? "").toLowerCase().includes(q) ||
        (album.bookingTitle ?? "").toLowerCase().includes(q)
      );
    });
  }, [albums, albumSearch, albumStatusFilter]);

  const handleSelectBooking = (b: BookingListItem) => {
    setBookingId(b.id);
    setBookingQuery(`${b.shortCode} • ${b.title} (${b.clientName})`);
    setShowBookingDropdown(false);
    if (!title.trim()) {
      setTitle(`${b.title} - ${b.clientName}`);
    }
  };

  const handleClearBooking = () => {
    setBookingId("");
    setBookingQuery("");
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createAlbumAction({
        booking_id: bookingId || undefined,
        title,
        source_ref: sourceRef,
        max_selectable: maxSelectable ? Number(maxSelectable) : null,
        due_date: dueDate || undefined,
      });

      if (!res.ok) {
        toast.error(res.message);
      } else {
        setBookingId("");
        setBookingQuery("");
        setTitle("");
        setSourceRef("");
        setDueDate("");
        toast.success(vi.albums.manage.createdToast);
        router.refresh();
      }
    });
  };

  const copyShareLink = async (album: AlbumWithBooking) => {
    if (!album.share_token) return;
    const url = `${window.location.origin}/album/${album.share_token}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(album.id);
    toast.success(vi.albums.manage.copiedLinkToast);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const copyZaloTemplate = async (album: AlbumWithBooking) => {
    if (!album.share_token) return;
    const url = `${window.location.origin}/album/${album.share_token}`;
    const greeting = album.clientName
      ? vi.albums.manage.copyGreetingNamed(album.clientName)
      : vi.albums.manage.copyGreetingGeneric;
    const details: string[] = [];
    if (album.max_selectable) {
      details.push(vi.albums.manage.copyMaxLine(album.max_selectable));
    }
    if (album.due_date) {
      details.push(vi.albums.manage.copyDueLine(formatDateVN(album.due_date)));
    }

    const message = [
      vi.albums.manage.copyIntroLine(greeting, album.title),
      vi.albums.manage.copyLinkLine(url),
      ...details,
      vi.albums.manage.copyInstructionLine,
    ].join("\n");

    await navigator.clipboard.writeText(message);
    setCopiedMsgId(album.id);
    toast.success(vi.albums.manage.copiedMessageToast);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const copySelectedCodes = async (codes: string[]) => {
    await navigator.clipboard.writeText(codes.join(", "));
    toast.success(vi.albums.manage.copiedCodesToast(codes.length));
  };

  return (
    <div className="space-y-6">
      <Card className="rounded-2xl border-border bg-white shadow-2xs">
        <CardHeader>
          <CardTitle className="text-base font-bold">{vi.albums.manage.createCardTitle}</CardTitle>
          <CardDescription>
            {vi.albums.manage.createCardDesc}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="relative space-y-1.5">
                <Label>{vi.albums.manage.bookingSearchLabel}</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-9 pr-8"
                    placeholder={vi.albums.manage.bookingSearchPlaceholder}
                    value={bookingQuery}
                    onFocus={() => setShowBookingDropdown(true)}
                    onBlur={() => setTimeout(() => setShowBookingDropdown(false), 180)}
                    onChange={(e) => {
                      setBookingQuery(e.target.value);
                      if (bookingId) setBookingId("");
                      setShowBookingDropdown(true);
                    }}
                  />
                  {bookingQuery && (
                    <button
                      type="button"
                      onClick={handleClearBooking}
                      className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                      title={vi.albums.manage.clearBookingTitle}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {showBookingDropdown && (
                  <div className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border bg-background p-1 shadow-lg">
                    <button
                      type="button"
                      onMouseDown={() => {
                        handleClearBooking();
                        setShowBookingDropdown(false);
                      }}
                      className="flex w-full items-center rounded-md px-2.5 py-2 text-left text-xs text-muted-foreground hover:bg-accent"
                    >
                      {vi.albums.manage.noBookingOption}
                    </button>
                    {filteredBookings.length === 0 ? (
                      <div className="px-2.5 py-3 text-center text-xs text-muted-foreground">
                        {vi.albums.manage.noBookingMatch}
                      </div>
                    ) : (
                      filteredBookings.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onMouseDown={() => handleSelectBooking(b)}
                          className={`flex w-full flex-col rounded-md px-2.5 py-2 text-left text-xs transition-colors hover:bg-accent ${
                            bookingId === b.id ? "bg-primary/10 font-medium text-primary" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">{b.clientName}</span>
                            <span className="font-mono text-xs text-primary">
                              {b.shortCode}
                            </span>
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {b.title}
                            {b.clientPhone ? ` • ${b.clientPhone}` : ""}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>{vi.albums.manage.titleLabel}</Label>
                <Input
                  placeholder={vi.albums.manage.titlePlaceholder}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>{vi.albums.manage.driveLinkLabel}</Label>
                <Input
                  placeholder="https://drive.google.com/drive/folders/..."
                  value={sourceRef}
                  onChange={(e) => setSourceRef(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>{vi.albums.manage.maxSelectableLabel}</Label>
                  <Input
                    type="number"
                    min={1}
                    placeholder={vi.albums.manage.maxSelectablePlaceholder}
                    value={maxSelectable}
                    onChange={(e) => setMaxSelectable(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{vi.albums.manage.dueDateLabel}</Label>
                  <VnDateInput value={dueDate} onChange={setDueDate} />
                </div>
              </div>
            </div>

            <Button type="submit" disabled={isPending} className="h-10 rounded-xl bg-[#0297DE] px-4 text-xs font-semibold text-white shadow-2xs hover:bg-[#0297DE]/90 sm:text-sm">
              <Plus className="mr-1.5 h-4 w-4" />
              {vi.albums.manage.createBtn}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9 pr-8"
            placeholder={vi.albums.manage.searchPlaceholder}
            value={albumSearch}
            onChange={(e) => setAlbumSearch(e.target.value)}
          />
          {albumSearch && (
            <button
              type="button"
              onClick={() => setAlbumSearch("")}
              className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <select
          className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm"
          value={albumStatusFilter}
          onChange={(e) => setAlbumStatusFilter(e.target.value)}
        >
          <option value="all">{vi.albums.manage.allStatusesOption(albums.length)}</option>
          {ALBUM_STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {ALBUM_STATUS_LABELS[st]}
            </option>
          ))}
        </select>
      </div>

      {filteredAlbums.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {albums.length === 0
              ? vi.albums.manage.emptyNoAlbums
              : vi.albums.manage.emptyNoMatch}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredAlbums.map((album) => (
            <Card key={album.id} className="rounded-2xl border-border bg-white transition-all hover:border-[#0297DE]/50 hover:shadow-sm">
              <CardContent className="space-y-4 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Images className="h-4 w-4 text-primary" />
                      <span className="text-base font-bold">{album.title}</span>
                      {album.bookingShortCode && (
                        <Badge variant="outline">{album.bookingShortCode}</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {album.clientName ? vi.albums.manage.clientPrefix(album.clientName) : ""}
                      {vi.albums.manage.limitLabel}{" "}
                      <span className="font-medium text-foreground">
                        {album.max_selectable
                          ? vi.albums.manage.maxPhotosValue(album.max_selectable)
                          : vi.albums.manage.unlimitedValue}
                      </span>
                      {album.due_date ? vi.albums.manage.dueDatePrefix(formatDateVN(album.due_date)) : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      className="flex h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium"
                      value={album.status}
                      disabled={isPending}
                      onChange={(e) =>
                        startTransition(async () => {
                          const res = await updateAlbumStatusAction(
                            album.id,
                            e.target.value as AlbumStatusValue
                          );
                          if (!res.ok) toast.error(res.message);
                          else router.refresh();
                        })
                      }
                    >
                      {ALBUM_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {ALBUM_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>

                    <a
                      href={album.source_ref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium hover:bg-accent"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      {vi.albums.manage.driveOriginalBtn}
                    </a>

                    {album.share_token && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => copyShareLink(album)}
                        >
                          {copiedId === album.id ? (
                            <>
                              <Check className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                              {vi.albums.manage.copiedLinkBtn}
                            </>
                          ) : (
                            <>
                              <Copy className="mr-1 h-3.5 w-3.5" />
                              {vi.albums.manage.copyLinkBtn}
                            </>
                          )}
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => copyZaloTemplate(album)}
                          title={vi.albums.manage.copyMessageTitle}
                        >
                          {copiedMsgId === album.id ? (
                            <>
                              <Check className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                              {vi.albums.manage.copiedMessageBtn}
                            </>
                          ) : (
                            <>
                              <MessageSquareText className="mr-1 h-3.5 w-3.5" />
                              {vi.albums.manage.copyMessageBtn}
                            </>
                          )}
                        </Button>

                        <a
                          href={`/album/${album.share_token}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border text-muted-foreground hover:bg-accent hover:text-foreground"
                          title={vi.albums.manage.previewTitle}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </>
                    )}

                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={isPending}
                      onClick={async () => {
                        const confirmed = await confirm({
                          title: vi.albums.manage.regenerateTitle,
                          description: vi.albums.manage.regenerateDesc,
                          confirmText: vi.albums.manage.regenerateConfirmBtn,
                        });
                        if (!confirmed) return;
                        startTransition(async () => {
                          const res = await regenerateAlbumTokenAction(album.id);
                          if (!res.ok) {
                            toast.error(res.message);
                          } else {
                            toast.success(vi.albums.manage.regeneratedToast);
                            router.refresh();
                          }
                        });
                      }}
                      title={vi.albums.manage.regenerateTitle}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </Button>

                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      disabled={isPending}
                      onClick={async () => {
                        const confirmed = await confirm({
                          title: vi.albums.manage.deleteTitle,
                          description: vi.albums.manage.deleteDesc(album.title),
                          confirmText: vi.albums.manage.deleteConfirmBtn,
                          variant: "destructive",
                        });
                        if (!confirmed) return;
                        startTransition(async () => {
                          const res = await deleteAlbumAction(album.id);
                          if (!res.ok) {
                            toast.error(res.message);
                          } else {
                            toast.success(vi.albums.manage.deletedToast);
                            router.refresh();
                          }
                        });
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>

                <div className="rounded-lg bg-muted/50 p-3 text-sm">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground">
                      {vi.albums.manage.selectedCodesLabel(album.selectedList.length)}
                      {album.max_selectable ? ` / ${album.max_selectable}` : ""})
                    </span>
                    {album.selectedList.length > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs"
                        onClick={() => copySelectedCodes(album.selectedList)}
                      >
                        <Copy className="mr-1 h-3 w-3" />
                        {vi.albums.manage.copyCodesBtn}
                      </Button>
                    )}
                  </div>

                  {album.selectedList.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {vi.albums.manage.noSelectedCodes}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {album.selectedList.map((code) => (
                        <Badge key={code} variant="secondary" className="font-mono text-xs">
                          {code}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {album.client_note && (
                    <p className="mt-2.5 border-t pt-2 text-xs text-foreground">
                      <span className="font-semibold">{vi.albums.manage.clientNoteLabel}</span> {album.client_note}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}