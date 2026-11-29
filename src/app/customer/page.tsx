import type { Metadata } from "next";
import { listPublicPortfolioPhotos } from "@/features/portfolio/queries";
import { CustomerPortfolioClient } from "@/components/customer/customer-portfolio-client";
import type { PortfolioPhoto } from "@/features/portfolio/types";
import { vi } from "@/i18n/vi";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: vi.customerPage.metaTitle,
  description: vi.customerPage.metaDesc,
  openGraph: {
    title: vi.customerPage.metaTitle,
    description: vi.customerPage.metaDesc,
    type: "website",
    locale: "vi_VN",
  },
};

export default async function CustomerAlbumsPage() {
  let photos: PortfolioPhoto[] = [];
  try {
    photos = await listPublicPortfolioPhotos();
  } catch {
    photos = [];
  }

  return <CustomerPortfolioClient photos={photos} />;
}