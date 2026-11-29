import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicAlbumByToken } from "@/features/albums/queries";
import { PublicAlbumClient } from "@/components/albums/public-album-client";
import { vi } from "@/i18n/vi";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const album = await getPublicAlbumByToken(token);

  if (!album) {
    return {
      title: vi.publicAlbumPage.metaNotFoundTitle,
      robots: { index: false, follow: false },
    };
  }

  const title = vi.publicAlbumPage.metaTitle(album.title, album.studio_name);
  const description = album.client_name
    ? vi.publicAlbumPage.metaDescWithClient(album.client_name, album.studio_name)
    : vi.publicAlbumPage.metaDescGeneric(album.studio_name);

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
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <div className="flex-1">
        <PublicAlbumClient token={token} album={album} />
      </div>

      <footer className="border-t border-border bg-card px-4 pt-4 pb-24 text-center text-xs text-muted-foreground sm:py-5">
        {vi.publicAlbumPage.footerNoticePrefix}
        <Link
          href="/privacy"
          target="_blank"
          className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
        >
          {vi.publicAlbumPage.footerPrivacyLink}
        </Link>
        .
      </footer>
    </div>
  );
}