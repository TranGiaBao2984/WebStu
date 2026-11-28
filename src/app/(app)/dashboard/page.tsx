import { getDashboardSummary } from "@/features/dashboard/queries";
import { getDateKeyHCM, getCurrentMonthStartHCM } from "@/lib/date";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export default async function DashboardPage() {
  const monthStart = getCurrentMonthStartHCM();
  const currentMonthLabel = monthStart.slice(0, 7);
  const todayKey = getDateKeyHCM();

  const {
    todaySessionsCount,
    albumsDueTodayCount,
    albumsWaitingCount,
    upcomingSessions,
    dueAlbums,
    calendarDays,
    financeReport,
    actionItems,
  } = await getDashboardSummary(monthStart, todayKey);

  const report = financeReport ?? {
    delivered_sales: 0,
    cash_in: 0,
    customer_debt: 0,
    net_profit: 0,
  };

  return (
    <DashboardClient
      currentMonthLabel={currentMonthLabel}
      todayKey={todayKey}
      report={report}
      todaySessionsCount={todaySessionsCount}
      albumsDueTodayCount={albumsDueTodayCount}
      albumsWaitingCount={albumsWaitingCount}
      upcomingSessions={upcomingSessions}
      dueAlbums={dueAlbums}
      calendarDays={calendarDays}
      actionItems={actionItems}
    />
  );
}