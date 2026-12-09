import { SessionList } from "@/components/session-list";
import { ScreenTitle } from "@/components/ui";
import { upcomingVisibleSessions } from "@/lib/sessions";
import { ru } from "@/messages/ru";

export default async function AdminSummary() {
  const sessions = await upcomingVisibleSessions();
  return (
    <div className="max-w-3xl">
      <ScreenTitle>{ru.admin.title}</ScreenTitle>
      <h2 className="mb-3 text-xl">{ru.admin.upcoming}</h2>
      <SessionList sessions={sessions} empty={ru.admin.noUpcoming} />
    </div>
  );
}
