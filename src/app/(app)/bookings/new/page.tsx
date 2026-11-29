import { listSimpleClients } from "@/features/clients/queries";
import { listServicePackages } from "@/features/settings/queries";
import { NewBookingForm } from "@/components/bookings/new-booking-form";

export default async function NewBookingPage({
  searchParams,
}: {
  searchParams: Promise<{
    clientId?: string;
    date?: string;
    startTime?: string;
    endTime?: string;
  }>;
}) {
  const [{ clientId, date, startTime, endTime }, clients, packages] = await Promise.all([
    searchParams,
    listSimpleClients(),
    listServicePackages(),
  ]);

  return (
    <NewBookingForm
      clients={clients}
      packages={packages}
      defaultClientId={clientId}
      defaultDate={date}
      defaultStartTime={startTime}
      defaultEndTime={endTime}
    />
  );
}