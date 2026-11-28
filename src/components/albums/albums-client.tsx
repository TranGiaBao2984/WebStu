"use client";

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

const ALBUM_STATUS_LABELS: Record<AlbumStatusValue, string> = {
  draft: "Bản nháp",
  awaiting_client: "Chờ khách chọn",
  client_selecting: "Khách đang chọn",
  client_done: "Khách đã chốt ảnh",
  retouching: "Đang retouch",
  ready: "Đã xong ảnh chỉnh",
  delivered: "Đã bàn giao",
};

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
        toast.success("Đã tạo Album và sinh link chọn ảnh cho khách.");
        router.refresh();
      }
    });
  };

  const copyShareLink = async (album: AlbumWithBooking) => {
    if (!album.share_token) return;
    const url = `${window.location.origin}/album/${album.share_token}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(album.id);
    toast.success("Đã sao chép đường dẫn chọn ảnh cho khách.");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const copyZaloTemplate = async (album: AlbumWithBooking) => {
    if (!album.share_token) return;
    const url = `${window.location.origin}/album/${album.share_token}`;
    const greeting = album.clientName ? `Chào ${album.clientName},` : "Chào bạn,";
    const details: string[] = [];
    if (album.max_selectable) {
      details.push(`• Số lượng ảnh chọn retouch: tối đa ${album.max_selectable} ảnh`);
    }
    if (album.due_date) {
      details.push(`• Hạn gửi chọn ảnh: ${formatDateVN(album.due_date)}`);
    }

    const message = [
      `${greeting} Studio gửi bạn link chọn ảnh retouch cho bộ "${album.title}" nhé:`,
      `👉 Link chọn ảnh: ${url}`,
      ...details,
      `Bạn mở link trên, bấm "Mở Google Drive" để xem ảnh gốc rồi nhập mã số ảnh bạn ưng ý giúp Studio nha!`,
    ].join("\n");

    await navigator.clipboard.writeText(message);
    setCopiedMsgId(album.id);
    toast.success("Đã chép mẫu tin nhắn gửi khách (Zalo/Messenger).");
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const copySelectedCodes = async (codes: string[]) => {
    await navigator.clipboard.writeText(codes.join(", "));
    toast.success(`Đã sao chép ${codes.length} mã ảnh vào bộ nhớ tạm.`);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Tạo Album gửi khách chọn ảnh</CardTitle>
          <CardDescription>
            Dán link thư mục Google Drive chứa ảnh gốc để hệ thống tạo đường dẫn riêng cho khách nhập mã ảnh cần retouch (không cần đăng nhập).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="relative space-y-1.5">
                <Label>Gắn với lịch hẹn (tìm tên khách, SĐT hoặc mã lịch)</Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-9 pr-8"
                    placeholder="Gõ tên khách hàng để tìm lịch hẹn..."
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
                      title="Bỏ chọn lịch hẹn"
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
                      -- Không gắn lịch hẹn --
                    </button>
                    {filteredBookings.length === 0 ? (
                      <div className="px-2.5 py-3 text-center text-xs text-muted-foreground">
                        Không tìm thấy khách hàng hoặc lịch hẹn phù hợp.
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
                <Label>Tên Album hiển thị cho khách *</Label>
                <Input
                  placeholder="VD: Album Ảnh Cưới - Minh Anh"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Link Google Drive / Kho ảnh gốc *</Label>
                <Input
                  placeholder="https://drive.google.com/drive/folders/..."
                  value={sourceRef}
                  onChange={(e) => setSourceRef(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Số ảnh tối đa được chọn</Label>
                  <Input
                    type="number"
                    min={1}
                    placeholder="Không giới hạn"
                    value={maxSelectable}
                    onChange={(e) => setMaxSelectable(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Hạn chọn ảnh</Label>
                  <Input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <Button type="submit" disabled={isPending}>
              <Plus className="mr-1.5 h-4 w-4" />
              Tạo Album & Lấy link chia sẻ
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9 pr-8"
            placeholder="Tìm album theo tên khách hàng, tên album hoặc mã lịch..."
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
          <option value="all">Tất cả trạng thái ({albums.length})</option>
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
              ? "Chưa có album nào. Hãy tạo album đầu tiên ở khung phía trên."
              : "Không tìm thấy album nào khớp với từ khóa tìm kiếm."}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredAlbums.map((album) => (
            <Card key={album.id} className="transition-shadow hover:shadow-sm">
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
                      {album.clientName ? `Khách: ${album.clientName} • ` : ""}
                      Giới hạn:{" "}
                      <span className="font-medium text-foreground">
                        {album.max_selectable ? `${album.max_selectable} ảnh` : "Không giới hạn"}
                      </span>
                      {album.due_date ? ` • Hạn chọn: ${formatDateVN(album.due_date)}` : ""}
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
                      Drive gốc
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
                              Đã chép link
                            </>
                          ) : (
                            <>
                              <Copy className="mr-1 h-3.5 w-3.5" />
                              Copy link khách
                            </>
                          )}
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => copyZaloTemplate(album)}
                          title="Chép sẵn nội dung tin nhắn kèm link để gửi Zalo/Messenger"
                        >
                          {copiedMsgId === album.id ? (
                            <>
                              <Check className="mr-1 h-3.5 w-3.5 text-emerald-600" />
                              Đã chép mẫu
                            </>
                          ) : (
                            <>
                              <MessageSquareText className="mr-1 h-3.5 w-3.5" />
                              Chép tin nhắn
                            </>
                          )}
                        </Button>

                        <a
                          href={`/album/${album.share_token}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border text-muted-foreground hover:bg-accent hover:text-foreground"
                          title="Mở thử trang khách chọn ảnh"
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
                          title: "Cấp lại link chia sẻ mới",
                          description:
                            "Tạo lại link mới sẽ làm vô hiệu hóa link cũ đã gửi cho khách và mở lại trạng thái chờ khách chọn. Tiếp tục?",
                          confirmText: "Tạo link mới",
                        });
                        if (!confirmed) return;
                        startTransition(async () => {
                          const res = await regenerateAlbumTokenAction(album.id);
                          if (!res.ok) {
                            toast.error(res.message);
                          } else {
                            toast.success("Đã cấp lại đường dẫn chia sẻ mới.");
                            router.refresh();
                          }
                        });
                      }}
                      title="Cấp lại link chia sẻ mới"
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
                          title: "Xóa Album",
                          description: `Bạn có chắc muốn xóa album "${album.title}"?`,
                          confirmText: "Xóa Album",
                          variant: "destructive",
                        });
                        if (!confirmed) return;
                        startTransition(async () => {
                          const res = await deleteAlbumAction(album.id);
                          if (!res.ok) {
                            toast.error(res.message);
                          } else {
                            toast.success("Đã xóa Album.");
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
                      Ảnh khách đã chọn ({album.selectedList.length}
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
                        Chép danh sách mã ảnh
                      </Button>
                    )}
                  </div>

                  {album.selectedList.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Khách chưa gửi danh sách mã ảnh nào.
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
                      <span className="font-semibold">Ghi chú của khách:</span> {album.client_note}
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