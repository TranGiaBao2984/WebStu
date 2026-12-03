"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  type AlbumSummary,
  groupPhotosByAlbum,
  type MainGroup,
  type PortfolioPhoto,
} from "@/features/portfolio/types";
import { vi } from "@/i18n/vi";

function AlbumCard({
  album,
  priority = false,
}: {
  album: AlbumSummary;
  priority?: boolean;
}) {
  const [previewIdx, setPreviewIdx] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const preloadedRef = useRef(false);

  useEffect(() => {
    if (!isHovered || album.photos.length <= 1) return;
    const timer = setInterval(() => {
      setPreviewIdx((prev) => (prev + 1) % album.photos.length);
    }, 1100);
    return () => clearInterval(timer);
  }, [isHovered, album.photos.length]);

  const handleMouseEnter = () => {
    setIsHovered(true);
    if (!preloadedRef.current && album.photos.length > 1) {
      preloadedRef.current = true;
      album.photos.slice(1, 6).forEach((p) => {
        const img = new window.Image();
        img.src = p.image_url;
      });
    }
  };

  const activeIdx = isHovered ? previewIdx : 0;
  const activePhoto = album.photos[activeIdx] || album.photos[0];

  return (
    <Link
      href={`/customer/${encodeURIComponent(album.name)}?group=${encodeURIComponent(album.group)}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => {
        setIsHovered(false);
        setPreviewIdx(0);
      }}
      className="group block"
    >
      <div className="relative aspect-2/3 overflow-hidden bg-[#1f1b16] border border-[#F7F3E4]/10">
        {activePhoto?.image_url && (
          <Image
            src={activePhoto.image_url}
            alt={album.name}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            quality={82}
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          />
        )}

        {album.photos.length > 1 && (
          <div className="absolute top-3 inset-x-3 z-10 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            {album.photos.slice(0, 6).map((p, idx) => (
              <div
                key={p.id}
                className={`h-0.5 flex-1 transition-colors ${
                  idx === activeIdx % Math.min(album.photos.length, 6)
                    ? "bg-[#F7F3E4]"
                    : "bg-[#F7F3E4]/30"
                }`}
              />
            ))}
          </div>
        )}

        <div className="absolute inset-0 z-10 bg-linear-to-t from-[#171410]/90 via-[#171410]/20 to-transparent opacity-90 group-hover:opacity-95 transition-opacity flex flex-col justify-end p-4 sm:p-6">
          <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-[#a39e93] mb-1">
            {isHovered
              ? vi.customerPage.portfolio.previewHint
              : vi.customerPage.portfolio.workCount(album.count)}
          </span>
          <div className="flex items-center justify-between gap-3">
            <h3 className="[font-family:var(--font-customer-serif),serif] text-xl sm:text-2xl font-medium tracking-normal text-[#F7F3E4] line-clamp-2">
              {album.name}
            </h3>
            <span className="text-sm text-[#F7F3E4] shrink-0 transform translate-x-0 group-hover:translate-x-1.5 transition-transform">
              →
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function GroupSection({
  id,
  subtitle,
  title,
  albums,
  prioritizeFirstRow = false,
}: {
  id: string;
  subtitle: string;
  title: string;
  albums: AlbumSummary[];
  prioritizeFirstRow?: boolean;
}) {
  return (
    <section id={id} className="scroll-mt-28">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-[#F7F3E4]/15 pb-3.5 sm:pb-4 mb-6 sm:mb-8 gap-1.5 sm:gap-2">
        <div>
          <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#a39e93] mb-1">
            {subtitle}
          </p>
          <h2 className="[font-family:var(--font-customer-serif),serif] text-2xl sm:text-3xl md:text-4xl font-normal tracking-normal">
            {title}
          </h2>
        </div>
        <span className="text-[11px] sm:text-xs uppercase tracking-widest text-[#a39e93]">
          {vi.customerPage.portfolio.albumCount(albums.length)}
        </span>
      </div>

      {albums.length === 0 ? (
        <p className="text-sm text-[#a39e93] py-8 sm:py-10">
          {vi.customerPage.portfolio.emptyGroup(title)}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {albums.map((album, idx) => (
            <AlbumCard
              key={`${album.group}-${album.name}`}
              album={album}
              priority={prioritizeFirstRow && idx < 3}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function CustomerPortfolioClient({
  photos,
}: {
  photos: PortfolioPhoto[];
}) {
  const [activeTab, setActiveTab] = useState<"ALL" | MainGroup>("ALL");

  const conceptAlbums = useMemo(
    () => groupPhotosByAlbum(photos, "Concept"),
    [photos]
  );
  const outdoorAlbums = useMemo(
    () => groupPhotosByAlbum(photos, "Ngoại cảnh"),
    [photos]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#171410] text-[#F7F3E4]">
      <header className="grid grid-cols-1 md:grid-cols-3 items-center px-4 sm:px-[3vw] py-4 sm:py-7 border-b border-[#F7F3E4]/10 sticky top-0 bg-[#171410]/95 backdrop-blur-md z-40 gap-2.5 sm:gap-3">
        <div className="hidden md:block [font-family:var(--font-customer-serif),serif] text-base tracking-wide">
          Ni Image
        </div>

        <h1 className="[font-family:var(--font-customer-serif),serif] text-lg sm:text-xl md:text-2xl tracking-[0.14em] uppercase text-center">
          {"NI'S IMAGES"}
        </h1>

        <nav className="flex justify-center md:justify-end gap-4 sm:gap-5 text-[11px] sm:text-xs uppercase tracking-widest">
          <button
            type="button"
            onClick={() => setActiveTab("ALL")}
            className={`pb-1 border-b transition-colors cursor-pointer ${
              activeTab === "ALL"
                ? "text-[#F7F3E4] border-[#F7F3E4]"
                : "text-[#a39e93] border-transparent hover:text-[#F7F3E4]"
            }`}
          >
            {vi.customerPage.portfolio.tabAll}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("Concept")}
            className={`pb-1 border-b transition-colors cursor-pointer ${
              activeTab === "Concept"
                ? "text-[#F7F3E4] border-[#F7F3E4]"
                : "text-[#a39e93] border-transparent hover:text-[#F7F3E4]"
            }`}
          >
            {vi.customerPage.portfolio.tabConcepts}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("Ngoại cảnh")}
            className={`pb-1 border-b transition-colors cursor-pointer ${
              activeTab === "Ngoại cảnh"
                ? "text-[#F7F3E4] border-[#F7F3E4]"
                : "text-[#a39e93] border-transparent hover:text-[#F7F3E4]"
            }`}
          >
            {vi.customerPage.portfolio.tabOutdoor}
          </button>
        </nav>
      </header>

      <div className="text-center pt-8 sm:pt-12 pb-6 sm:pb-10 px-4">
        <p className="text-[11px] sm:text-xs uppercase tracking-[0.2em] text-[#a39e93] mb-2">
          {vi.customerPage.portfolio.collectionsLabel}
        </p>
      </div>

      <main className="flex-1 max-w-350 w-full mx-auto px-4 sm:px-[4vw] pb-16 sm:pb-24 space-y-14 sm:space-y-20">
        {(activeTab === "ALL" || activeTab === "Concept") && (
          <GroupSection
            id="concepts-section"
            subtitle={vi.customerPage.portfolio.sectionConceptSubtitle}
            title={vi.customerPage.portfolio.tabConcepts}
            albums={conceptAlbums}
            prioritizeFirstRow
          />
        )}

        {(activeTab === "ALL" || activeTab === "Ngoại cảnh") && (
          <GroupSection
            id="outdoor-section"
            subtitle={vi.customerPage.portfolio.sectionOutdoorSubtitle}
            title={vi.customerPage.portfolio.tabOutdoor}
            albums={outdoorAlbums}
            prioritizeFirstRow={activeTab === "Ngoại cảnh"}
          />
        )}
      </main>

      <footer className="flex flex-col sm:flex-row justify-between items-center px-4 sm:px-[3vw] py-6 sm:py-8 border-t border-[#F7F3E4]/10 text-xs text-[#a39e93] gap-2 text-center">
        <div>{"© 2026 NI'S IMAGES. All rights reserved."}</div>
        <div>Fine Art & Portrait Photography</div>
      </footer>
    </div>
  );
}