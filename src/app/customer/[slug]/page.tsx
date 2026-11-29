import type { Metadata } from "next";
import { listPublicPortfolioPhotos } from "@/features/portfolio/queries";
import { AlbumDetailClient } from "@/components/customer/album-detail-client";
import type { PortfolioPhoto } from "@/features/portfolio/types";
import { vi } from "@/i18n/vi";

export const revalidate = 3600;
export const dynamicParams = true;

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

async function resolveAlbumData(slug: string) {
  const decodedSlug = decodeURIComponent(slug).normalize("NFC").trim();
  const slugifiedTarget = slugifyAlbum(decodedSlug);

  let allPhotos: PortfolioPhoto[] = [];
  try {
    allPhotos = await listPublicPortfolioPhotos();
  } catch {
    allPhotos = [];
  }

  const albumPhotos = allPhotos
    .filter((p) => {
      const normalizedAlbum = p.album_name.normalize("NFC").trim();
      return (
        normalizedAlbum.toLowerCase() === decodedSlug.toLowerCase() ||
        slugifyAlbum(normalizedAlbum) === slugifiedTarget
      );
    })
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  const resolvedAlbumName = albumPhotos[0]?.album_name || decodedSlug;
  const displayGroup = albumPhotos[0]?.group_name || "Portfolio";

  return {
    resolvedAlbumName,
    displayGroup,
    albumPhotos,
  };
}

export async function generateStaticParams() {
  try {
    const photos = await listPublicPortfolioPhotos();
    const uniqueNames = Array.from(new Set(photos.map((p) => p.album_name)));
    return uniqueNames.map((name) => ({ slug: name }));
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { resolvedAlbumName, displayGroup, albumPhotos } = await resolveAlbumData(slug);
  const coverUrl = albumPhotos[0]?.image_url;
  const title = vi.customerPage.albumMetaTitle(resolvedAlbumName, displayGroup);
  const description = vi.customerPage.albumMetaDesc(resolvedAlbumName, displayGroup);

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      locale: "vi_VN",
      ...(coverUrl ? { images: [{ url: coverUrl }] } : {}),
    },
  };
}

export default async function CustomerAlbumDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { resolvedAlbumName, displayGroup, albumPhotos } = await resolveAlbumData(slug);

  return (
    <AlbumDetailClient
      albumName={resolvedAlbumName}
      displayGroup={displayGroup}
      albumPhotos={albumPhotos}
    />
  );
}