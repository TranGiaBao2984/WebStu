import { listSimpleClients } from "@/features/clients/queries";
import { listServicePackages } from "@/features/settings/queries";
import { NewBookingForm } from "@/components/bookings/new-booking-form";

export default async function NewBookingPage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  const [{ clientId }, clients, packages] = await Promise.all([
    searchParams,
    listSimpleClients(),
    listServicePackages(),
  ]);

  const validClientId =
    clientId && clients.some((c) => c.id === clientId) ? clientId : undefined;

  const activePackages = packages.filter((p) => p.is_active);
  return (
    <NewBookingForm
      clients={clients}
      packages={activePackages}
      defaultClientId={validClientId}
    />
  );
}