import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicAlbumByToken } from "@/features/albums/queries";
import { PublicAlbumClient } from "@/components/albums/public-album-client";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const album = await getPublicAlbumByToken(token);

  if (!album) {
    return {
      title: "Không tìm thấy album chọn ảnh",
      robots: { index: false, follow: false },
    };
  }

  const title = `Chọn ảnh: ${album.title} | ${album.studio_name}`;
  const description = album.client_name
    ? `Cổng chọn ảnh retouch dành riêng cho khách hàng ${album.client_name} tại ${album.studio_name}.`
    : `Cổng chọn ảnh retouch trực tuyến của ${album.studio_name}.`;

  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      type: "website",
      locale: "vi_VN",
    },
  };
}

export default async function PublicAlbumPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const album = await getPublicAlbumByToken(token);

  if (!album) {
    notFound();
  }

  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-1">
        <PublicAlbumClient token={token} album={album} />
      </div>

      <footer className="border-t bg-muted/30 py-4 px-4 text-center text-xs text-muted-foreground">
        Bằng việc truy cập và gửi danh sách mã ảnh chọn, bạn xác nhận đồng ý để Studio xử lý thông tin phục vụ bàn giao ảnh theo{" "}
        <Link href="/privacy" target="_blank" className="underline text-foreground hover:text-primary">
          Chính sách Bảo vệ Dữ liệu Cá nhân (Nghị định 13/2023/NĐ-CP)
        </Link>
        .
      </footer>
    </div>
  );
}