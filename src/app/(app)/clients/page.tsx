import { ClientPrivacyPanel } from "@/components/clients/client-privacy-panel";
import { listClientsWithStats } from "@/features/clients/queries";
import { ClientsClient } from "@/components/clients/clients-client";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const clients = await listClientsWithStats(q);

  return (
    <div className="space-y-6">
      <ClientsClient initialClients={clients} initialSearch={q ?? ""} />

      <ClientPrivacyPanel
        clients={clients.map((c) => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
        }))}
      />
    </div>
  );
}