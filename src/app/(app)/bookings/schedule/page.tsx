import { listAllScheduleSessions } from "@/features/bookings/queries";
import { ScheduleClient } from "@/components/bookings/schedule-client";

export default async function SchedulePage() {
  const sessions = await listAllScheduleSessions();

  return <ScheduleClient sessions={sessions} />;
}