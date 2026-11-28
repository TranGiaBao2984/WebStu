import type { Metadata } from "next";
import { listPublicPortfolioPhotos } from "@/features/portfolio/queries";
import { CustomerPortfolioClient } from "@/components/customer/customer-portfolio-client";
import type { PortfolioPhoto } from "@/features/portfolio/types";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Bộ sưu tập ảnh mẫu | Ni Studio",
  description:
    "Khám phá các album ảnh Concept và Ngoại cảnh được thực hiện bởi Ni Studio.",
  openGraph: {
    title: "Bộ sưu tập ảnh mẫu | Ni Studio",
    description:
      "Khám phá các album ảnh Concept và Ngoại cảnh được thực hiện bởi Ni Studio.",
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