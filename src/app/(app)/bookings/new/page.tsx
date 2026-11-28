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

  return (
    <NewBookingForm
      clients={clients}
      packages={packages}
      defaultClientId={validClientId}
    />
  );
}