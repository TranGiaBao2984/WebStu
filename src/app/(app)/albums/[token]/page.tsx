import { redirect } from "next/navigation";

export default async function LegacyAppAlbumTokenRedirect({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  redirect(`/album/${encodeURIComponent(token)}`);
}